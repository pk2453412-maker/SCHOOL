import { roleGuides, roleKeys, type RoleKey } from "./role-guides";
import { defaultTasks } from "./role-defaults";
import { roleTasks, taskById, type RoleTask } from "./role-tasks";
import type { GuideText, AssistantCitationLink } from "./support-topics";

export const roleRevision = "2026-12-30";
export const roleUrl = (role: RoleKey) => "/help/role-guide#" + role.toLowerCase();
export function words(s: string) {
  return (
    s
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
  );
}
const normalized = (s: string) => words(s).join(" ");
const roleNames = roleKeys
  .flatMap((key) => {
    const r = roleGuides[key];
    return [r.name.en, r.name.hi, ...r.aliases, key].map((alias) => ({
      key,
      name: normalized(alias),
    }));
  })
  .sort((a, b) => b.name.length - a.name.length);

// Concept vectors share vocabulary across scripts. Only correct a unique one-edit
// match for longer Latin words. Do not guess names, numbers or short acronyms.
const concepts = [
  "attendance attendence attendanse hazri hajri hajiri haziri upasthiti हाजिरी हाज़िरी उपस्थिति अटेंडेंस",
  "mark lagana laga lagau lagaun lagani lagaye lagayein lagao lagate marking दर्ज लगाऊं लगाऊँ लगाना लगाएं लगाएँ",
  "view see check dekhna dekhein dekhu dekhun dikhega dikhegi दिखेगा देखें देखना देखूं",
  "correct wrong mistake galat sudhar sudhare fix correction सुधार सुधारें गलत",
  "grade grading graded rubric evaluate जाँचें जांचें मूल्यांकन",
  "homework assignments assignment hw गृहकार्य होमवर्क असाइनमेंट",
  "submit bheje bhejna upload जमा भेजें",
  "publish published release live publishing प्रकाशित प्रकाशन जारी",
  "assign allocate allot allotment dena de दें देना आवंटन",
  "result results marksheet reportcard परिणाम रिजल्ट अंकपत्र",
  "marks score scores grades number ank अंक नंबर",
  "enter entry dalna daalna bhare bharna bharne dalu bharu भरें डालें भरना भर",
  "exam exams examination examinations परीक्षा",
  "fees fee शुल्क फीस फ़ीस",
  "payment payments bhugtan transaction भुगतान",
  "receipt receipts reciept rasid raseed रसीद",
  "invoice invoices bill चालान बिल",
  "collect collection lena le वसूली",
  "add create make new banana banaye banau jodna jode बनाएँ बनाएं जोड़ें नया बनाना",
  "return returning returned wapas lautana lautaye vapas वापस वापसी लौटाना लौटाएँ",
  "book books kitab kitaab pustak किताब पुस्तक",
  "issue issued lend lending",
  "library पुस्तकालय लाइब्रेरी",
  "timetable schedule समयसारणी टाइमटेबल",
  "class classes kaksha कक्षा",
  "section sections सेक्शन अनुभाग",
  "report reports रिपोर्ट",
  "branch branches campus campuses शाखा ब्रांच",
  "export निर्यात",
  "admission admissions enrollment enrolment दाखिला प्रवेश एडमिशन",
  "stock inventory material items supplies सामान स्टॉक",
  "asset assets equipment संपत्ति एसेट",
  "bus buses बस",
  "route routes रूट",
  "trip trips journey यात्रा",
  "bed beds बिस्तर बेड",
  "hostel छात्रावास हॉस्टल",
  "leave chhutti chutti छुट्टी अवकाश",
  "approve approval मंजूरी मंज़ूरी मंजूर मंज़ूर",
  "website site वेबसाइट",
  "visitor visitors आगंतुक विजिटर",
  "staff employee employees कर्मचारी",
  "ticket tickets टिकट",
  "lead leads prospect prospects लीड",
  "payroll salary वेतन सैलरी",
  "permission permissions अनुमति अधिकार",
  "role roles भूमिका",
  "purchase buying procurement खरीद",
  "repair maintenance मरम्मत",
  "student students बच्चा बच्चे छात्र विद्यार्थी",
  "driver चालक ड्राइवर",
  "quiz quizzes क्विज़ क्विज",
  "password passcode पासवर्ड",
  "recover recovery bhool bhul forgot भूल",
  "reset रीसेट",
  "storage quota स्टोरेज",
  "notice notices announcement announcements सूचना",
  "meeting meetings बैठक",
  "change switch badalna बदलें",
  "support help मदद सहायता",
  "manage management प्रबंधन",
];
const synonyms = new Map<string, string>();
for (const row of concepts) {
  const [root, ...rest] = words(row);
  for (const w of [root!, ...rest]) synonyms.set(w, root!);
}
const stop = new Set(
  words(
    "the of a an to how can are is do my me for in by from we have it i on with as and or what where does you your school portal arclivo ka ki ke ko kaise kese kaha kahan hu ho hai hain main mai me se mein par pe kya karu karna kare karen karein karo chahiye mujhe mera meri bhi aur होती है का की के को में से और पर मैं कैसे करें करना लिए क्या मुझे कहाँ हैं या",
  ),
);
function tokenize(s: string) {
  return words(
    s.replace(/\btime\s+table\b/gi, "timetable").replace(/\breport\s+cards?\b/gi, "reportcard"),
  ).filter((w) => !stop.has(w));
}
const vocabulary = new Set([
  ...synonyms.keys(),
  ...roleTasks.flatMap((t) => [...Object.values(t.label), ...t.aliases].flatMap(tokenize)),
]);
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length)
    return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}
