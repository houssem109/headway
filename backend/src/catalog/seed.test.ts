import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import { createMemoryStore } from "./memoryStore.js";
import { DEFAULT_WORKBOOK, loadSeed, runSeed } from "./seed.js";
import { readWorkbook } from "./xlsx.js";

const expected = { universities: 40, programs: 651, bachelor: 321, master: 330, tests: 10, fields: 25, logos: 40 };

describe("university seed", async () => {
  const data = await loadSeed();

  it("imports every row with values unchanged", async () => {
    const store = createMemoryStore();
    assert.deepEqual(await runSeed(store, data), { imported: true, counts: expected });

    const rows = readWorkbook(await readFile(DEFAULT_WORKBOOK)).get("programs")!.rows;
    const programs = new Map((await store.list("program")).map((p) => [p.sourceIndex, p]));
    for (const row of rows) {
      const program = programs.get(Number(row.source_index))!;
      assert.equal(program.name, row.program_name);
      assert.equal(program.extra.fees, row.fees);
      assert.equal(program.extra.application_deadline, row.application_deadline);
      assert.equal(program.extra.required_ects ?? "", row.required_ects);
      assert.deepEqual(program.extra.tests, row.tests ? JSON.parse(row.tests) : undefined);
      assert.equal("notes" in program.extra, false);
    }

    const unis = await store.list("university");
    assert.equal(unis.find((u) => u.name === "Universität Augsburg")?.logoIsOfficial, true);
    assert.equal(unis.find((u) => u.name === "Hochschule Kempten")?.logoIsOfficial, false);
    const opening = (await store.list("field")).find((f) => f.key === "application_opening");
    assert.equal(opening?.appliesToLevel, "Bachelor");
    assert.equal(opening?.type, "text");
  });

  it("changes nothing on a second run", async () => {
    const store = createMemoryStore();
    await runSeed(store, data);
    const before = store.dump();
    assert.deepEqual(await runSeed(store, data), { imported: false, counts: expected });
    assert.equal(store.dump(), before);
  });

  it("updates matching rows with --force and creates no duplicates", async () => {
    const store = createMemoryStore();
    await runSeed(store, data);
    const [first] = await store.list("program");
    await store.update("program", first!.id, { category: "edited", extra: { custom: "mine" } });
    assert.deepEqual(await runSeed(store, data, { force: true }), { imported: true, counts: expected });
    const after = await store.get("program", first!.id);
    assert.equal(after?.category, first!.category);
    assert.deepEqual(after?.extra, { custom: "mine", ...first!.extra });
  });
});
