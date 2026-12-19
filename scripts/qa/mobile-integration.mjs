import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  readQaConfigFiles, validateQaEnvironment, verifyPostgresIsolation, workspaceRoot,
} from "./core.mjs";

const env = { ...process.env, ...await readQaConfigFiles(workspaceRoot) };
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
    return { status: response.status, contentType, pdfSignature: pdf.toString("ascii", 0, 5) };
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
const output = resolve(workspaceRoot, "artifacts/qa/mobile-v2-phase5-6");
await mkdir(output, { recursive: true });
const report = resolve(output, `api-${new Date().toISOString().replaceAll(":", "-")}.json`);
const writeReport = (status) => writeFile(report, JSON.stringify({
  status, database: database.databaseName, results,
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
const selection = process.argv.slice(2);
assert(selection.every((key) => personas.some(([persona]) => persona === key)), "Unknown mobile QA persona");
const selectedPersonas = selection.length ? personas.filter(([key]) => selection.includes(key)) : personas;
const sessions = new Map();
for (const [persona, role, dashboard] of selectedPersonas) {
  await check(`${persona} mobile login and bootstrap`, async () => {
    const prefix = `SUNRISE_${persona}`;
    const identifier = credentials[`${prefix}_EMAIL`];
    const password = credentials[`${prefix}_PASSWORD`];
    const schoolCode = credentials[`${prefix}_CODE`];
    assert(identifier?.endsWith("@sunrise-demo.local") && password && schoolCode === "SPS-DEMO-001",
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
    return { workspace: role, roleKeys: bootstrap.workspaces.roleKeys };
  });
}

for (const [persona, session] of sessions) {
  if (!session.bootstrap) continue;
  await check(`${persona} dashboard`, async () => {
    const payload = data(await request(`/api/v1/mobile/dashboards/${session.dashboard}`, session));
    return { fields: Object.keys(payload).sort() };
  });
}

const parent = sessions.get("PARENT");
const teacher = sessions.get("TEACHER");
const student = sessions.get("STUDENT");
const dateIn = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const fixtureCode = randomUUID().slice(0, 8).toUpperCase();
const schoolApi = async (session, path, body, expected = body === undefined ? 200 : 201) =>
  data(await request(`/api/v1/school${path}`, body === undefined ? session : { ...session, method: "POST", body }), expected);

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
    const day = dateIn(10);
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
if (librarian?.bootstrap && student?.bootstrap) {
  await check("Librarian issues, scans and returns a fictional book", async () => {
    const studentId = student.bootstrap.workspaces.identities.student.id;
    const { library } = await schoolApi(librarian, "/library/libraries", {
      branchId: librarian.bootstrap.branch.currentBranch?.id,
      code: `MOB-${fixtureCode}`, name: "Mobile QA Library",
    });
    data(await request("/api/v1/school/library/policies", {
      ...librarian,
      method: "PUT",
      body: {
        libraryId: library.id,
        memberType: "STUDENT",
        maxLoans: 3,
        loanDays: 14,
        maxRenewals: 1,
        graceDays: 0,
        reservationHoldHours: 48,
        fineMinorPerDay: "0",
      },
    }));
    const { edition } = await schoolApi(librarian, "/library/books", { title: `QA Library Book ${fixtureCode}` });
    const barcode = `MOB-COPY-${fixtureCode}`;
    const { copy } = await schoolApi(librarian, "/library/copies", {
      libraryId: library.id, editionId: edition.id, accessionNumber: barcode, barcode,
    });
    const { member } = await schoolApi(librarian, "/library/members", {
      libraryId: library.id, studentId, memberType: "STUDENT", membershipNo: `MOB-${fixtureCode}`, validFrom: dateIn(-1),
    });
    const { loan } = await schoolApi(librarian, "/library/loans/issue", {
      memberId: member.id, copyId: copy.id, idempotencyKey: randomUUID(),
    });
    assert.equal(loan.status, "ACTIVE");
    const verified = data(await request("/api/v1/mobile/qr/verify", {
      ...librarian, method: "POST", body: { rawContent: `LIB:${barcode}`, expectedKind: "LIBRARY_COPY" },
    }));
    assert.equal(verified.record?.barcode, barcode);
    await schoolApi(librarian, "/library/loans/return-by-barcode", { barcode, condition: "GOOD" }, 200);
    const { copies } = await schoolApi(librarian, `/library/copies?libraryId=${library.id}&status=AVAILABLE`);
    assert(copies.some(({ id }) => id === copy.id));
    return { issued: true, barcodeVerified: verified.verified, availableAfterReturn: true };
  });
}

const transport = sessions.get("TRANSPORT_MANAGER");
const hostel = sessions.get("HOSTEL_WARDEN");
async function eligibleStudent(session, purpose) {
  const academicSessionId = session.bootstrap.academicSession.currentSession.id;
  const { students } = await schoolApi(session, `/operations/eligible-students?${new URLSearchParams({
    purpose, academicSessionId, search: "SPS-STU-001",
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

if (hostel?.bootstrap) {
  await check("Hostel manager allocates and releases a fictional room", async () => {
    const identity = await eligibleStudent(hostel, "hostel");
    const created = await schoolApi(hostel, "/hostel/hostels", {
      code: `QA-${fixtureCode}`, name: "Fictional QA Hostel", approvedCapacity: 4,
    });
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
    await schoolApi(hostel, `/hostel/allocations/${allocation.id}/complete`, {}, 200);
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
if (failed) process.exitCode = 1;
