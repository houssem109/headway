import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";
import express, { type RequestHandler } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { createMemoryStore } from "./memoryStore.js";
import { createParcoursRoutes } from "./routes.js";
import { SEED_STEP_IDS } from "./seed.js";
import { createParcoursService } from "./service.js";
import type { InstitutionChoice } from "./types.js";

const users = {
  admin: { id: randomUUID(), role: "admin" as const },
  alice: { id: randomUUID(), role: "student" as const },
  bob: { id: randomUUID(), role: "student" as const },
};
type User = keyof typeof users;

const fakeAuth: RequestHandler = (req, res, next) => {
  const user = users[req.header("x-user") as User];
  if (!user) return requireAuth(req, res, next);
  req.profile = { ...user, email: `${user.role}@example.com`, full_name: user.role, extra: {} };
  next();
};

const institutions: InstitutionChoice[] = [
  {
    id: "aaaaaaaaaaaaaaaaaaaaaaaa",
    name: "Plus University",
    acronym: "PU",
    city: "Tunis",
    status: "H+",
    officialUrl: "https://anabin.kmk.org/db/institutionen/aaaaaaaaaaaaaaaaaaaaaaaa",
    searchText: "plus university",
  },
  {
    id: "bbbbbbbbbbbbbbbbbbbbbbbb",
    name: "Minus University",
    acronym: "",
    city: "Sfax",
    status: "H-",
    officialUrl: "https://anabin.kmk.org/db/institutionen/bbbbbbbbbbbbbbbbbbbbbbbb",
    searchText: "minus university",
  },
  {
    id: "cccccccccccccccccccccccc",
    name: "Partial University",
    acronym: "",
    city: "Sousse",
    status: "H+/-",
    officialUrl: "https://anabin.kmk.org/db/institutionen/cccccccccccccccccccccccc",
    searchText: "partial university",
  },
];

let store = createMemoryStore(institutions);
const app = express();
app.use(express.json());
const routes = createParcoursRoutes({ getStore: () => store, authenticate: [fakeAuth] });
app.use("/student/parcours", routes.studentRoutes);
app.use("/admin/parcours", routes.adminRoutes);

let server: ReturnType<typeof app.listen>;
let base = "";

function profileAnswers() {
  return {
    firstName: "Alice",
    lastName: "Martin",
    birthDate: "2004-03-12",
    birthPlace: "Tunis",
    country: "TN",
    email: "alice@example.com",
    phone: "20111222",
    city: "Tunis",
    address: "1 Avenue Habib",
    currentSituation: "student",
    bacSection: "Math",
    bacYear: "2023 / 16.2",
    lastDiploma: "Bachelor",
    germanLevel: "B1",
    englishLevel: "B2",
    desiredProgram: "Master Computer Science",
    domain: "Computer science",
    targetCity: "Berlin",
    startDate: "October 2027",
    budget: "12000",
    housing: "Student residence",
  };
}

function financingAnswers(funding = "blocked_account") {
  return {
    funding,
    healthInsurance: "Public insurance",
    travelInsurance: "Covered",
  };
}