function concept(w: string) {
  if (vocabulary.has(w) || !/^[a-z]{5,22}$/.test(w)) return synonyms.get(w) ?? w;
  let result: string | undefined;
  for (const candidate of vocabulary) {
    if (!near(w, candidate)) continue;
    const next = synonyms.get(candidate) ?? candidate;
    if (result && result !== next) return w;
    result = next;
  }
  return result ?? w;
}
const vector = (s: string) => [...new Set(tokenize(s).map(concept))];
const labelIndex = new Map(
  roleTasks.flatMap((t) => Object.values(t.label).map((l) => [normalized(l), t] as const)),
);
const governedTasks = new Set(Object.values(defaultTasks).flat());
const index = roleTasks.map((task) => ({
  task,
  phrases: [...Object.values(task.label), ...task.aliases].map(vector).filter((v) => v.length),
}));
const frequencies = new Map<string, number>();
for (const item of index)
  for (const word of new Set(item.phrases.flat()))
    frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
const weight = (word: string) => Math.log(1 + index.length / (1 + (frequencies.get(word) ?? 0)));

export function identifyRole(text: string) {
  const q = " " + normalized(text) + " ";
  const direct = roleNames
    .filter(({ name }) => q.includes(" " + name + " "))
    .sort((a, b) => q.indexOf(" " + a.name + " ") - q.indexOf(" " + b.name + " "))[0];
  if (direct) return direct;
  // Restrict fuzzy matching to distinctive single-word role names.
  const terms = words(text);
  for (const w of terms) {
    const fuzzy = roleNames.find(
      ({ name }) => /^[a-z]{7,}$/.test(name) && w[0] === name[0] && near(w, name),
    );
    if (fuzzy) return { ...fuzzy, name: w };
  }
}

