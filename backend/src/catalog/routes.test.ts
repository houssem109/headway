import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";
import express, { type RequestHandler } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { createMemoryStore } from "./memoryStore.js";
import { createCatalogRoutes } from "./routes.js";
import { createCatalogService } from "./service.js";

const users = {
  admin: { id: randomUUID(), role: "admin" as const },
  alice: { id: randomUUID(), role: "student" as const },
  bob: { id: randomUUID(), role: "student" as const },
};
type User = keyof typeof users;

const fakeAuth: RequestHandler = (req, res, next) => {
  const user = users[req.header("x-user") as User];
  if (!user) return requireAuth(req, res, next);
  req.profile = { ...user, email: "t@example.com", full_name: "", extra: {} };
  next();
};

let store = createMemoryStore();
const app = express();
app.use(express.json());
const routes = createCatalogRoutes({ getStore: () => store, authenticate: [fakeAuth] });
app.use("/api/catalog", routes.publicRoutes);
app.use("/student/choices", routes.studentRoutes);
app.use("/admin/catalog", routes.adminRoutes);

let server: ReturnType<typeof app.listen>;
let base = "";

async function call(method: string, path: string, user?: User, body?: unknown) {
  const response = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", ...(user ? { "x-user": user } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, body: (await response.json()) as any };
}

let uni: string;
let program: string;
let hidden: string;
let hiddenUni: string;
let hiddenUniProgram: string;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

beforeEach(async () => {
  store = createMemoryStore();
  const s = createCatalogService(store);
  await s.createField({ entity: "program", type: "text", label: "Fees" });
  await s.createField({ entity: "program", type: "text", label: "Internal", showInStudentDetails: false });
  await s.createField({ entity: "program", type: "text", label: "Old" });
  await s.createField({ entity: "university", type: "text", label: "Secret", showInStudentDetails: false });
  uni = (await s.createUniversity({ name: "Uni A", city: "Berlin", extra: { secret: "s" } })).id;
  program = (await s.createProgram(uni, { name: "Info", level: "Bachelor", extra: { fees: "0 €", internal: "i", old: "o" } })).id;
  hidden = (await s.createProgram(uni, { name: "Draft", level: "Master", isPublished: false })).id;
  hiddenUni = (await s.createUniversity({ name: "Uni B", isPublished: false })).id;
  hiddenUniProgram = (await s.createProgram(hiddenUni, { name: "Math", level: "Master" })).id;
  const old = (await s.listFields()).find((f) => f.key === "old")!;
  await s.updateField(old.id, { isArchived: true });
});

describe("public catalogue", () => {
  it("returns only published universities and programmes", async () => {
    const { body } = await call("GET", "/api/catalog");
    assert.deepEqual(body.universities.map((u: any) => u.id), [uni]);
    assert.deepEqual(body.universities[0].extra, {});
    assert.deepEqual(body.programs.map((p: any) => p.id), [program]);
    assert.equal((await call("GET", `/api/catalog/programs/${hidden}`)).status, 404);
    assert.equal((await call("GET", `/api/catalog/programs/${hiddenUniProgram}`)).status, 404);
    assert.equal((await call("GET", "/api/catalog/programs/nope")).status, 404);
  });

  it("returns only visible, active fields", async () => {
    const { body } = await call("GET", `/api/catalog/programs/${program}`);
    assert.deepEqual(body.program.extra, { fees: "0 €" });
    assert.deepEqual(body.fields.map((f: any) => f.key), ["fees"]);
  });

  it("shows a newly added field immediately", async () => {
    await call("POST", "/admin/catalog/fields", "admin", { entity: "program", type: "number", label: "Semesters" });
    await call("PATCH", `/admin/catalog/programs/${program}`, "admin", { extra: { semesters: 6 } });
    const { body } = await call("GET", `/api/catalog/programs/${program}`);
    assert.equal(body.program.extra.semesters, 6);
  });
});