async function call(method: string, path: string, user?: User, body?: unknown) {
  const response = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", ...(user ? { "x-user": user } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  return { status: response.status, body: text ? (JSON.parse(text) as any) : null };
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

beforeEach(async () => {
  store = createMemoryStore(institutions);
  store.addStudent({ id: users.alice.id, email: "alice@example.com", fullName: "Alice" });
  store.addStudent({ id: users.bob.id, email: "bob@example.com", fullName: "Bob" });
  await createParcoursService(store).seedIfEmpty();
});

describe("parcours locking", () => {
  it("locks later steps and refuses a locked submission", async () => {
    const list = await call("GET", "/student/parcours", "alice");
    assert.equal(list.status, 200);
    assert.equal(list.body.steps[0].status, "in_progress");
    assert.equal(list.body.steps[1].status, "locked");
    assert.equal(list.body.steps[2].status, "locked");
    assert.equal(list.body.steps[0].slug, "university");
    const bySlug = await call("GET", "/student/parcours/university", "alice");
    assert.equal(bySlug.status, 200);
    assert.equal(bySlug.body.step.slug, "university");

    const locked = await call("POST", `/student/parcours/${SEED_STEP_IDS.passport}/submit`, "alice", {
      answers: { hasPassport: "true" },
    });
    assert.equal(locked.status, 403);
    assert.equal(locked.body.code, "STEP_LOCKED");

    const opened = await call("GET", `/student/parcours/${SEED_STEP_IDS.passport}`, "alice");
    assert.equal(opened.status, 403);
  });

  it("saves a passport submitted from the short step URL and lets the student change it", async () => {
    await call("POST", "/student/parcours/university/submit", "alice", {
      answers: { institution: "aaaaaaaaaaaaaaaaaaaaaaaa" },
    });
    const passport = await call("POST", "/student/parcours/passport/submit", "alice", {
      answers: { hasPassport: "true" },
    });
    assert.equal(passport.status, 200);
    assert.equal(passport.body.progress.status, "completed");
    const afterPassport = await call("GET", "/student/parcours", "alice");
    assert.equal(afterPassport.body.steps[2].status, "in_progress");

    const changed = await call("POST", "/student/parcours/passport/submit", "alice", {
      answers: { hasPassport: "true" },
    });
    assert.equal(changed.status, 200);

    const steps = await call("GET", "/admin/parcours/steps", "admin");
    const passportStep = steps.body.steps.find((step: { slug: string }) => step.slug === "passport");
    await call("PUT", `/admin/parcours/steps/${passportStep.id}`, "admin", {
      ...passportStep,
      allowStudentEdit: false,
    });
    const blockedEdit = await call("POST", "/student/parcours/passport/submit", "alice", {
      answers: { hasPassport: "true" },
    });
    assert.equal(blockedEdit.status, 409);
  });

  it("keeps one student from reading another student's step", async () => {
    await call("POST", `/student/parcours/${SEED_STEP_IDS.university}/submit`, "alice", {
      answers: { institution: "aaaaaaaaaaaaaaaaaaaaaaaa" },
    });
    const bob = await call("GET", "/student/parcours", "bob");
    assert.equal(bob.body.steps[0].status, "in_progress");
    const aliceStep = await call("GET", `/admin/parcours/students/${users.alice.id}`, "bob");
    assert.equal(aliceStep.status, 403);
  });
});

describe("step 1 rules", () => {
  it("completes H+ and unlocks the next step", async () => {
    const result = await call("POST", `/student/parcours/${SEED_STEP_IDS.university}/submit`, "alice", {
      answers: { institution: "aaaaaaaaaaaaaaaaaaaaaaaa" },
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.progress.status, "completed");
    assert.equal(result.body.progress.result.institutionUrl.includes(institutions[0]!.id), true);
    const list = await call("GET", "/student/parcours", "alice");
    assert.equal(list.body.steps[1].status, "in_progress");
  });

  it("blocks H- and H+/-", async () => {
    const minus = await call("POST", `/student/parcours/${SEED_STEP_IDS.university}/submit`, "alice", {
      answers: { institution: "bbbbbbbbbbbbbbbbbbbbbbbb" },
    });
    assert.equal(minus.body.progress.status, "blocked");
    assert.match(minus.body.progress.result.message.en, /not recognised/);

    const partial = await call("POST", `/student/parcours/${SEED_STEP_IDS.university}/submit`, "bob", {
      answers: { institution: "cccccccccccccccccccccccc" },
    });
    assert.equal(partial.body.progress.status, "blocked");
    assert.equal(partial.body.progress.result.linkUrl, "https://zab.kmk.org/en/career-counseling");
    const list = await call("GET", "/student/parcours", "bob");
    assert.equal(list.body.steps[1].status, "locked");
  });
});

describe("verification and manual actions", () => {
  async function reachFinancing(user: User) {
    await call("POST", `/student/parcours/${SEED_STEP_IDS.university}/submit`, user, {
      answers: { institution: "aaaaaaaaaaaaaaaaaaaaaaaa" },
    });
    await call("POST", `/student/parcours/${SEED_STEP_IDS.passport}/submit`, user, {
      answers: { hasPassport: "true" },
    });
  }

  it("completes a blocked account without verification", async () => {
    await reachFinancing("alice");
    const result = await call("POST", `/student/parcours/${SEED_STEP_IDS.financing}/submit`, "alice", {
      answers: financingAnswers(),
    });
    assert.equal(result.body.progress.status, "completed");
  });

  it("verifies sponsorship, or requests changes and accepts a resubmission", async () => {
    await reachFinancing("alice");
    const body = new FormData();
    body.append("fieldKey", "sponsorDocument");
    body.append("file", new Blob([Buffer.from("%PDF-test")], { type: "application/pdf" }), "sponsor.pdf");
    const uploaded = await fetch(`${base}/student/parcours/${SEED_STEP_IDS.financing}/files`, {
      method: "POST",
      headers: { "x-user": "alice" },
      body,
    });
    assert.equal(uploaded.status, 200);
    const file = (await uploaded.json()) as { id: string };

    const submitted = await call("POST", `/student/parcours/${SEED_STEP_IDS.financing}/submit`, "alice", {
      answers: { ...financingAnswers("sponsorship"), sponsorDocument: file.id },
    });
    assert.equal(submitted.body.progress.status, "submitted");

    const queue = await call("GET", "/admin/parcours/queue", "admin");
    assert.equal(queue.body.items.length, 1);

    const missing = await call(
      "POST",
      `/admin/parcours/submissions/${users.alice.id}/${SEED_STEP_IDS.financing}/changes`,
      "admin",
      { comment: "" },
    );
    assert.equal(missing.status, 400);

    const changes = await call(
      "POST",
      `/admin/parcours/submissions/${users.alice.id}/${SEED_STEP_IDS.financing}/changes`,
      "admin",
      { comment: "Please upload a clearer document." },
    );
    assert.equal(changes.body.progress.status, "changes_requested");

    const studentView = await call("GET", `/student/parcours/${SEED_STEP_IDS.financing}`, "alice");
    assert.equal(studentView.body.progress.comment, "Please upload a clearer document.");

    const resubmitted = await call("POST", `/student/parcours/${SEED_STEP_IDS.financing}/submit`, "alice", {
      answers: { ...financingAnswers("sponsorship"), sponsorDocument: file.id },
    });
    assert.equal(resubmitted.body.progress.status, "submitted");

    const verified = await call(
      "POST",
      `/admin/parcours/submissions/${users.alice.id}/${SEED_STEP_IDS.financing}/verify`,
      "admin",
    );
    assert.equal(verified.body.progress.status, "completed");
  });

  it("unlocks a blocked step with a required note", async () => {
    await call("POST", `/student/parcours/${SEED_STEP_IDS.university}/submit`, "alice", {
      answers: { institution: "bbbbbbbbbbbbbbbbbbbbbbbb" },
    });
    const noNote = await call(
      "POST",
      `/admin/parcours/students/${users.alice.id}/steps/${SEED_STEP_IDS.university}/unlock`,
      "admin",
      { note: "" },
    );
    assert.equal(noNote.status, 400);

    const unlocked = await call(
      "POST",
      `/admin/parcours/students/${users.alice.id}/steps/${SEED_STEP_IDS.university}/unlock`,
      "admin",
      { note: "Sorted out by email." },
    );
    assert.equal(unlocked.status, 200);
    const step = unlocked.body.steps.find((item: any) => item.step.id === SEED_STEP_IDS.university);
    assert.equal(step.progress.status, "in_progress");
    assert.equal(unlocked.body.events.some((event: any) => event.action === "unlocked"), true);
  });

  it("hides university and Anabin links until the chosen steps are completed", async () => {
    const start = await call("GET", "/student/parcours", "alice");
    assert.equal(start.body.showUniversity, false);
    assert.equal(start.body.showAnabin, false);

    await call("POST", "/student/parcours/university/submit", "alice", {
      answers: { institution: "aaaaaaaaaaaaaaaaaaaaaaaa" },
    });
    const afterUniversity = await call("GET", "/student/parcours", "alice");
    assert.equal(afterUniversity.body.showUniversity, false);

    await call("POST", "/student/parcours/passport/submit", "alice", {
      answers: { hasPassport: "true" },
    });
    const afterPassport = await call("GET", "/student/parcours", "alice");
    assert.equal(afterPassport.body.showUniversity, true);
    assert.equal(afterPassport.body.showAnabin, true);

    const saved = await call("PUT", "/admin/parcours/settings", "admin", {
      contactEmail: "admin@example.com",
      contactPhone: "95398928",
      universityUnlockStepIds: [SEED_STEP_IDS.university],
      anabinUnlockStepIds: [],
    });
    assert.equal(saved.status, 200);
    const unlocked = await call("GET", "/student/parcours", "bob");
    assert.equal(unlocked.body.showUniversity, false);
    assert.equal(unlocked.body.showAnabin, true);
  });

  it("keeps the study roadmap locked until verification is finished", async () => {
    const start = await call("GET", "/student/parcours", "alice");
    assert.equal(start.body.showRoadmap, false);
    assert.equal(start.body.steps.length, 3);
    assert.equal(start.body.steps.some((step: { slug: string }) => step.slug === "profile"), false);
    assert.equal(start.body.profileStep.slug, "profile");
    assert.equal(start.body.profileStep.status, "in_progress");
    assert.equal(start.body.roadmapSteps.length, 9);
    assert.equal(start.body.roadmapSteps[0].slug, "anabin-file");
    assert.equal(start.body.roadmapSteps[3].slug, "choose-university");
    assert.equal(start.body.roadmapSteps[7].slug, "consular-portal");
    assert.equal(start.body.roadmapSteps[8].slug, "visa-deposit");
    assert.equal(start.body.roadmapSteps[0].status, "locked");

    const openProfile = await call("GET", "/student/parcours/profile", "alice");
    assert.equal(openProfile.status, 200);

    const locked = await call("POST", "/student/parcours/anabin-file/submit", "alice", {
      answers: { anabinFileReady: "true" },
    });
    assert.equal(locked.status, 403);
    assert.equal(locked.body.code, "STEP_LOCKED");

    await call("POST", "/student/parcours/university/submit", "alice", {
      answers: { institution: "aaaaaaaaaaaaaaaaaaaaaaaa" },
    });
    await call("POST", "/student/parcours/passport/submit", "alice", {
      answers: { hasPassport: "true" },
    });
    await call("POST", "/student/parcours/financing/submit", "alice", {
      answers: financingAnswers(),
    });
    const afterFinancing = await call("GET", "/student/parcours", "alice");
    assert.equal(afterFinancing.body.showRoadmap, false);
    await call("POST", "/student/parcours/profile/submit", "alice", {
      answers: profileAnswers(),
    });
    const opened = await call("GET", "/student/parcours", "alice");
    assert.equal(opened.body.showRoadmap, true);
    assert.equal(opened.body.roadmapSteps[0].status, "in_progress");
    assert.equal(opened.body.roadmapSteps[0].slug, "anabin-file");

    const saved = await call("PUT", "/admin/parcours/settings", "admin", {
      roadmapUnlockStepIds: [SEED_STEP_IDS.university],
    });
    assert.equal(saved.status, 200);
    const bob = await call("GET", "/student/parcours", "bob");
    assert.equal(bob.body.showRoadmap, false);
    await call("POST", "/student/parcours/university/submit", "bob", {
      answers: { institution: "aaaaaaaaaaaaaaaaaaaaaaaa" },
    });
    const bobAfterUniversity = await call("GET", "/student/parcours", "bob");
    assert.equal(bobAfterUniversity.body.showRoadmap, false);
    await call("POST", "/student/parcours/profile/submit", "bob", {
      answers: profileAnswers(),
    });
    const bobOpened = await call("GET", "/student/parcours", "bob");
    assert.equal(bobOpened.body.showRoadmap, true);
  });

  it("prefills the profile step from Settings and lets the admin change it", async () => {
    store.addStudent({
      id: users.alice.id,
      email: "alice@example.com",
      fullName: "Alice Martin",
      extra: { firstName: "Alice", lastName: "Martin", birthDate: "2004-03-12", country: "TN", phone: "20111222" },
    });

    const profile = await call("GET", "/student/parcours/profile", "alice");
    assert.equal(profile.status, 200);
    assert.equal(profile.body.progress.answers.firstName, "Alice");
    assert.equal(profile.body.progress.answers.lastName, "Martin");
    assert.equal(profile.body.progress.answers.birthDate, "2004-03-12");
    assert.equal(profile.body.progress.answers.country, "TN");
    assert.equal(profile.body.progress.answers.phone, "20111222");
    assert.equal(profile.body.progress.answers.email, "alice@example.com");
    assert.equal(profile.body.progress.answers.city, undefined);

    const steps = await call("GET", "/admin/parcours/steps", "admin");
    const profileStep = steps.body.steps.find((step: { slug: string }) => step.slug === "profile");
    const renamed = await call("PUT", `/admin/parcours/steps/${profileStep.id}`, "admin", {
      ...profileStep,
      title: { en: "Student file", fr: "Dossier étudiant", ar: "ملف الطالب" },
      fields: [
        ...profileStep.fields,
        {
          id: "field_motivation",
          key: "motivation",
          type: "textarea",
          required: false,
          label: { en: "Motivation", fr: "Motivation", ar: "الدافع" },
          placeholder: { en: "", fr: "", ar: "" },
          help: { en: "", fr: "", ar: "" },
          options: [],
          showWhen: null,
          section: { en: "Study project", fr: "Projet d'études", ar: "المشروع الدراسي" },
          fillFrom: "",
        },
      ],
    });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.body.title.en, "Student file");
    assert.equal(renamed.body.fields.some((field: { key: string }) => field.key === "motivation"), true);

    const removed = await call("PUT", `/admin/parcours/steps/${profileStep.id}`, "admin", {
      ...renamed.body,
      fields: renamed.body.fields.filter((field: { key: string }) => field.key !== "housing"),
    });
    assert.equal(removed.status, 200);
    assert.equal(removed.body.fields.some((field: { key: string }) => field.key === "housing"), false);
  });

  it("accepts a profile submit when optional fields are empty", async () => {
    const saved = await call("POST", "/student/parcours/profile/submit", "alice", {
      answers: profileAnswers(),
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.progress.status, "completed");
    assert.equal(saved.body.progress.answers.homeUniversity, "");
    assert.equal(saved.body.progress.answers.specialty, "");
    assert.equal(saved.body.progress.answers.studyYear, "");
    assert.equal(saved.body.progress.answers.certificates, "");

    const missingRequired = await call("POST", "/student/parcours/profile/submit", "alice", {
      answers: { ...profileAnswers(), firstName: "" },
    });
    assert.equal(missingRequired.status, 400);
    assert.equal(missingRequired.body.code, "VALIDATION");
  });

  it("lets the admin save status notes that students see on the step", async () => {
    const steps = await call("GET", "/admin/parcours/steps", "admin");
    const university = steps.body.steps.find((step: { slug: string }) => step.slug === "university");
    const saved = await call("PUT", `/admin/parcours/steps/${university.id}`, "admin", {
      ...university,
      statusNote: {
        en: "Bring the enrolment letter.\nhttps://www.uni-assist.de",
        fr: "Apportez la lettre d'inscription.\nhttps://www.uni-assist.de",
        ar: "أحضر رسالة التسجيل.\nhttps://www.uni-assist.de",
      },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.statusNote.en.includes("uni-assist.de"), true);

    const studentStep = await call("GET", "/student/parcours/university", "alice");
    assert.equal(studentStep.status, 200);
    assert.equal(studentStep.body.step.statusNote.en.includes("uni-assist.de"), true);
  });

  it("rejects students on admin routes", async () => {
    assert.equal((await call("GET", "/admin/parcours/steps", "alice")).status, 403);
    assert.equal((await call("GET", "/admin/parcours/queue")).status, 401);
  });
});