function bestTask(text: string, key?: RoleKey) {
  const q = normalized(text);
  const features = vector(q);
  const has = (w: string) => features.includes(w);
  const prefer = (id: string) => taskById.get(id);
  const exact = labelIndex.get(q);
  if (exact) return exact;
  if (
    key &&
    /\bpayslips?\b|salary slip|वेतन पर्ची/.test(q) &&
    !/\b(generate|prepare|publish)\b/.test(q)
  )
    return prefer("my-payslip");
  if (has("payroll") && /\b(run|prepare|calculate|process|generate)\b|गणना/.test(q))
    return prefer("payroll");
  if (
    /(?:assign|appoint|set|niyukt|lagana).*(?:class teacher|class incharge)|कक्षा शिक्षक नियुक्त/.test(
      q,
    )
  )
    return prefer("class-teacher");
  if (/(?:assign|appoint|map).*(?:driver|चालक)|चालक नियुक्त/.test(q)) return prefer("assign-driver");
  if (has("add") && /(?:teacher|शिक्षक|टीचर)/.test(q)) return prefer("add-teacher");
  if ((has("role") || has("permission")) && (has("assign") || /give|grant|देना|दें/.test(q)))
    return prefer("assign-role");
  if (has("book") && /\blate\b|overdue|देरी/.test(q)) return prefer("fine");
  if (key === "SALES_EXECUTIVE" && has("lead")) return prefer("leads");
  if (has("roll") && has("call") && key && defaultTasks[key].includes("mark-attendance"))
    return prefer("mark-attendance");
  if (has("attendance")) {
    if (has("correct")) return prefer("correct-attendance");
    if (has("approve")) return prefer("approve-attendance");
    if (has("bus") || has("trip") || key === "TRANSPORT_DRIVER" || key === "BUS_ATTENDANT")
      return prefer("bus-roll");
    if (has("hostel") || key === "HOSTEL_WARDEN") return prefer("hostel-roll");
    if (has("mark") || has("submit") || has("take") || has("record"))
      return prefer("mark-attendance");
    if (key === "PARENT") return prefer("family-dashboard");
    if (has("view") || key === "STUDENT" || /\b(my|meri)\b/.test(q))
      return prefer("view-attendance");
    if (key && defaultTasks[key].includes("mark-attendance")) return prefer("mark-attendance");
  }
  if (has("homework")) {
    if (has("grade") || (/check|जांच|जाँच/i.test(q) && key === "TEACHER"))
      return prefer("grade-work");
    if (has("publish") || has("assign") || has("add") || has("set")) return prefer("set-homework");
    if (has("submit")) return prefer("homework");
    if (key === "PARENT" || has("view")) return prefer("view-homework");
    if (key === "TEACHER") return prefer("set-homework");
  }
  if (has("result") || has("marks")) {
    if (has("publish")) return prefer("publish-results");
    if (has("enter") || has("submit") || has("add") || has("post")) return prefer("enter-marks");
    if (has("review")) return prefer("review-marks");
    if (key === "STUDENT" || key === "PARENT" || has("result")) return prefer("report-card");
  }
  if (has("receipt") && !has("goods"))
    return prefer(key === "ACCOUNTANT" || has("issue") ? "issue-receipt" : "receipts");
  if (has("timetable") && !has("exam") && !has("trip"))
    return prefer(has("publish") || has("add") ? "timetable" : "view-timetable");
  if (has("leave")) return prefer(has("approve") ? "leave-approval" : "leave");
  if (has("website") && has("publish"))
    return prefer(has("request") ? "request-publish" : "publish");
  if (key === "ACCOUNTANT" && has("fees") && (features.length === 1 || has("manage")))
    return prefer("collect");
  if (key === "PARENT" && has("fees") && features.length === 1) return prefer("receipts");
  if (key === "TEACHER" && has("marks") && features.length === 1) return prefer("enter-marks");
  if (has("stock") && has("issue")) return prefer("issue-stock");
  if (has("stock") && (has("transfer") || has("move") || has("bhej") || has("स्थानांतरण")))
    return prefer("transfer");
  if (has("fees") && has("collect")) return prefer("collect");
  if (has("return") && (has("book") || has("library"))) return prefer("return-book");
  if (has("book") && has("issue")) return prefer("issue-book");
  if ((has("verify") && has("documents")) || /दस्तावेज़.*जाँच|आवेदन सत्यापित/.test(q))
    return prefer("verify-docs");
  if (has("ticket") && key === "SUPER_ADMIN") return prefer("queue");
  if (has("ticket") && (key || has("add") || has("raise"))) return prefer("tickets");
  if (!features.length) return;
  // Weighted phrase coverage: missing a discriminative term should outweigh
  // several common words. Require two concepts unless the match is distinctive.
  let top = 0,
    found: RoleTask | undefined,
    tie = false;
  for (const { task, phrases } of index) {
    for (const phrase of phrases) {
      const matched = phrase.filter(has);
      if (!matched.length || (matched.length < phrase.length && matched.length < 2)) continue;
      if (
        matched.length === 1 &&
        ((frequencies.get(matched[0]!) ?? 0) > 1 || (features.length > 2 && !key))
      )
        continue;
      const sum = (arr: string[]) => arr.reduce((s, w) => s + weight(w), 0);
      const score =
        sum(matched) ** 2 / sum(phrase) +
        (key && roleGuides[key].tasks.includes(task.id) ? 0.65 : 0);
      if (score > top + 0.001) {
        top = score;
        found = task;
        tie = false;
      } else if (Math.abs(score - top) < 0.001 && found !== task) tie = true;
    }
  }
  return tie ? undefined : found;
}