describe("admin catalogue", () => {
  const adminCalls = () => [
    ["GET", "/universities"], ["POST", "/universities"], ["GET", `/universities/${uni}`],
    ["PATCH", `/universities/${uni}`], ["DELETE", `/universities/${uni}`], ["POST", `/universities/${uni}/logo`],
    ["POST", `/universities/${uni}/programs`], ["PUT", `/universities/${uni}/programs/order`],
    ["PATCH", `/programs/${program}`], ["POST", `/programs/${program}/duplicate`], ["DELETE", `/programs/${program}`],
    ["GET", "/tests"], ["POST", "/tests"], ["DELETE", `/tests/${uni}`],
    ["GET", "/fields"], ["POST", "/fields"], ["PUT", "/fields/order"], ["DELETE", `/fields/${uni}?confirm=true`],
  ] as const;

  it("rejects anonymous users and students on every route", async () => {
    const before = store.dump();
    for (const [method, path] of adminCalls()) {
      assert.equal((await call(method, `/admin/catalog${path}`)).status, 401, path);
      assert.equal((await call(method, `/admin/catalog${path}`, "alice")).status, 403, path);
    }
    assert.equal(store.dump(), before);
  });

  it("rejects unknown and protected properties", async () => {
    const res = await call("PATCH", `/admin/catalog/programs/${program}`, "admin", { universityId: hiddenUni });
    assert.equal(res.status, 400);
    assert.equal(res.body.fields.universityId, "unknown");
    assert.equal((await call("PATCH", `/admin/catalog/universities/${uni}`, "admin", { logo: "x" })).status, 400);
    assert.equal((await call("POST", "/admin/catalog/universities", "admin", { name: "Uni A" })).status, 409);
  });

  it("needs the programme count to delete a university", async () => {
    assert.equal((await call("DELETE", `/admin/catalog/universities/${uni}`, "admin")).status, 409);
    const res = await call("DELETE", `/admin/catalog/universities/${uni}?confirmPrograms=2`, "admin");
    assert.equal(res.body.deletedPrograms, 2);
  });

  it("duplicates, reorders and keeps archived values", async () => {
    const copy = await call("POST", `/admin/catalog/programs/${program}/duplicate`, "admin");
    assert.equal(copy.body.isPublished, false);
    const ids = [hidden, copy.body.id, program];
    assert.equal((await call("PUT", `/admin/catalog/universities/${uni}/programs/order`, "admin", { ids })).status, 200);
    const detail = await call("GET", `/admin/catalog/universities/${uni}`, "admin");
    assert.deepEqual(detail.body.programs.map((p: any) => p.id), ids);
    assert.equal("old" in detail.body.programs[2].extra, false);
    assert.equal((await store.get("program", program))?.extra.old, "o");
  });

  it("deletes a field only with confirmation", async () => {
    const field = (await store.list("field")).find((f) => f.key === "fees")!;
    assert.equal((await call("DELETE", `/admin/catalog/fields/${field.id}`, "admin")).status, 400);
    assert.equal((await call("DELETE", `/admin/catalog/fields/${field.id}?confirm=true`, "admin")).status, 200);
    assert.equal("fees" in (await store.get("program", program))!.extra, false);
  });
});

describe("student choices", () => {
  const choose = (user: User, programId = program) => call("POST", "/student/choices", user, { programId });

  it("keeps each student's choices private", async () => {
    const { status, body } = await choose("alice");
    assert.equal(status, 201);
    assert.equal(body.choice.snapshot.city, "Berlin");
    assert.deepEqual((await call("GET", "/student/choices", "bob")).body.choices, []);
    assert.equal((await call("DELETE", `/student/choices/${body.choice.id}`, "bob")).status, 404);
    const forged = await call("POST", "/student/choices", "bob", { programId: program, studentId: users.alice.id });
    assert.equal(forged.status, 400);
    assert.equal((await call("GET", "/student/choices", "alice")).body.choices.length, 1);
    assert.equal((await call("GET", "/student/choices")).status, 401);
    assert.equal((await call("DELETE", `/student/choices/${body.choice.id}`, "alice")).status, 200);
  });

  it("rejects duplicates and unpublished programmes", async () => {
    await choose("alice");
    assert.equal((await choose("alice")).status, 409);
    assert.equal((await choose("bob")).status, 201);
    assert.equal((await choose("alice", hidden)).status, 404);
  });

  it("keeps the snapshot after the programme is deleted", async () => {
    await choose("alice");
    await call("DELETE", `/admin/catalog/programs/${program}`, "admin");
    const [choice] = (await call("GET", "/student/choices", "alice")).body.choices;
    assert.equal(choice.programId, null);
    assert.equal(choice.snapshot.name, "Info");
  });
});
