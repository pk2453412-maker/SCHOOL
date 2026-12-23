import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  readQaConfigFiles, validateQaEnvironment, verifyPostgresIsolation, workspaceRoot,
} from "./core.mjs";

const env = { ...process.env, ...await readQaConfigFiles(workspaceRoot) };
const qaSchoolCode = env.QA_MOBILE_FIXTURE_SCHOOL_CODE ?? "SPS-DEMO-001";
const identityOnly = process.argv.includes("--identity-only");
assert(/^[A-Z0-9][A-Z0-9-]{1,31}$/.test(qaSchoolCode));
assert(qaSchoolCode === "SPS-DEMO-001" || identityOnly, "Use --identity-only for named school fixtures.");
const accountPrefix = qaSchoolCode === "SPS-DEMO-001" ? "SUNRISE_" : `QA_${qaSchoolCode.replaceAll("-", "_")}_`;
const emailSuffix = qaSchoolCode === "SPS-DEMO-001" ? "@sunrise-demo.local" : `@${qaSchoolCode.toLowerCase()}.arclivo.invalid`;
process.loadEnvFile(resolve(workspaceRoot, ".env.test.mobile-accounts"));
const credentials = process.env;
const config = validateQaEnvironment(env, {
  requireDatabase: true, requireApplication: true, requireRedis: true, requireStorage: true,
});
assert(config.safe, config.errors.join(" "));
const database = await verifyPostgresIsolation(env);
assert(database.safe, database.errors?.join(" "));

const origin = new URL(env.QA_APP_ORIGIN).origin;
async function request(path, { token, method = "GET", body } = {}) {
  assert(path.startsWith("/api/") && !path.includes("://"), "Only configured QA API paths may be used.");
  const response = await fetch(new URL(path, origin), {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(90_000),
  });
  const contentType = response.headers.get("content-type");
  if (contentType?.startsWith("application/pdf")) {
    const pdf = Buffer.from(await response.arrayBuffer());
    return { status: response.status, contentType, pdfSignature: pdf.toString("ascii", 0, 5), bytes: pdf };
  }
  if (contentType?.startsWith("text/csv")) {
    return { status: response.status, contentType, bytes: Buffer.from(await response.arrayBuffer()) };
  }
  const payload = await response.json().catch(() => null);
  return { status: response.status, payload, contentType };
}

const challenge = randomBytes(32).toString("hex");
const ready = await request(`/api/qa/mobile-ready?challenge=${challenge}`);
assert.equal(ready.status, 200, "QA app did not provide isolation proof");
assert.equal(
  ready.payload?.proof,
  createHmac("sha256", env.QA_AUTH_SECRET).update(`mobile-qa:${challenge}`).digest("hex"),
  "QA app is not using the verified QA launch environment",
);

const results = [];
const libraryCheckpoints = [];
const output = resolve(workspaceRoot, "artifacts/qa/mobile-v2-phase5-6");
await mkdir(output, { recursive: true });
const report = resolve(output, `api-${new Date().toISOString().replaceAll(":", "-")}.json`);
const writeReport = (status) => writeFile(report, JSON.stringify({
  status, database: database.databaseName, schoolCode: qaSchoolCode, results, libraryCheckpoints,
}, null, 2));
await writeReport("IN_PROGRESS");
console.log(`Writing ${report}`);

