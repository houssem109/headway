import { randomUUID } from "node:crypto";
import { logoPath, type CatalogStore, type Filter, type NewRow } from "./store.js";
import { conflict, notFound, type Extra, type Logo, type TableName, type Tables } from "./types.js";

type Row = Record<string, unknown> & { id: string };
type State = { tables: Record<TableName, Row[]>; logos: Map<string, Logo> };

const UNIQUE: Partial<Record<TableName, string[]>> = {
  university: ["name"],
  test: ["code"],
  field: ["entity", "key"],
  choice: ["studentId", "programId"],
};

function matches(row: Row, where: object) {
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function order(row: Row) {
  return typeof row.sortOrder === "number" ? row.sortOrder : 0;
}

/** In-memory stand-in for the database, used by tests. */
export function createMemoryStore(): CatalogStore & { dump(): string } {
  let state: State = {
    tables: { university: [], program: [], test: [], field: [], choice: [] },
    logos: new Map(),
  };

  function checkUnique(table: TableName, row: Row) {
    const keys = UNIQUE[table];
    if (!keys || keys.some((key) => row[key] === null)) return;
    if (state.tables[table].some((other) => other.id !== row.id && keys.every((key) => other[key] === row[key]))) {
      throw conflict("This item already exists.");
    }
  }

  function insert(table: TableName, input: object): Row {
    const row: Row = { ...structuredClone(input), id: randomUUID() };
    if (table === "choice") row.createdAt = new Date();
    checkUnique(table, row);
    state.tables[table].push(row);
    return row;
  }

  function remove(table: TableName, where: object) {
    const gone = new Set(state.tables[table].filter((row) => matches(row, where)).map((row) => row.id));
    state.tables[table] = state.tables[table].filter((row) => !gone.has(row.id));
    for (const id of gone) {
      if (table === "university") {
        state.logos.delete(id);
        remove("program", { universityId: id });
      }
      if (table === "program") {
        for (const choice of state.tables.choice) {
          if (choice.programId === id) choice.programId = null;
        }
      }
    }
    return gone.size;
  }

  const out = <K extends TableName>(row: Row) => structuredClone(row) as unknown as Tables[K];

  const store: CatalogStore & { dump(): string } = {
    async list<K extends TableName>(table: K, where: Filter<K> = {}) {
      return state.tables[table]
        .filter((row) => matches(row, where))
        .sort((a, b) => order(a) - order(b))
        .map((row) => out<K>(row));
    },
    async get<K extends TableName>(table: K, id: string) {
      const row = state.tables[table].find((item) => item.id === id);
      return row ? out<K>(row) : null;
    },
    async create<K extends TableName>(table: K, row: NewRow<K>) {
      return out<K>(insert(table, row));
    },
    async createMany<K extends TableName>(table: K, rows: NewRow<K>[]) {
      for (const row of rows) insert(table, row);
    },
    async update<K extends TableName>(table: K, id: string, patch: Partial<NewRow<K>>) {
      const index = state.tables[table].findIndex((item) => item.id === id);
      const current = state.tables[table][index];
      if (!current) throw notFound();
      const next: Row = { ...current, ...structuredClone(patch) };
      checkUnique(table, next);
      state.tables[table][index] = next;
      return out<K>(next);
    },
    async remove<K extends TableName>(table: K, where: Filter<K>) {
      return remove(table, where);
    },
    async getLogo(id) {
      return state.logos.get(id) ?? null;
    },
    async setLogo(id, logo) {
      await store.update("university", id, { logo: logo ? logoPath(id) : null });
      if (logo) state.logos.set(id, logo);
      else state.logos.delete(id);
    },
    async dropExtraKey(table, key) {
      for (const row of state.tables[table]) delete (row.extra as Extra)[key];
    },
    async transaction(work) {
      const backup: State = { tables: structuredClone(state.tables), logos: new Map(state.logos) };
      try {
        return await work(store);
      } catch (error) {
        state = backup;
        throw error;
      }
    },
    dump() {
      return JSON.stringify({ tables: state.tables, logos: [...state.logos.keys()] });
    },
  };
  return store;
}
