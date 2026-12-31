import type { Logo, TableName, Tables } from "./types.js";

export type NewRow<K extends TableName> = K extends "choice"
  ? Omit<Tables[K], "id" | "createdAt">
  : Omit<Tables[K], "id">;

export type Filter<K extends TableName> = Partial<{
  [P in keyof Tables[K]]: Tables[K][P] extends string | boolean | null ? Tables[K][P] : never;
}>;

/** Storage used by the catalog. Unique violations surface as a CONFLICT CatalogError. */
export interface CatalogStore {
  list<K extends TableName>(table: K, where?: Filter<K>): Promise<Tables[K][]>;
  get<K extends TableName>(table: K, id: string): Promise<Tables[K] | null>;
  create<K extends TableName>(table: K, row: NewRow<K>): Promise<Tables[K]>;
  createMany<K extends TableName>(table: K, rows: NewRow<K>[]): Promise<void>;
  update<K extends TableName>(table: K, id: string, patch: Partial<NewRow<K>>): Promise<Tables[K]>;
  remove<K extends TableName>(table: K, where: Filter<K>): Promise<number>;
  getLogo(universityId: string): Promise<Logo | null>;
  setLogo(universityId: string, logo: Logo | null): Promise<void>;
  /** Removes one custom value from every row of an entity. */
  dropExtraKey(table: "university" | "program" | "test", key: string): Promise<void>;
  transaction<T>(work: (store: CatalogStore) => Promise<T>): Promise<T>;
}

export function logoPath(universityId: string) {
  return `/api/catalog/logos/${universityId}?v=${Date.now()}`;
}