async function check(name, fn) {
  try {
    const evidence = await fn();
    results.push({ name, status: "PASS", evidence });
    console.log(`PASS ${name}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown failure";
    results.push({ name, status: "FAIL", detail });
    console.log(`FAIL ${name}: ${detail}`);
  }
  await writeReport("IN_PROGRESS");
}

function data(result, expected = 200) {
  const { code, message } = result.payload?.error ?? {};
  assert.equal(result.status, expected, `Expected HTTP ${expected}, got ${result.status} (${code ?? "no API error code"})${message ? ` — ${message}` : ""}`);
  assert(result.payload?.data, "Response missing data envelope");
  return result.payload.data;
}

const personas = [
  ["PARENT", "PARENT", "parent"],
  ["TEACHER", "TEACHER", "teacher"],
  ["STUDENT", "STUDENT", "student"],
  ["EMPLOYEE", "EMPLOYEE", "employee"],
  ["PRINCIPAL", "ADMIN", "principal"],
  ["HR", "ADMIN", "admin"],
  ["ACCOUNTANT", "ADMIN", "admin"],
  ["LIBRARIAN", "EMPLOYEE", "employee"],
  ["SCHOOL_ADMIN", "ADMIN", "admin"],
  ["RECEPTIONIST", "EMPLOYEE", "employee"],
  ["ADMISSION_MANAGER", "ADMIN", "admin"],
  ["TRANSPORT_MANAGER", "EMPLOYEE", "employee"],
  ["HOSTEL_WARDEN", "EMPLOYEE", "employee"],
  ["INVENTORY_MANAGER", "EMPLOYEE", "employee"],
  ["EXAMINATION_CONTROLLER", "ADMIN", "principal"],
  ["ACADEMIC_COORDINATOR", "ADMIN", "principal"],
  ["VICE_PRINCIPAL", "ADMIN", "principal"],
  ["BRANCH_ADMIN", "ADMIN", "admin"],
  ["WEBSITE_MANAGER", "ADMIN", "admin"],
  ["SCHOOL_OWNER", "ADMIN", "admin"],
  ["TRANSPORT_DRIVER", "EMPLOYEE", "employee"],
  ["BUS_ATTENDANT", "EMPLOYEE", "employee"],
  ["INVENTORY_CLERK", "EMPLOYEE", "employee"],
  ["PROCUREMENT_MANAGER", "EMPLOYEE", "employee"],
  ["ASSET_MANAGER", "EMPLOYEE", "employee"],
];
const libraryResume = process.argv.find((argument) => argument.startsWith("--library-resume="))?.split("=")[1];
assert(!libraryResume || /^[A-F0-9]{8}$/.test(libraryResume), "Resume requires the eight character fictional fixture code");
const libraryDeskOnly = Boolean(libraryResume) || process.argv.includes("--library-desk-only");
const selection = process.argv.slice(2).filter((argument) =>
  argument !== "--library-desk-only" && argument !== "--identity-only" && !argument.startsWith("--library-resume="));
assert(selection.every((key) => personas.some(([persona]) => persona === key)), "Unknown mobile QA persona");
const selectedPersonas = libraryDeskOnly
  ? personas.filter(([key]) => ["PARENT", "STUDENT", "LIBRARIAN"].includes(key))
  : selection.length ? personas.filter(([key]) => selection.includes(key)) : personas;
const sessions = new Map();
for (const [persona, role, dashboard] of selectedPersonas) {
  await check(`${persona} mobile login and bootstrap`, async () => {
    const prefix = accountPrefix + persona;
    const identifier = credentials[`${prefix}_EMAIL`];
    const password = credentials[`${prefix}_PASSWORD`];
    const schoolCode = credentials[`${prefix}_CODE`];
    assert(identifier?.endsWith(emailSuffix) && password && schoolCode === qaSchoolCode,
      "Fictional mobile QA credential is missing");
    const auth = data(await request("/api/v1/mobile/auth/login", {
      method: "POST",
      body: { context: "school", schoolCode, identifier, password, deviceType: "ANDROID", deviceName: "QA API client", deviceKeyId: randomUUID() },
    }));
    assert(auth.authenticated && auth.tokens?.accessToken, "Account requires further authentication");
    const token = auth.tokens.accessToken;
    const session = { token, dashboard };
    sessions.set(persona, session);
    const bootstrap = data(await request("/api/v1/mobile/me", { token }));
    assert.equal(bootstrap.school.code, schoolCode);
    assert(bootstrap.workspaces.availableRoles.includes(role), `Expected ${role} workspace is missing`);
    session.bootstrap = bootstrap;
    return { workspace: role, roleKeys: bootstrap.workspaces.roleKeys, schoolId: bootstrap.school.id };
  });
}

for (const [persona, session] of sessions) {
  if (libraryDeskOnly) break;
  if (!session.bootstrap) continue;
  await check(`${persona} dashboard`, async () => {
    const payload = data(await request(`/api/v1/mobile/dashboards/${session.dashboard}`, session));
    return { fields: Object.keys(payload).sort() };
  });
}

async function finish() {
  for (const [persona, session] of sessions) {
    await check(`${persona} logout revokes session`, async () => {
      data(await request("/api/v1/mobile/auth/logout", { ...session, method: "POST", body: {} }));
      const result = await request("/api/v1/mobile/me", session);
      assert.equal(result.status, 401);
      return { protectedStatus: result.status };
    });
  }
  const failed = results.some(({ status }) => status === "FAIL");
  await writeReport(failed ? "FAIL" : "PASS");
  console.log(`Wrote ${report}`);
  return failed ? 1 : 0;
}

if (identityOnly) {
  const otherSchool = ["GVPS001", "SIS002", "RAS003"].find((code) => code !== qaSchoolCode);
  if (otherSchool && qaSchoolCode !== "SPS-DEMO-001" && sessions.has("SCHOOL_OWNER")) {
    await check("School Owner credentials stay scoped to their own school", async () => {
      const response = await request("/api/v1/mobile/auth/login", {
        method: "POST",
        body: {
          context: "school", schoolCode: otherSchool,
          identifier: credentials[`${accountPrefix}SCHOOL_OWNER_EMAIL`],
          password: credentials[`${accountPrefix}SCHOOL_OWNER_PASSWORD`],
          deviceType: "ANDROID", deviceName: "QA API client", deviceKeyId: randomUUID(),
        },
      });
      assert([401, 403].includes(response.status), `Expected scope rejection, received ${response.status}`);
      assert(!response.payload?.data?.tokens?.accessToken);
      return { rejectedStatus: response.status };
    });
  }
  process.exit(await finish());
}

const parent = sessions.get("PARENT");
const teacher = sessions.get("TEACHER");
const student = sessions.get("STUDENT");
const dateIn = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const fixtureCode = randomUUID().slice(0, 8).toUpperCase();
const schoolApi = async (session, path, body, expected = body === undefined ? 200 : 201) =>
  data(await request(`/api/v1/school${path}`, body === undefined ? session : { ...session, method: "POST", body }), expected);

const examinationController = sessions.get("EXAMINATION_CONTROLLER");
if (examinationController?.bootstrap) {
  await check("Examination Controller reads the examination workspace", async () => {
    const workspace = await schoolApi(examinationController, "/examinations/controller");
    assert(Array.isArray(workspace.examinations));
    assert(Array.isArray(workspace.records));
    assert.equal(workspace.overview.totalExaminations, workspace.examinations.length);
    return { examinations: workspace.examinations.length, records: workspace.records.length };
  });
}

if (teacher?.bootstrap && student?.bootstrap) {
  await check("Teacher publishes homework, Student submits, Teacher returns feedback", async () => {
    const { classrooms } = await schoolApi(teacher, "/lms/classrooms");
    const classroom = classrooms.find((row) => row.status === "ACTIVE") ?? classrooms[0];
    assert(classroom, "Fictional digital classroom is missing");
    const title = `Mobile QA homework ${fixtureCode}`;
    const draft = await schoolApi(teacher, "/lms/assignments", {
      digitalClassroomId: classroom.id,
      subjectId: classroom.subjectId,
      academicSessionId: classroom.academicSessionId ?? teacher.bootstrap.academicSession.currentSession.id,
      assignmentType: "HOMEWORK",
      title,
      instructions: "Explain how to add fractions with the same denominator.",
      submissionMode: "TEXT",
      maxMarks: 10,
      assignedAtIso: new Date().toISOString(),
      dueAtIso: `${dateIn(5)}T18:00:00.000Z`,
      allowLateSubmission: true,
      status: "DRAFT",
    });
    const path = `/lms/assignments/${draft.assignment.id}`;
    await schoolApi(teacher, `${path}/publish`, {}, 200);
    const received = await schoolApi(student, "/self-service/student/homework");
    assert(received.assignments.some((assignment) => assignment.id === draft.assignment.id && assignment.title === title));
    const { submission } = await schoolApi(student, `${path}/submit`, {
      submissionIdempotencyKey: randomUUID(),
      action: "SUBMIT",
      responseText: "Add the numerators and keep the common denominator.",
      attachmentAssetIds: [],
    }, 200);
    assert.equal(submission.status, "SUBMITTED");
    const graded = await schoolApi(teacher, `/lms/submissions/${submission.id}/grade`, {
      action: "PUBLISH_FEEDBACK",
      obtainedMarks: 9,
      feedbackText: "Explain when to simplify the fraction.",
    }, 200);
    assert(graded.result, "Teacher did not receive a grading result");
    const readBack = await schoolApi(student, "/self-service/student/homework");
    const returned = readBack.assignments.find(({ id }) => id === draft.assignment.id)
      ?.submissions.find(({ id }) => id === submission.id);
    assert(returned?.feedbacks.some(({ feedbackText }) => feedbackText === "Explain when to simplify the fraction."));
    return { title, submitted: submission.status, feedbackVisible: true };
  });
}

const employee = sessions.get("EMPLOYEE");
const hr = sessions.get("HR");
if (employee?.bootstrap && hr?.bootstrap) {
  await check("Employee submits leave and HR records a decision", async () => {
    const path = "/self-service/employee/leave";
    const overview = await schoolApi(employee, path);
    const category = overview.leaveTypes.find((type) => type.code === "CASUAL") ?? overview.leaveTypes[0];
    assert(category, "No fictional leave category is available");
    let day = dateIn(1);
    for (let offset = 2; [0, 6].includes(new Date(day).getUTCDay()); offset++) day = dateIn(offset);
    const employeeId = employee.bootstrap.workspaces.identities.employee?.id;
    assert(employeeId, "The fictional employee account has no employee record.");
    const yearCycle = new Date(day).getUTCFullYear();
    const balances = await schoolApi(hr, `/leave/balances?employeeId=${employeeId}&yearCycle=${yearCycle}`);
    const balance = balances.items.find((item) => item.leaveTypeId === category.id);
    if ((balance?.availableHundredths ?? 0) < 100) {
      await schoolApi(hr, "/leave/balances", {
        employeeId, leaveTypeId: category.id, yearCycle, txType: "ADJUSTMENT", deltaHundredths: 200,
        idempotencyKey: `leave-fixture-${fixtureCode}`, reason: "Isolated QA opening leave allocation",
      });
    }
    const { application } = await schoolApi(employee, path, {
      leaveTypeId: category.id,
      startDate: day,
      endDate: day,
      unitDuration: "FULL_DAY",
      generalReason: `Isolated mobile QA leave ${fixtureCode}`,
    });
    await schoolApi(hr, `/leave/applications/${application.id}/decide`, {
      action: "REJECT", comments: "Isolated QA decision.",
    }, 200);
    const updated = (await schoolApi(employee, path)).applications.find(({ id }) => id === application.id);
    assert.equal(updated?.status, "REJECTED");
    return { submitted: application.status, employeeReadBack: updated.status };
  });
}

const librarian = sessions.get("LIBRARIAN");
async function libraryCheckpoint(name) {
  libraryCheckpoints.push(name);
  await writeReport("IN_PROGRESS");
  console.log("PASS library checkpoint " + name);
}
async function verifyStudentCardFixture({ libraryId, studentId, memberId }) {
  const dbUrl = new URL(env.QA_DATABASE_URL);
  assert.equal(dbUrl.hostname, "127.0.0.1");
  assert.equal(dbUrl.pathname, "/arclivo_qa");
  assert(env.QA_POSTGRES_BOOTSTRAP_PASSWORD);
  dbUrl.username = "arclivo_qa_bootstrap";
  dbUrl.password = env.QA_POSTGRES_BOOTSTRAP_PASSWORD;
  const { Client } = createRequire(resolve(workspaceRoot, "packages/database/package.json"))("pg");
  const client = new Client({ connectionString: dbUrl.href, connectionTimeoutMillis: 5000 });
  const cardId = randomUUID();
  const reference = "VRF-QA-" + cardId;
  const token = randomBytes(18).toString("base64url");
  const schoolId = librarian.bootstrap.school.id;
  let inserted = false;
  try {
    await client.connect();
    const { rows: [marker] } = await client.query(
      "SELECT marker, instance_id, current_database() AS database_name, host(inet_server_addr()) AS address " +
      "FROM qa_control.environment_marker WHERE marker_name = 'environment'",
    );
    assert.equal(marker?.marker, database.marker);
    assert.equal(marker?.instance_id, env.QA_DATABASE_INSTANCE_ID);
    assert.equal(marker?.database_name, database.databaseName);
    assert.equal(marker?.address, database.serverAddress);
    await client.query(
      "INSERT INTO student_identity_cards (id, school_id, student_id, branch_id, card_number, qr_reference_code, qr_token_hash, status) " +
      "VALUES ($1, $2, $3, $4, $5, $5, $6, 'ACTIVE')",
      [cardId, schoolId, studentId, librarian.bootstrap.branch.currentBranch?.id ?? null, reference,
        createHash("sha256").update(token).digest("hex")],
    );
    inserted = true;
    const code = "/api/v1/public/id-cards/verify?" + new URLSearchParams({ ref: reference, t: token });
    const resolveCard = () => request("/api/v1/school/library/members/scan", {
      ...librarian, method: "POST", body: { libraryId, code },
    });
    assert.equal(data(await resolveCard()).memberId, memberId);
    await client.query("UPDATE student_identity_cards SET status = 'REVOKED', revoked_at = now() WHERE id = $1 AND school_id = $2", [cardId, schoolId]);
    assert.equal((await resolveCard()).payload?.error?.code, "MEMBER_NOT_FOUND");
  } finally {
    if (inserted) await client.query("DELETE FROM student_identity_cards WHERE id = $1 AND school_id = $2", [cardId, schoolId]);
    await client.end();
  }
}

async function finishLibraryVerification({ library, edition, copy, member, barcode, fixtureCode, existingReservation }) {
    const lookup = () => schoolApi(librarian, "/library/copies/lookup?" + new URLSearchParams({ code: barcode }));
    const fines = await schoolApi(librarian, "/library/fines?" + new URLSearchParams({ libraryId: library.id }));
    assert.equal(fines.postingStatus, "QUOTE_ONLY");
    const reservation = existingReservation ?? (await schoolApi(librarian, "/library/reservations", {
      libraryId: library.id, memberId: member.id, editionId: edition.id, idempotencyKey: randomUUID(),
    })).reservation;
    assert.equal(reservation.status, "READY");
    await schoolApi(librarian, "/library/reservations/" + reservation.id + "/cancel", {}, 200);
    assert.equal((await lookup()).copy.status, "AVAILABLE");
    const damaged = data(await request("/api/v1/school/library/copies/" + copy.id, {
      ...librarian, method: "PATCH", body: { condition: "DAMAGED", status: "DAMAGED", reason: "Fictional QA damage" },
    }));
    assert.equal(damaged.copy.status, "DAMAGED");
    const lostBarcode = barcode + "-LOST";
    const { copy: lostCopy } = await schoolApi(librarian, "/library/copies", {
      libraryId: library.id, editionId: edition.id, barcode: lostBarcode, accessionNumber: lostBarcode,
    });
    const { loan: lostLoan } = await schoolApi(librarian, "/library/loans/issue", {
      memberId: member.id, copyId: lostCopy.id, idempotencyKey: randomUUID(),
    });
    await schoolApi(librarian, "/library/loans/" + lostLoan.id + "/mark-lost", { notes: "Fictional QA lost copy" }, 200);
    const lostLookup = await schoolApi(librarian, "/library/copies/lookup?" + new URLSearchParams({ code: lostBarcode }));
    assert.equal(lostLookup.copy.status, "LOST");
    assert.equal(lostLookup.activeLoan, null);
    await libraryCheckpoint("reservation, cancellation, loss, damage and fine mode");
    const reference = "QA-ACQ-" + fixtureCode;
    await schoolApi(librarian, "/library/acquisitions", {
      libraryId: library.id, method: "DONATION", referenceNo: reference, receivedDate: dateIn(0),
      supplierOrDonor: "Fictional School Donation", items: [{ editionId: edition.id, quantity: 2, rack: "QA", shelf: "B" }],
    });
    const acquisitionHistory = await schoolApi(librarian, "/library/acquisitions?" + new URLSearchParams({ libraryId: library.id }));
    assert(acquisitionHistory.acquisitions.some((row) => row.referenceNo === reference && row.totalCopies === 2));
    const previewImport = await schoolApi(librarian, "/library/import", {
      libraryId: library.id, mode: "preview", csvText: "title\nFictional Import " + fixtureCode,
    }, 200);
    assert.equal(previewImport.validRowCount, 1);
    assert.equal(previewImport.importedTitles, 0);
    await libraryCheckpoint("acquisition history and CSV preview");
    const reportQuery = { libraryId: library.id, fromDate: dateIn(0), toDate: dateIn(0) };
    const report = (await schoolApi(librarian, "/library/reports?" + new URLSearchParams(reportQuery))).report;
    assert.equal(report.inventory.totalCopies, 4);
    assert.equal(report.inventory.available, 2);
    assert.equal(report.circulation.issuedInRange, 2);
    assert.equal(report.circulation.returnedInRange, 1);
    const documents = resolve(workspaceRoot, "artifacts/qa/librarian-phase4");
    await mkdir(documents, { recursive: true });
    const labels = await request("/api/v1/school/library/barcodes/pdf", {
      ...librarian, method: "POST", body: { libraryId: library.id, copyIds: [copy.id, lostCopy.id], preset: "A4_3x8" },
    });
    assert.equal(labels.pdfSignature, "%PDF-");
    await writeFile(resolve(documents, "barcode-labels.pdf"), labels.bytes);
    for (const format of ["pdf", "csv"]) {
      const exported = await request("/api/v1/school/library/reports/export?" + new URLSearchParams({ ...reportQuery, format }), librarian);
      assert.equal(exported.status, 200);
      if (format === "pdf") assert.equal(exported.pdfSignature, "%PDF-");
      else assert.match(exported.bytes.toString("utf8"), /^Total Physical Copies,4\r?$/m);
      await writeFile(resolve(documents, "library-report." + format), exported.bytes);
    }
    await libraryCheckpoint("report counts and actual PDF and CSV exports");
    return { fineMode: fines.postingStatus, reservationReleased: true, damagedAndLostRecorded: true,
      acquisitionHistory: true, csvPreview: true, reportCounts: true, pdfAndCsvArtifacts: true };
}

if (libraryResume && librarian?.bootstrap) {
  await check("Resume fictional Library Desk fixture after reservation creation", async () => {
    const library = (await schoolApi(librarian, "/library/libraries")).libraries.find((row) => row.code === "MOB-" + libraryResume);
    assert(library?.id, "Fictional QA library not found");
    const title = "QA Library Book " + libraryResume;
    const { books } = await schoolApi(librarian, "/library/books?" + new URLSearchParams({ search: title }));
    const edition = books.find((row) => row.title === title)?.editions[0];
    assert(edition?.id, "Fictional QA title not found");
    const membershipNo = "MOB-" + libraryResume;
    const { members } = await schoolApi(librarian, "/library/members?" + new URLSearchParams({ libraryId: library.id, search: membershipNo }));
    const member = members.find((row) => row.membershipNo === membershipNo);
    assert(member?.id);
    const barcode = "MOB-COPY-" + libraryResume;
    const { copy } = await schoolApi(librarian, "/library/copies/lookup?" + new URLSearchParams({ code: barcode }));
    assert.equal(copy.libraryId, library.id);
    const { reservations } = await schoolApi(librarian, "/library/reservations?" + new URLSearchParams({ libraryId: library.id }));
    const existingReservation = reservations.find((row) => row.status === "READY" && row.member?.id === member.id && row.copy?.id === copy.id);
    assert(existingReservation?.id, "Fictional fixture is not at the expected READY reservation checkpoint");
    return finishLibraryVerification({ library, edition, copy, member, barcode, fixtureCode: libraryResume, existingReservation });
  });
}

if (!libraryResume && librarian?.bootstrap && student?.bootstrap) {
  await check("Library Desk shares issue, renewal, return, stock and catalog state", async () => {
    const studentId = student.bootstrap.workspaces.identities.student.id;
    const { library } = await schoolApi(librarian, "/library/libraries", {
      branchId: librarian.bootstrap.branch.currentBranch?.id,
      code: "MOB-" + fixtureCode, name: "Mobile QA Library",
    });
    data(await request("/api/v1/school/library/policies", {
      ...librarian, method: "PUT",
      body: { libraryId: library.id, memberType: "STUDENT", maxLoans: 3, loanDays: 14,
        maxRenewals: 1, graceDays: 0, reservationHoldHours: 48, fineMinorPerDay: "0" },
    }));
    const title = "QA Library Book " + fixtureCode;
    const author = "Fictional Author " + fixtureCode;
    const isbnDigits = "978" + Number.parseInt(fixtureCode, 16).toString().padStart(9, "0").slice(-9);
    const checksum = [...isbnDigits].reduce((sum, digit, index) => sum + Number(digit) * (index % 2 ? 3 : 1), 0);
    const isbn = isbnDigits + (10 - checksum % 10) % 10;
    const { edition } = await schoolApi(librarian, "/library/books", { title, authorNames: [author], isbn });
    const barcode = "MOB-COPY-" + fixtureCode;
    const { copy } = await schoolApi(librarian, "/library/copies", {
      libraryId: library.id, editionId: edition.id, accessionNumber: barcode, barcode, rack: "QA", shelf: "A",
    });
    const { member } = await schoolApi(librarian, "/library/members", {
      libraryId: library.id, studentId, memberType: "STUDENT", membershipNo: "MOB-" + fixtureCode, validFrom: dateIn(-1),
    });
    const matches = await schoolApi(librarian, "/library/books?" + new URLSearchParams({ search: author }));
    const titleId = matches.books.find((book) => book.title === title)?.id;
    assert(titleId);
    const isbnMatches = await schoolApi(librarian, "/library/books?" + new URLSearchParams({ search: isbn.slice(0, 3) + "-" + isbn.slice(3) }));
    assert(isbnMatches.books.some((row) => row.id === titleId));
    const catalogDetail = () => schoolApi(librarian, "/library/books/" + titleId);
    assert.equal((await catalogDetail()).book.counts.available, 1);
    const memberLookup = await schoolApi(librarian, "/library/members?" + new URLSearchParams({
      libraryId: library.id, search: member.membershipNo,
    }));
    assert(memberLookup.members.some(({ id }) => id === member.id));
    const invalidCard = await request("/api/v1/school/library/members/scan", {
      ...librarian, method: "POST", body: {
        libraryId: library.id,
        code: "/api/v1/public/id-cards/verify?ref=VRF-QA-NOT-A-CARD&t=FictionalCardToken",
      },
    });
    assert.equal(invalidCard.payload?.error?.code, "MEMBER_NOT_FOUND");
    await verifyStudentCardFixture({ libraryId: library.id, studentId, memberId: member.id });
    await libraryCheckpoint("catalog, ISBN, members and active/revoked card");
    const issue = { memberId: member.id, copyId: copy.id, idempotencyKey: randomUUID() };
    const { loan } = await schoolApi(librarian, "/library/loans/issue", issue);
    assert.equal(loan.status, "ACTIVE");
    const replayResponse = await request("/api/v1/school/library/loans/issue", {
      ...librarian, method: "POST", body: issue,
    });
    assert.equal(replayResponse.payload?.data?.loan?.id, loan.id);
    const lookup = () => schoolApi(librarian, "/library/copies/lookup?" + new URLSearchParams({ code: barcode }));
    assert.equal((await lookup()).activeLoan?.id, loan.id);
    assert.equal((await catalogDetail()).book.counts.available, 0);
    await libraryCheckpoint("issue, idempotent retry and on-loan inventory");
    const renewPath = "/library/loans/" + loan.id + "/renew";
    const renewal = await schoolApi(librarian, renewPath, { expectedDueAt: loan.dueAt }, 200);
    assert(renewal.loan.dueAt > loan.dueAt);
    assert.equal((await lookup()).activeLoan.dueAt, renewal.loan.dueAt);
    assert.equal((await request("/api/v1/school" + renewPath, {
      ...librarian, method: "POST", body: { expectedDueAt: loan.dueAt },
    })).payload?.error?.code, "LOAN_CHANGED");
    const studentRead = () => request("/api/v1/mobile/student/campus", student).then((result) => data(result).library.loans);
    const guardianRead = () => schoolApi(parent, "/self-service/parent/library?" + new URLSearchParams({ studentId })).then((result) => result.loans);
    assert.equal((await studentRead()).find(({ id }) => id === loan.id)?.dueAt, renewal.loan.dueAt.slice(0, 10));
    if (parent) assert.equal((await guardianRead()).find(({ id }) => id === loan.id)?.dueAt, renewal.loan.dueAt.slice(0, 10));
    await libraryCheckpoint("renewal, stale retry and student/parent readback");
    const returned = await schoolApi(librarian, "/library/loans/" + loan.id + "/return", { condition: "GOOD" }, 200);
    assert.equal(returned.loan.status, "RETURNED");
    const { copies } = await schoolApi(librarian, "/library/copies?" + new URLSearchParams({ libraryId: library.id, status: "AVAILABLE" }));
    assert(copies.some(({ id }) => id === copy.id));
    assert.equal((await catalogDetail()).book.counts.available, 1);
    assert.equal((await studentRead()).find(({ id }) => id === loan.id)?.status, "RETURNED");
    if (parent) assert.equal((await guardianRead()).find(({ id }) => id === loan.id)?.status, "RETURNED");
    await libraryCheckpoint("return and connected inventory and portal state");
    const scan = {
      libraryId: library.id, sessionTitle: "Mobile QA " + fixtureCode, rackScope: "QA", shelfScope: "A",
      scannedCodes: [barcode, barcode, "QA-UNKNOWN"], commitAudit: false,
    };
    const history = () => schoolApi(librarian, "/library/stock-verification?" + new URLSearchParams({ libraryId: library.id }));
    const preview = await schoolApi(librarian, "/library/stock-verification", scan, 200);
    assert.equal(preview.summary.verifiedCount, 1);
    assert.equal(preview.summary.duplicateScanCount, 1);
    assert.equal(preview.summary.unknownCount, 1);
    assert.equal((await history()).sessions.some((row) => row.sessionTitle === scan.sessionTitle), false);
    await schoolApi(librarian, "/library/stock-verification", { ...scan, commitAudit: true }, 200);
    assert((await history()).sessions.some((row) => row.sessionTitle === scan.sessionTitle && row.verifiedCount === 1));
    await libraryCheckpoint("stock preview, reconciliation and restricted history");
    const followUp = await finishLibraryVerification({ library, edition, copy, member, barcode, fixtureCode });
    return { duplicateIssuePrevented: true, staleRenewalRejected: true, studentSynced: true,
      guardianSynced: Boolean(parent), inventoryAvailableAfterReturn: true, stockHistoryRecorded: true,
      officialCardResolvedAndRevocationChecked: true, isbnLookup: true, ...followUp };
  });
}

if (libraryDeskOnly) {
  const successful = results.length === 4 && results.every((result) => result.status === "PASS");
  await writeReport(successful ? "PASS" : "FAIL");
  console.log("Wrote " + report);
  process.exit(successful ? 0 : 1);
}

const transport = sessions.get("TRANSPORT_MANAGER");
const hostel = sessions.get("HOSTEL_WARDEN");
async function eligibleStudent(session, purpose, admissionNumber = "SPS-STU-001") {
  const academicSessionId = session.bootstrap.academicSession.currentSession.id;
  const { students } = await schoolApi(session, `/operations/eligible-students?${new URLSearchParams({
    purpose, academicSessionId, search: admissionNumber,
  })}`);
  assert.equal(students.length, 1);
  return { academicSessionId, studentId: students[0].id };
}

if (transport?.bootstrap) {
  await check("Transport manager allocates an eligible student to a route", async () => {
    const identity = await eligibleStudent(transport, "transport");
    const { vehicle } = await schoolApi(transport, "/transport/vehicles", {
      vehicleNo: `QA-${fixtureCode}`, registrationNo: `QA-${fixtureCode}`, name: "Fictional QA Bus",
      vehicleType: "BUS", passengerCapacity: 20, fuelType: "ELECTRIC",
    });
    const { route } = await schoolApi(transport, "/transport/routes", {
      vehicleId: vehicle.id, code: `QA-${fixtureCode}`, name: "Fictional QA Route",
      serviceDays: [1, 2, 3, 4, 5], effectiveFrom: dateIn(0),
      stops: [
        { code: `QA-A-${fixtureCode}`, name: "Fictional Pickup", stopOrder: 1, pickupTime: "07:30" },
        { code: `QA-B-${fixtureCode}`, name: "Fictional School", stopOrder: 2, pickupTime: "07:50" },
      ],
    });
    const { routes } = await schoolApi(transport, "/transport/routes");
    const pickupStopId = routes.find(({ id }) => id === route.id)?.stops?.[0]?.id;
    assert(pickupStopId, "Persisted route stop is missing");
    const { allocation } = await schoolApi(transport, "/transport/allocations", {
      ...identity, routeId: route.id, pickupStopId, serviceMode: "PICKUP",
      effectiveFrom: dateIn(0), idempotencyKey: randomUUID(),
    });
    const { allocations } = await schoolApi(transport, `/transport/allocations?routeId=${route.id}`);
    assert(allocations.some(({ id, status }) => id === allocation.id && status === "ACTIVE"));
    await schoolApi(transport, `/transport/allocations/${allocation.id}/cancel`, { reason: "Isolated QA cleanup" }, 200);
    return { active: true, cancelledAfterReadBack: true };
  });
}

const hostelAdministrator = sessions.get("SCHOOL_ADMIN");
if (hostel?.bootstrap && hostelAdministrator?.bootstrap) {
  await check("Hostel manager allocates and releases a fictional room", async () => {
    const identity = await eligibleStudent(hostel, "hostel", "SPS-STU-002");
    const created = await schoolApi(hostelAdministrator, "/hostel/hostels", {
      branchId: hostel.bootstrap.branch.currentBranch?.id,
      code: `QA-${fixtureCode}`, name: "Fictional QA Hostel", approvedCapacity: 4,
    });
    await schoolApi(hostelAdministrator, "/hostel/workspace/assignments", {
      hostelId: created.hostel.id, userId: hostel.bootstrap.user.id,
    }, 200);
    const { room } = await schoolApi(hostel, "/hostel/rooms", {
      hostelId: created.hostel.id, code: `QA-${fixtureCode}`, capacity: 1, bedCodes: ["BED-01"],
    });
    const rooms = await schoolApi(hostel, `/hostel/rooms?hostelId=${created.hostel.id}`);
    const bedId = rooms.rooms.find(({ id }) => id === room.id)?.beds?.[0]?.id;
    assert(bedId, "Persisted hostel bed is missing");
    const { allocation } = await schoolApi(hostel, "/hostel/allocations", {
      ...identity, bedId, effectiveFrom: dateIn(0), idempotencyKey: randomUUID(),
    });
    const { allocations } = await schoolApi(hostel, `/hostel/allocations?hostelId=${created.hostel.id}`);
    assert(allocations.some(({ id, status }) => id === allocation.id && status === "ACTIVE"));
    await schoolApi(hostel, "/hostel/workspace/checkout", {
      allocationId: allocation.id, category: "ACCOMMODATION_CHANGE", roomInspected: true,
      bedConditionOk: true, keysReturned: true, itemsReturned: true, messCleared: true,
      accountsCleared: true, idempotencyKey: randomUUID(),
    }, 200);
    const after = await schoolApi(hostel, `/hostel/allocations?hostelId=${created.hostel.id}`);
    assert(after.allocations.some(({ id, status }) => id === allocation.id && status === "COMPLETED"));
    return { active: true, completedAfterReadBack: true };
  });
}

const inventory = sessions.get("INVENTORY_MANAGER");
if (inventory?.bootstrap) {
  await check("Inventory manager receives stock and reads the resulting balance", async () => {
    const { warehouse } = await schoolApi(inventory, "/inventory/warehouses", {
      code: `QA-${fixtureCode}`, name: "Fictional QA Storeroom",
    });
    const { item } = await schoolApi(inventory, "/inventory/items", {
      sku: `QA-${fixtureCode}`, name: "Fictional QA Notebook", unitCode: "EA", trackingType: "CONSUMABLE",
    });
    const body = {
      warehouseId: warehouse.id, itemId: item.id, movementType: "PURCHASE_RECEIPT", quantity: "3",
      unitCode: item.unitCode, sourceType: "MOBILE_RECEIPT", sourceId: fixtureCode, idempotencyKey: randomUUID(),
    };
    const { movement } = await schoolApi(inventory, "/inventory/movements", body);
    const replay = await schoolApi(inventory, "/inventory/movements", body);
    assert.equal(replay.movement.id, movement.id);
    const { balances } = await schoolApi(inventory, `/inventory/balances?itemId=${item.id}&warehouseId=${warehouse.id}`);
    assert.equal(balances[0]?.quantityMilli, "3000");
    return { movement: movement.movementType, quantity: 3, idempotent: true };
  });
}

const assetManager = sessions.get("ASSET_MANAGER");
if (assetManager?.bootstrap) {
  await check("Asset Manager registers an asset and verifies its QR label", async () => {
    const { asset } = await schoolApi(assetManager, "/assets", {
      assetCode: `QA-ASSET-${fixtureCode}`,
      name: "Fictional QA Projector",
    });
    for (const identifier of [asset.assetCode, asset.assetLabelToken]) {
      assert(identifier);
      const scan = data(await request("/api/v1/mobile/qr/verify", {
        token: assetManager.token,
        method: "POST",
        body: { rawContent: `ASSET:${identifier}`, expectedKind: "AUTO" },
      }));
      assert.equal(scan.kind, "ASSET");
      assert.equal(scan.verified, true);
      assert.equal(scan.record.id, asset.id);
    }
    return { verifiedByCode: true, verifiedByLabel: true };
  });
}

const accountant = sessions.get("ACCOUNTANT");
if (accountant?.bootstrap && parent?.bootstrap) {
  await check("Accountant records fictional cash and downloads the official receipt", async () => {
    const now = new Date();
    const yearStart = now.getUTCMonth() < 3 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
    const financialYear = await schoolApi(accountant, "/accounting/financial-years", {
      code: `QA-${fixtureCode}`,
      name: `Fictional mobile QA ${fixtureCode}`,
      startDate: `${yearStart}-04-01`,
      endDate: `${yearStart + 1}-03-31`,
      currency: "INR",
    });
    assert(financialYear.financialYear?.id, "Fictional financial year was not configured");
    const child = parent.bootstrap.workspaces.identities.children.find(({ admissionNumber }) => admissionNumber === "SPS-STU-001")
      ?? parent.bootstrap.workspaces.identities.children[0];
    assert(child, "Fictional fee account is missing");
    const branchId = accountant.bootstrap.branch.authorizedBranches.find(({ code }) => code === "MAIN")?.id;
    assert(branchId, "The fictional accounting branch is missing");
    const body = {
      studentId: child.id, branchId, amountDecimal: "10.00", method: "CASH",
      externalReference: `Fictional mobile QA ${fixtureCode}`, idempotencyKey: randomUUID(), verifyImmediately: true,
    };
    const payment = await schoolApi(accountant, "/fees/payments", body);
    assert(payment.receipt?.id && payment.receipt.receiptNumber, "Official receipt was not issued");
    const repeat = await schoolApi(accountant, "/fees/payments", body);
    assert.equal(repeat.receipt.id, payment.receipt.id);
    const pdf = await request(`/api/v1/school/fees/receipts/${payment.receipt.id}/pdf`, accountant);
    assert.equal(pdf.status, 200);
    assert.equal(pdf.pdfSignature, "%PDF-");
    return { method: body.method, amount: body.amountDecimal, receiptPdf: true, idempotent: true };
  });
}

const admissions = sessions.get("ADMISSION_MANAGER");
if (admissions?.bootstrap) {
  await check("Admissions officer reviews a fictional application", async () => {
    const path = "/cms/admission-applications";
    const applications = await schoolApi(admissions, path);
    const application = applications.find((row) =>
      row.reference_number.startsWith("QA-MOBILE-") && row.status === "SUBMITTED",
    );
    assert(application, "Reseed personas to create a pending fictional application");
    await schoolApi(admissions, `${path}/${application.id}/review`, {
      status: "UNDER_REVIEW", internalNote: "Reviewed in isolated mobile QA.",
    }, 200);
    const reviewed = await schoolApi(admissions, `${path}/${application.id}`);
    assert.equal(reviewed.application.status, "UNDER_REVIEW");
    assert(reviewed.history.some((row) => row.from_status === "SUBMITTED" && row.to_status === "UNDER_REVIEW"));
    return { state: reviewed.application.status, historyRecorded: true };
  });
}
if (parent?.bootstrap && teacher?.bootstrap) {
  await check("Teacher attendance draft, submission, and Parent read-back", async () => {
    const dashboard = data(await request("/api/v1/mobile/dashboards/teacher", teacher));
    const assigned = dashboard.assignedClasses[0];
    const academicSessionId = teacher.bootstrap.academicSession.currentSession?.id;
    assert(assigned?.sectionId && academicSessionId, "Assigned fictional class or active session is missing");
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - 7);
    while (date.getUTCDay() === 0 || date.getUTCDay() === 6) date.setUTCDate(date.getUTCDate() - 1);
    const scope = {
      branchId: assigned.branchId,
      academicClassId: assigned.academicClassId,
      sectionId: assigned.sectionId,
      academicSessionId,
      attendanceDate: date.toISOString().slice(0, 10),
    };
    const path = `/api/v1/school/attendance/students?${new URLSearchParams(scope)}`;
    const register = data(await request(path, teacher));
    const children = new Set(parent.bootstrap.workspaces.identities.children.map((child) => child.id));
    const linked = register.roster.find((row) => children.has(row.studentId));
    assert(linked, "Assigned attendance register lacks a linked fictional child");
    const records = register.roster.map(({ studentId, studentEnrollmentId }) => ({
      studentId, studentEnrollmentId, status: "PRESENT",
    }));
    const draft = data(await request("/api/v1/school/attendance/students/bulk", {
      ...teacher, method: "POST", body: { ...scope, records, source: "MANUAL_TEACHER", submitImmediately: false },
    }));
    assert.equal(draft.session.submissionState, "DRAFT");
    data(await request("/api/v1/school/attendance/students/submit", {
      ...teacher, method: "POST", body: { sessionId: draft.session.id, action: "SUBMIT" },
    }));
    const saved = data(await request(path, teacher));
    assert.equal(saved.session.submissionState, "SUBMITTED");
    assert.equal(saved.roster.find((row) => row.studentId === linked.studentId)?.status, "PRESENT");
    const parentPath = `/api/v1/school/self-service/parent/attendance?studentId=${linked.studentId}&month=${scope.attendanceDate.slice(0, 7)}`;
    const received = data(await request(parentPath, parent));
    const day = received.children[0]?.days.find((row) => row.date === scope.attendanceDate);
    assert.equal(day?.status, "PRESENT");
    return { sessionState: saved.session.submissionState, parentStatus: day.status, recorded: records.length };
  });
}
if (parent?.bootstrap) {
  const children = parent.bootstrap.workspaces.identities.children;
  const child = children[0];
  await check("Parent attendance for both linked children", async () => {
    assert.equal(children.length, 2, "Expected two linked fictional children");
    const days = [];
    for (const linked of children) {
      const attendance = data(await request(`/api/v1/school/self-service/parent/attendance?studentId=${linked.id}`, parent));
      assert.equal(attendance.children.length, 1);
      assert.equal(attendance.children[0].studentId, linked.id);
      days.push(attendance.children[0].days.length);
    }
    return { children: children.length, recordedDays: days };
  });
  for (const [key, field] of [["homework", "assignments"], ["results", "results"], ["report-cards", "reportCards"]]) {
    await check(`Parent ${key}`, async () => {
      assert(child?.id, "Linked child is missing");
      const value = data(await request(`/api/v1/school/self-service/parent/${key}?studentId=${child.id}`, parent));
      assert(Array.isArray(value[field]));
      return { records: value[field].length };
    });
  }
  await check("Parent released documents", async () => {
    assert(child?.id, "Linked child is missing");
    const value = data(await request("/api/v1/school/self-service/parent/documents", {
      ...parent, method: "POST", body: { studentId: child.id },
    }));
    assert(Array.isArray(value.documents));
    return { records: value.documents.length };
  });
}

for (const [persona, path, property] of [
  ["EMPLOYEE", "/self-service/employee/attendance", "attendance"],
  ["EMPLOYEE", "/self-service/employee/leave", "leaveTypes"],
  ["EMPLOYEE", "/self-service/employee/tasks", "tasks"],
  ["EMPLOYEE", "/self-service/employee/payslips", "payslips"],
  ["HR", "/hr/reports", "byDepartment"],
  ["LIBRARIAN", "/library/books", "books"],
  ["TRANSPORT_MANAGER", "/transport/trips", "trips"],
  ["HOSTEL_WARDEN", "/hostel/rooms", "rooms"],
  ["INVENTORY_MANAGER", "/inventory/balances", "balances"],
]) {
  const session = sessions.get(persona);
  if (!session?.bootstrap) continue;
  await check(`${persona} ${path} contract`, async () => {
    const value = data(await request(`/api/v1/school${path}`, session));
    assert(Object.hasOwn(value, property), `Expected ${property} in response`);
    return { records: Array.isArray(value[property]) ? value[property].length : value[property].days?.length };
  });
}

const receptionist = sessions.get("RECEPTIONIST") ?? sessions.get("EMPLOYEE");
if (receptionist?.bootstrap) {
  await check("Reception visitor check-in, idempotency, and check-out", async () => {
    const payload = { visitorName: "Fictional Mobile QA Visitor", purpose: "Isolated mobile QA", visitorCount: 2, idempotencyKey: randomUUID() };
    const checkIn = async () => data(await request("/api/v1/school/front-office/visitors", {
      ...receptionist, method: "POST", body: payload,
    }), 201).visitor;
    const first = await checkIn();
    assert.equal(first.status, "CHECKED_IN");
    assert.equal((await checkIn()).id, first.id);
    const verifyPass = async () => data(await request("/api/v1/mobile/qr/verify", {
      ...receptionist, method: "POST", body: { rawContent: `VISITOR:${first.passToken}`, expectedKind: "VISITOR_PASS" },
    }));
    assert.equal((await verifyPass()).verified, true);
    const list = async () => data(await request("/api/v1/school/front-office", receptionist)).visitors;
    assert.equal((await list()).filter((row) => row.id === first.id).length, 1);
    const result = data(await request(`/api/v1/school/front-office/visitors/${first.id}/checkout`, {
      ...receptionist, method: "PATCH", body: { idempotencyKey: randomUUID() },
    }));
    assert.equal(result.visitor.status, "CHECKED_OUT");
    assert.equal((await list()).find((row) => row.id === first.id)?.status, "CHECKED_OUT");
    assert.equal((await verifyPass()).verified, false);
    return { state: result.visitor.status, idempotent: true, passInvalidated: true };
  });
}

process.exitCode = await finish();
