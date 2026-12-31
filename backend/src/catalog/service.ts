import type { CatalogStore } from "./store.js";
import {
  CatalogError,
  LEVELS,
  conflict,
  invalid,
  notFound,
  type Entity,
  type Extra,
  type FieldDefinition,
  type Level,
  type Program,
  type StudentChoice,
  type University,
} from "./types.js";
import { Body, activeFields, fieldOptions, isUuid, mergeExtra, pickExtra, readFieldInput, readLogo } from "./validation.js";

/** Custom fields the student cards use for tags, search and the level filter. */
export const CARD_KEYS = ["city", "teaching_language", "required_language_level"];

const UNIVERSITY_KEYS = ["name", "state", "city", "logoIsOfficial", "website", "isPublished", "sortOrder", "extra"];
const PROGRAM_KEYS = ["name", "level", "category", "isPublished", "sortOrder", "extra"];
const TEST_KEYS = ["code", "name", "extra"];

async function load<K extends "university" | "program" | "test" | "field">(store: CatalogStore, table: K, id: string) {
  const row = isUuid(id) ? await store.get(table, id) : null;
  if (!row) throw notFound();
  return row;
}

async function context(store: CatalogStore) {
  const [fields, tests] = await Promise.all([store.list("field"), store.list("test")]);
  return { fields, tests, testCodes: tests.map((test) => test.code) };
}

type Context = Awaited<ReturnType<typeof context>>;

function visibleFields(ctx: Context, entity: Entity, level?: Level) {
  return activeFields(ctx.fields, entity, level).filter((field) => field.showInStudentDetails);
}

function adminView<T extends { extra: Extra }>(row: T, ctx: Context, entity: Entity): T {
  return { ...row, extra: pickExtra(row.extra, activeFields(ctx.fields, entity)) };
}

function publicField(field: FieldDefinition, ctx: Context) {
  return {
    entity: field.entity,
    key: field.key,
    label: field.label,
    type: field.type,
    options: fieldOptions(field, ctx.testCodes),
    optionsSource: field.optionsSource,
    appliesToLevel: field.appliesToLevel,
    section: field.section,
    translations: field.translations,
    sortOrder: field.sortOrder,
  };
}

function adminField(field: FieldDefinition, ctx: Context) {
  return { ...field, options: fieldOptions(field, ctx.testCodes) };
}

function publicUniversity(row: University, ctx: Context) {
  return {
    id: row.id,
    name: row.name,
    state: row.state,
    city: row.city,
    logo: row.logo,
    logoIsOfficial: row.logoIsOfficial,
    website: row.website,
    extra: pickExtra(row.extra, visibleFields(ctx, "university")),
  };
}

function publicProgram(row: Program, fields: FieldDefinition[]) {
  return {
    id: row.id,
    universityId: row.universityId,
    name: row.name,
    level: row.level,
    category: row.category,
    extra: pickExtra(row.extra, fields),
  };
}

function choiceView(choice: StudentChoice) {
  return { id: choice.id, programId: choice.programId, snapshot: choice.snapshot, createdAt: choice.createdAt };
}

/** A save that only flips publication skips custom-field checks. */
function onlyPublishing(input: unknown) {
  const keys = input && typeof input === "object" ? Object.keys(input) : [];
  return keys.length === 1 && keys[0] === "isPublished";
}

async function unique<T>(field: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof CatalogError && error.code === "CONFLICT") {
      throw conflict(error.message, { [field]: "taken" });
    }
    throw error;
  }
}

function nextOrder(rows: { sortOrder: number }[]) {
  return rows.reduce((max, row) => Math.max(max, row.sortOrder), -1) + 1;
}

function readIds(input: unknown, expected: string[]) {
  const body = new Body(input, ["ids"]);
  const ids = body.raw("ids");
  const known = new Set(expected);
  if (!Array.isArray(ids) || ids.length !== known.size || new Set(ids).size !== ids.length || !ids.every((id) => known.has(id))) {
    body.errors.ids = "invalid";
  }
  body.done();
  return ids as string[];
}

async function applyOrder(store: CatalogStore, table: "program" | "field", rows: { id: string; sortOrder: number }[], ids: string[]) {
  const current = new Map(rows.map((row) => [row.id, row.sortOrder]));
  for (const [index, id] of ids.entries()) {
    if (current.get(id) !== index) {
      await store.update(table, id, { sortOrder: index });
    }
  }
}

