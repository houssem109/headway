export type AnabinRecordType = "degree" | "institution" | "bac";

export type InstitutionStatus = "H+" | "H+/-" | "H-" | "";

export type InstitutionSector = "Public" | "Privé" | "Militaire" | "";

export type AnabinDegree = {
  id: string;
  title: string;
  titleFr: string;
  titleDe: string;
  level: string;
  levelRaw: string;
  equivalence: string;
  germanReference: string;
  fieldOfStudy: string;
  institutionIds: string[];
  searchText: string;
  officialUrl: string;
  hash: string;
};

export type AnabinInstitution = {
  id: string;
  name: string;
  acronym: string;
  status: InstitutionStatus;
  sector: InstitutionSector;
  typeLabel: string;
  city: string;
  website: string;
  parentId: string;
  parentName: string;
  degreeIds: string[];
  searchText: string;
  officialUrl: string;
  hash: string;
};

export type AnabinAccessRule = {
  code: string;
  access: string;
  institutionType: string;
  bindingComment: string;
};

export type AnabinBac = {
  id: string;
  section: string;
  sectionRaw: string;
  code: string;
  accessRules: AnabinAccessRule[];
  searchText: string;
  officialUrl: string;
  hash: string;
};

export type AnabinSyncStatus = "idle" | "running" | "ok" | "stale" | "error";

export type AnabinCatalog = {
  lastSyncedAt: string | null;
  status: AnabinSyncStatus;
  lastError: string;
  counts: {
    degrees: number;
    institutions: number;
    bac: number;
  };
  sources: {
    degrees: string;
    institutions: string;
    bac: string;
    impressum: string;
    home: string;
  };
  degrees: AnabinDegree[];
  institutions: AnabinInstitution[];
  bac: AnabinBac[];
};

export const ANABIN_SOURCES = {
  home: "https://anabin.kmk.org",
  degrees: "https://anabin.kmk.org/db/hochschulabschluesse?land=tun",
  institutions: "https://anabin.kmk.org/db/institutionen?land=tun",
  bac: "https://anabin.kmk.org/db/schulabschluesse-mit-hochschulzugang?land=tun",
  impressum: "https://anabin.kmk.org/impressum",
} as const;

export const TUNISIA_COUNTRY_ID = "6729e86c8dccc94e46b985c7";

export function emptyCatalog(): AnabinCatalog {
  return {
    lastSyncedAt: null,
    status: "idle",
    lastError: "",
    counts: { degrees: 0, institutions: 0, bac: 0 },
    sources: { ...ANABIN_SOURCES },
    degrees: [],
    institutions: [],
    bac: [],
  };
}

/** Public Anabin page for one institution. The site opens the record from this path. */
export function institutionPageUrl(id: string): string {
  return `https://anabin.kmk.org/db/institutionen/${id}`;
}

export function isAnabinId(value: string): boolean {
  return /^[a-f0-9]{24}$/i.test(value);
}

export function isAnabinType(value: string): value is AnabinRecordType {
  return value === "degree" || value === "institution" || value === "bac";
}