const accessWords =
  /\b(can|allowed|able to|permission|rights|access|sakta|sakti|sakte|adhikar)\b|सकते|सकता|सकती|अनुमति/i;
const overview =
  /^(?:my|what|does|a|an|i|am|as|the|do|can|help|role|guide|duties|responsibilities|work|for|features|is|in|this|kya|kar|sakta|sakte|sakti|hu|hoon|hai|ka|ke|ki|main|mai|kaam|batao|मेरे|मैं|हूँ|का|के|की|काम|क्या|है|कर|सकता|सकती|हैं|भूमिका|बताओ|बताएं)$/i;
export type GuideResult = {
  role?: RoleKey;
  topicId: string;
  answer: GuideText;
  questions: GuideText[];
  citations: AssistantCitationLink[];
  sourceReview?: string;
  localOnly: true;
  composed?: boolean;
};
function languages(fn: (lang: keyof GuideText) => string): GuideText {
  return { en: fn("en"), hi: fn("hi"), hinglish: fn("hinglish") };
}
const scope = {
  en: "Actual access depends on your school and assigned permissions.",
  hi: "वास्तविक पहुँच स्कूल और आपकी अनुमति पर निर्भर है।",
  hinglish: "Actual access school aur assigned permissions par depend karta hai.",
};
const restricted = {
  en: "This action is outside the default role. Ask the administrator to check your assignment. Picking a guide cannot grant access.",
  hi: "यह काम डिफ़ॉल्ट भूमिका में शामिल नहीं है। एडमिन से भूमिका जाँचने को कहें। गाइड चुनने से अनुमति नहीं मिलती।",
  hinglish:
    "Default role mein ye action nahi hai. Admin se assignment check karwayein. Guide select karne se access nahi milta.",
};

export function retrieveGuidance(
  query: string,
  selected?: RoleKey,
  previous?: string,
): GuideResult | undefined {
  const pair = query
    .split(/\s+(?:vs\.?|versus|और|and|aur|या|or)\s+|[?;।]\s*/i)
    .filter((s) => s.trim());
  if (pair.length === 2) {
    const [a, b] = pair as [string, string];
    const first = identifyRole(a),
      second = identifyRole(b);
    if (
      first &&
      second &&
      first.key !== second.key &&
      /\b(vs|versus|difference|compare|farak|fark)\b|अंतर/i.test(query)
    ) {
      const keys = [first.key, second.key];
      return {
        topicId: "compare-roles",
        localOnly: true,
        sourceReview: roleRevision,
        answer: languages((l) =>
          keys.map((k) => roleGuides[k].name[l] + " · " + roleGuides[k].focus[l]).join("\n\n"),
        ),
        questions: keys.map((k) => roleGuides[k].name),
        citations: keys.map((k) => ({ label: roleGuides[k].name.en, href: roleUrl(k) })),
      };
    }
    if (!/\b(?:or|vs|versus)\b|या /i.test(query)) {
      const left = singleTask(a, selected, previous);
      const right = singleTask(b, left?.role ?? selected, previous);
      if (
        left &&
        right &&
        left.topicId !== right.topicId &&
        !left.topicId.startsWith("role-") &&
        !right.topicId.startsWith("role-")
      ) {
        const all = [...left.citations, ...right.citations];
        return {
          topicId: right.topicId,
          role: right.role ?? left.role,
          localOnly: true,
          composed: true,
          answer: languages((l) => "1. " + left.answer[l] + "\n\n2. " + right.answer[l]),
          questions: right.questions,
          citations: all.filter((ref, i) => all.findIndex((r) => r.href === ref.href) === i),
        };
      }
    }
  }
  return singleTask(query, selected, previous);
}

