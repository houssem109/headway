import { Prisma, type PrismaClient } from "../generated/prisma/client.js";
import { logoPath, type CatalogStore, type Filter, type NewRow } from "./store.js";
import { conflict, notFound, type Logo, type TableName, type Tables } from "./types.js";

type Client = Prisma.TransactionClient;

type Delegate = {
  findMany(args: object): Promise<Record<string, unknown>[]>;
  findUnique(args: object): Promise<Record<string, unknown> | null>;
  create(args: object): Promise<Record<string, unknown>>;
  createMany(args: object): Promise<unknown>;
  update(args: object): Promise<Record<string, unknown>>;
  deleteMany(args: object): Promise<{ count: number }>;
};

const ORDER: Record<TableName, object[]> = {
  university: [{ sortOrder: "asc" }, { name: "asc" }],
  program: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  test: [{ createdAt: "asc" }, { code: "asc" }],
  field: [{ sortOrder: "asc" }, { key: "asc" }],
  choice: [{ createdAt: "asc" }, { id: "asc" }],
};

const SQL_TABLE = { university: "universities", program: "programs", test: "tests" } as const;

async function guard<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") throw conflict("This item already exists.");
      if (error.code === "P2025" || error.code === "P2003") throw notFound();
    }
    throw error;
  }
}

function toRow<K extends TableName>(table: K, row: Record<string, unknown>): Tables[K] {
  if (table === "choice") {
    return row as unknown as Tables[K];
  }
  const { createdAt: _created, updatedAt: _updated, ...rest } = row;
  return rest as unknown as Tables[K];
}

function wrap(client: Client, root: PrismaClient | null): CatalogStore {
  const delegate = (table: TableName): Delegate => {
    const map = {
      university: client.university,
      program: client.program,
      test: client.test,
      field: client.fieldDefinition,
      choice: client.studentChoice,
    };
    return map[table] as unknown as Delegate;
  };

  const store: CatalogStore = {
    async list<K extends TableName>(table: K, where: Filter<K> = {}) {
      const rows = await delegate(table).findMany({ where, orderBy: ORDER[table] });
      return rows.map((row) => toRow(table, row));
    },
    async get<K extends TableName>(table: K, id: string) {
      const row = await delegate(table).findUnique({ where: { id } });
      return row ? toRow(table, row) : null;
    },
    create<K extends TableName>(table: K, row: NewRow<K>) {
      return guard(async () => toRow(table, await delegate(table).create({ data: row })));
    },
    async createMany<K extends TableName>(table: K, rows: NewRow<K>[]) {
      if (rows.length) {
        await guard(() => delegate(table).createMany({ data: rows }));
      }
    },
    update<K extends TableName>(table: K, id: string, patch: Partial<NewRow<K>>) {
      return guard(async () => toRow(table, await delegate(table).update({ where: { id }, data: patch })));
    },
    async remove<K extends TableName>(table: K, where: Filter<K>) {
      const { count } = await delegate(table).deleteMany({ where });
      return count;
    },
    async getLogo(universityId) {
      const row = await client.universityLogo.findUnique({ where: { universityId } });
      return row ? { mimeType: row.mimeType, bytes: Buffer.from(row.contentBase64, "base64") } : null;
    },
    async setLogo(universityId, logo: Logo | null) {
      await guard(() =>
        runInTransaction(async (tx) => {
          if (logo) {
            const data = {
              mimeType: logo.mimeType,
              sizeBytes: logo.bytes.length,
              contentBase64: logo.bytes.toString("base64"),
            };
            await tx.universityLogo.upsert({
              where: { universityId },
              create: { universityId, ...data },
              update: data,
            });
          } else {
            await tx.universityLogo.deleteMany({ where: { universityId } });
          }
          await tx.university.update({
            where: { id: universityId },
            data: { logo: logo ? logoPath(universityId) : null },
          });
        }),
      );
    },
    async dropExtraKey(table, key) {
      const name = Prisma.raw(`public."${SQL_TABLE[table]}"`);
      await client.$executeRaw`update ${name} set extra = extra - ${key}::text where jsonb_exists(extra, ${key}::text)`;
    },
    transaction(work) {
      return runInTransaction((tx) => work(wrap(tx, null)));
    },
  };

  function runInTransaction<T>(work: (tx: Client) => Promise<T>): Promise<T> {
    if (!root) {
      return work(client);
    }
    return root.$transaction(
      async (tx) => {
        // Serializes catalog writes so bulk edits and imports cannot interleave.
        await tx.$executeRaw`select pg_advisory_xact_lock(482716306)`;
        return work(tx);
      },
      { maxWait: 20_000, timeout: 300_000 },
    );
  }

  return store;
}

export function createPrismaStore(client: PrismaClient): CatalogStore {
  return wrap(client, client);
}