export function createCatalogService(store: CatalogStore) {
  async function publishedProgram(id: string) {
    const program = await load(store, "program", id);
    const university = await load(store, "university", program.universityId);
    if (!program.isPublished || !university.isPublished) throw notFound();
    return { program, university };
  }

  function universityData(input: unknown, ctx: Context, current: University | null, sortOrder: number) {
    const body = new Body(input, UNIVERSITY_KEYS);
    const data = {
      name: body.text("name", current?.name ?? "", { required: true }),
      state: body.text("state", current?.state ?? "", { max: 120 }),
      city: body.text("city", current?.city ?? "", { max: 120 }),
      logoIsOfficial: body.bool("logoIsOfficial", current?.logoIsOfficial ?? false),
      website: body.url("website", current?.website ?? null),
      isPublished: body.bool("isPublished", current?.isPublished ?? true),
      sortOrder: body.int("sortOrder", current?.sortOrder ?? sortOrder),
      extra:
        current && onlyPublishing(input)
          ? current.extra
          : mergeExtra(body.raw("extra"), current?.extra ?? {}, activeFields(ctx.fields, "university"), ctx.testCodes, body.errors),
    };
    body.done();
    return data;
  }

  function programData(input: unknown, ctx: Context, current: Program | null, sortOrder: number) {
    const body = new Body(input, PROGRAM_KEYS);
    const level = body.oneOf("level", LEVELS, current?.level ?? "");
    const data = {
      name: body.text("name", current?.name ?? "", { required: true }),
      level,
      category: body.text("category", current?.category ?? "", { max: 120 }),
      isPublished: body.bool("isPublished", current?.isPublished ?? true),
      sortOrder: body.int("sortOrder", current?.sortOrder ?? sortOrder),
      extra:
        current && onlyPublishing(input)
          ? current.extra
          : mergeExtra(body.raw("extra"), current?.extra ?? {}, activeFields(ctx.fields, "program", level), ctx.testCodes, body.errors),
    };
    body.done();
    return data;
  }

  function testData(input: unknown, ctx: Context, current: { code: string; name: string; extra: Extra } | null) {
    // The code is what degrees store, so it cannot change later.
    const body = new Body(input, current ? ["name", "extra"] : TEST_KEYS);
    const code = current?.code ?? body.text("code", "", { required: true, max: 40 });
    if (!current && code && !/^[\p{L}\p{N}_.+-]+$/u.test(code)) body.errors.code = "code";
    const data = {
      code,
      name: body.text("name", current?.name ?? "", { required: true }),
      extra: mergeExtra(body.raw("extra"), current?.extra ?? {}, activeFields(ctx.fields, "test"), ctx.testCodes, body.errors),
    };
    body.done();
    return data;
  }

  return {
    // Public
    async publicCatalog() {
      const [ctx, universities, programs] = await Promise.all([
        context(store),
        store.list("university", { isPublished: true }),
        store.list("program", { isPublished: true }),
      ]);
      const shown = new Set(universities.map((row) => row.id));
      const cardFields = Object.fromEntries(
        LEVELS.map((level) => [level, visibleFields(ctx, "program", level).filter((f) => CARD_KEYS.includes(f.key))]),
      ) as Record<Level, FieldDefinition[]>;
      return {
        universities: universities.map((row) => publicUniversity(row, ctx)),
        programs: programs
          .filter((row) => shown.has(row.universityId))
          .map((row) => publicProgram(row, cardFields[row.level])),
        fields: visibleFields(ctx, "university").map((field) => publicField(field, ctx)),
      };
    },

    async publicProgram(id: string) {
      const [{ program, university }, ctx] = await Promise.all([publishedProgram(id), context(store)]);
      const fields = visibleFields(ctx, "program", program.level);
      const view = publicProgram(program, fields);
      const used = new Set(
        fields.filter((field) => field.optionsSource === "tests").flatMap((field) => {
          const value = view.extra[field.key];
          return Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
        }),
      );
      const testFields = visibleFields(ctx, "test");
      return {
        program: view,
        university: publicUniversity(university, ctx),
        fields: [...fields, ...(used.size ? testFields : [])].map((field) => publicField(field, ctx)),
        tests: ctx.tests
          .filter((test) => used.has(test.code))
          .map((test) => ({ code: test.code, name: test.name, extra: pickExtra(test.extra, testFields) })),
      };
    },

    async publicLogo(id: string) {
      const university = await load(store, "university", id);
      const logo = university.isPublished ? await store.getLogo(id) : null;
      if (!logo) throw notFound();
      return logo;
    },

    // Student choices
    async listChoices(studentId: string) {
      return (await store.list("choice", { studentId })).map(choiceView);
    },

    async addChoice(studentId: string, input: unknown) {
      const body = new Body(input, ["programId"]);
      const programId = body.raw("programId");
      if (!isUuid(programId)) body.errors.programId = "invalid";
      body.done();
      const { program, university } = await publishedProgram(programId as string);
      const cityField = activeFields(await store.list("field"), "program", program.level).some((f) => f.key === "city");
      const city = cityField && typeof program.extra.city === "string" ? program.extra.city : university.city;
      const choice = await store.create("choice", {
        studentId,
        programId: program.id,
        snapshot: {
          name: program.name,
          level: program.level,
          universityId: university.id,
          university: university.name,
          city,
        },
      });
      return choiceView(choice);
    },

    async removeChoice(studentId: string, id: string) {
      if (!isUuid(id) || !(await store.remove("choice", { id, studentId }))) throw notFound();
    },

    // Admin: universities
    async listUniversities() {
      const [ctx, universities, programs] = await Promise.all([
        context(store),
        store.list("university"),
        store.list("program"),
      ]);
      const counts = new Map<string, { programs: number; bachelor: number; master: number }>();
      for (const program of programs) {
        const count = counts.get(program.universityId) ?? { programs: 0, bachelor: 0, master: 0 };
        count.programs += 1;
        count[program.level === "Bachelor" ? "bachelor" : "master"] += 1;
        counts.set(program.universityId, count);
      }
      return universities.map((row) => ({
        ...adminView(row, ctx, "university"),
        counts: counts.get(row.id) ?? { programs: 0, bachelor: 0, master: 0 },
      }));
    },

    async getUniversity(id: string) {
      const university = await load(store, "university", id);
      const [ctx, programs] = await Promise.all([context(store), store.list("program", { universityId: id })]);
      return {
        university: adminView(university, ctx, "university"),
        programs: programs.map((row) => adminView(row, ctx, "program")),
      };
    },

    async createUniversity(input: unknown) {
      return store.transaction(async (tx) => {
        const ctx = await context(tx);
        const data = universityData(input, ctx, null, nextOrder(await tx.list("university")));
        const row = await unique("name", () => tx.create("university", { ...data, logo: null }));
        return adminView(row, ctx, "university");
      });
    },

    async updateUniversity(id: string, input: unknown) {
      return store.transaction(async (tx) => {
        const current = await load(tx, "university", id);
        const ctx = await context(tx);
        const data = universityData(input, ctx, current, 0);
        return adminView(await unique("name", () => tx.update("university", id, data)), ctx, "university");
      });
    },

    async deleteUniversity(id: string, confirmedPrograms: unknown) {
      return store.transaction(async (tx) => {
        await load(tx, "university", id);
        const count = (await tx.list("program", { universityId: id })).length;
        if (count > 0 && Number(confirmedPrograms) !== count) {
          throw conflict(`Confirm that ${count} programmes will be deleted.`, { confirmPrograms: String(count) });
        }
        await tx.remove("program", { universityId: id });
        await tx.remove("university", { id });
        return { deletedPrograms: count };
      });
    },

    async adminLogo(id: string) {
      await load(store, "university", id);
      const logo = await store.getLogo(id);
      if (!logo) throw notFound();
      return logo;
    },

    async setLogo(id: string, bytes: Buffer | undefined) {
      await load(store, "university", id);
      await store.setLogo(id, readLogo(bytes));
      return { logo: (await load(store, "university", id)).logo };
    },

    async removeLogo(id: string) {
      await load(store, "university", id);
      await store.setLogo(id, null);
      return { logo: null };
    },

    // Admin: programmes
    async createProgram(universityId: string, input: unknown) {
      return store.transaction(async (tx) => {
        await load(tx, "university", universityId);
        const ctx = await context(tx);
        const data = programData(input, ctx, null, nextOrder(await tx.list("program", { universityId })));
        return adminView(await tx.create("program", { ...data, universityId, sourceIndex: null }), ctx, "program");
      });
    },

    async updateProgram(id: string, input: unknown) {
      return store.transaction(async (tx) => {
        const current = await load(tx, "program", id);
        const ctx = await context(tx);
        return adminView(await tx.update("program", id, programData(input, ctx, current, 0)), ctx, "program");
      });
    },

    async duplicateProgram(id: string) {
      return store.transaction(async (tx) => {
        const { id: _id, ...source } = await load(tx, "program", id);
        const ctx = await context(tx);
        const siblings = await tx.list("program", { universityId: source.universityId });
        const copy = await tx.create("program", {
          ...source,
          name: `${source.name} (copy)`.slice(0, 300),
          isPublished: false,
          sourceIndex: null,
          sortOrder: nextOrder(siblings),
        });
        const ids = siblings.map((row) => row.id);
        ids.splice(ids.indexOf(id) + 1, 0, copy.id);
        await applyOrder(tx, "program", [...siblings, copy], ids);
        return adminView(await load(tx, "program", copy.id), ctx, "program");
      });
    },

    async deleteProgram(id: string) {
      await load(store, "program", id);
      await store.remove("program", { id });
    },

    async reorderPrograms(universityId: string, input: unknown) {
      await store.transaction(async (tx) => {
        await load(tx, "university", universityId);
        const rows = await tx.list("program", { universityId });
        await applyOrder(tx, "program", rows, readIds(input, rows.map((row) => row.id)));
      });
    },

    // Admin: tests
    async listTests() {
      const ctx = await context(store);
      return ctx.tests.map((row) => adminView(row, ctx, "test"));
    },

    async createTest(input: unknown) {
      return store.transaction(async (tx) => {
        const ctx = await context(tx);
        return adminView(await unique("code", () => tx.create("test", testData(input, ctx, null))), ctx, "test");
      });
    },

    async updateTest(id: string, input: unknown) {
      return store.transaction(async (tx) => {
        const current = await load(tx, "test", id);
        const ctx = await context(tx);
        const { name, extra } = testData(input, ctx, current);
        return adminView(await tx.update("test", id, { name, extra }), ctx, "test");
      });
    },

    async deleteTest(id: string) {
      await store.transaction(async (tx) => {
        const test = await load(tx, "test", id);
        const linked = (await tx.list("field")).filter((field) => field.optionsSource === "tests");
        for (const entity of new Set(linked.map((field) => field.entity))) {
          const keys = linked.filter((field) => field.entity === entity).map((field) => field.key);
          for (const row of await tx.list(entity)) {
            const extra = { ...row.extra };
            let changed = false;
            for (const key of keys) {
              const value = extra[key];
              if (Array.isArray(value) && value.includes(test.code)) {
                extra[key] = value.filter((code) => code !== test.code);
                changed = true;
              } else if (value === test.code) {
                delete extra[key];
                changed = true;
              }
            }
            if (changed) await tx.update(entity, row.id, { extra });
          }
        }
        await tx.remove("test", { id });
      });
    },

    // Admin: fields
    async listFields() {
      const ctx = await context(store);
      return ctx.fields.map((field) => adminField(field, ctx));
    },

    async createField(input: unknown) {
      return store.transaction(async (tx) => {
        const ctx = await context(tx);
        return adminField(await tx.create("field", readFieldInput(input, ctx.fields)), ctx);
      });
    },

    async updateField(id: string, input: unknown) {
      return store.transaction(async (tx) => {
        const current = await load(tx, "field", id);
        const ctx = await context(tx);
        return adminField(await tx.update("field", id, readFieldInput(input, ctx.fields, current)), ctx);
      });
    },

    async reorderFields(input: unknown) {
      await store.transaction(async (tx) => {
        const body = new Body(input, ["entity", "ids"]);
        const entity = body.oneOf("entity", ["university", "program", "test"] as const, "");
        body.done();
        const rows = await tx.list("field", { entity });
        await applyOrder(tx, "field", rows, readIds({ ids: body.raw("ids") }, rows.map((row) => row.id)));
      });
    },

    async deleteField(id: string, confirmed: unknown) {
      if (confirmed !== "true") throw invalid({ confirm: "required" });
      await store.transaction(async (tx) => {
        const field = await load(tx, "field", id);
        await tx.dropExtraKey(field.entity, field.key);
        await tx.remove("field", { id });
      });
    },
  };
}

export type CatalogService = ReturnType<typeof createCatalogService>;