function singleTask(query: string, selected?: RoleKey, previous?: string): GuideResult | undefined {
  const raw = normalized(query);
  const named = identifyRole(query);
  const exactLabel = labelIndex.get(raw);
  // A role in a workflow title can be the object of the action ("assign teacher").
  const objectRole =
    /\b(?:student admissions?|student enrollment|parent (?:teacher )?meetings?|(?:substitute|replacement|proxy) teacher|assign (?:a )?(?:teacher|driver)|add (?:a )?(?:student|teacher|staff)|(?:record|take|mark|grade|review) student)\b|छात्र प्रवेश|अभिभावक बैठक|वैकल्पिक शिक्षक/i;
  const objectOnly =
    named &&
    (objectRole.test(raw) ||
      raw.includes("for my students") ||
      raw.includes("को अनुमति") ||
      raw.includes("को permissions") ||
      raw.includes("ko permission") ||
      raw.includes("for a student"));
  const target =
    named &&
    /\b(?:assign|add|appoint|give|grant|create|register)\b/.test(raw.split(named.name)[0]!) &&
    !/\b(as|am)\s+(?:a\s+)?$/.test(raw.split(named.name)[0]!);
  const actor =
    named &&
    !target &&
    !exactLabel &&
    !(
      ["STUDENT", "TEACHER", "TRANSPORT_DRIVER", "PARENT"].includes(named.key) &&
      objectOnly &&
      !raw.startsWith("i am ")
    )
      ? named
      : undefined;
  const key = actor?.key ?? selected;
  const stripped = actor ? (" " + raw + " ").replace(" " + actor.name + " ", " ").trim() : raw;
  const role = key ? roleGuides[key] : undefined;
  const link =
    key && role ? { label: role.name.en + " · Role guide", href: roleUrl(key) } : undefined;
  const next = (exclude?: string) =>
    role?.tasks
      .filter((id) => id !== exclude)
      .flatMap((id) => taskById.get(id)?.label ?? [])
      .slice(0, 4) ?? [];
  const card = (
    topicId: string,
    answer: GuideText,
    questions: GuideText[],
    citations: AssistantCitationLink[],
    sourceReview?: string,
  ): GuideResult => ({
    role: key,
    topicId,
    answer,
    questions,
    citations,
    sourceReview,
    localOnly: true,
  });
  if (
    !key &&
    /^(?:all roles|available roles|roles available|roles|my rights|my permissions|role guide|sabhi roles|सभी भूमिकाएँ|मेरी अनुमति)$/.test(
      raw,
    )
  ) {
    return card(
      "role-directory",
      {
        en: "Choose a role above to see its workflows. The directory lists all 28 guides. Your actual permissions depend on your account.",
        hi: "ऊपर भूमिका चुनें। सूची में सभी 28 भूमिकाओं के काम हैं। वास्तविक अनुमति आपके खाते पर निर्भर है।",
        hinglish:
          "Upar role chunein. Directory mein sabhi 28 roles ke guides hain. Actual permission aapke account par depend karti hai.",
      },
      [roleGuides.TEACHER.name, roleGuides.PARENT.name, roleGuides.STUDENT.name],
      [{ label: "All 28 roles", href: "/help/role-guide" }],
      roleRevision,
    );
  }
  if (
    key &&
    role &&
    link &&
    /^(?:(?:my|list|all|show|me|default|what|are|the|ka|ke|ki|kya|hai|hain|mujhe|sabhi|batao|मेरी|की|क्या|हैं|सभी)\s+)*(?:permissions|rights|capabilities|allowed actions|tasks|अधिकार|अनुमतियाँ)(?:\s+(?:batao|hain|hai|kya|हैं|क्या|बताओ))*$/.test(
      stripped,
    )
  ) {
    const tasks = defaultTasks[key].flatMap((id) => taskById.get(id) ?? []);
    return card(
      "capabilities-" + key,
      languages(
        (l) => role.name[l] + " · " + scope[l] + "\n\n" + tasks.map((t) => t.label[l]).join(" · "),
      ),
      next(),
      [link],
      roleRevision,
    );
  }
  if (
    role &&
    link &&
    (words(stripped).every((w) => overview.test(w)) ||
      /^(?:more|other tasks|aur kya|और क्या|help|options)$/.test(stripped))
  ) {
    return card(
      "role-" + key,
      languages((l) => role.name[l] + " · " + role.focus[l] + " " + scope[l]),
      next(),
      [link],
      roleRevision,
    );
  }
  if (
    role &&
    link &&
    (/^(?:not visible|access denied|nahi dikh raha|नहीं दिख रहा|403)$/.test(stripped) ||
      /(?:option missing|option nahi dikh raha|विकल्प नहीं दिख रहा)$/.test(stripped))
  ) {
    const p = taskById.get("permissions");
    if (p)
      return card(
        "permissions",
        p.answer,
        next(previous),
        [link, { label: p.label.en, href: "/help/" + p.source }],
        p.reviewed,
      );
  }
  if (!key && exactLabel?.source) return;
  const matched = bestTask(stripped, key);
  if (!matched) {
    if (
      actor &&
      role &&
      link &&
      !/(?:login|password|access|mobile|fees?|support|admission|help|app|otp|pricing|student|child|बच्च|पासवर्ड|लॉगिन)/i.test(
        stripped,
      )
    )
      return card(
        "role-" + key,
        languages(
          (l) =>
            role.name[l] +
            " · " +
            {
              en: "Which task do you need help with?",
              hi: "किस काम में मदद चाहिए?",
              hinglish: "Kis kaam mein help chahiye?",
            }[l],
        ),
        next(),
        [link],
        roleRevision,
      );
    return;
  }
  const id = matched.id;
  const governed = governedTasks.has(id);
  if (governed && /\b(who can|which roles?|kaun|kon)\b|कौन/.test(raw)) {
    const allowed = roleKeys.filter((k) => defaultTasks[k].includes(id));
    return card(
      "who-" + id,
      languages(
        (l) =>
          matched.label[l] +
          " · " +
          allowed.map((k) => roleGuides[k].name[l]).join(", ") +
          ". " +
          scope[l],
      ),
      [],
      [{ label: "Role guide", href: "/help/role-guide" }],
      roleRevision,
    );
  }
  if (key && link && role && governed && !defaultTasks[key].includes(id)) {
    return card(
      "outside-role",
      languages((l) => role.name[l] + " · " + matched.label[l] + ". " + restricted[l]),
      next(),
      [link],
      roleRevision,
    );
  }
  if (
    !key &&
    matched.source &&
    ["portal-ticket", "homework", "timetable", "permissions"].includes(id)
  )
    return;
  if (!key && ["demo", "queue", "tickets", "onboarding", "partner-setup"].includes(id)) return;
  const refs: AssistantCitationLink[] = [];
  if (matched.source) refs.push({ label: matched.label.en, href: "/help/" + matched.source });
  if (link) refs.push(link);
  if (!refs.length) refs.push({ label: "Role guide", href: "/help/role-guide#task-" + id });
  const answer = languages((l) => {
    const prefix = role ? role.name[l] + " · " : "";
    return prefix + matched.answer[l] + (key && accessWords.test(query) ? " " + scope[l] : "");
  });
  return card(id, answer, next(id), refs, matched.reviewed ?? roleRevision);
}
