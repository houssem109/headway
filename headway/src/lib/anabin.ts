export type AnabinTab = "degrees" | "institutions" | "bac";

export type AnabinDegree = {
  id: string;
  title: string;
  titleFr: string;
  titleDe: string;
  level: string;
  equivalence: string;
  germanReference: string;
  fieldOfStudy: string;
  institutionIds: string[];
  searchText: string;
  officialUrl: string;
};

export type AnabinInstitution = {
  id: string;
  name: string;
  acronym: string;
  status: "H+" | "H+/-" | "H-" | "";
  sector: "Public" | "Privé" | "Militaire" | "";
  city: string;
  website: string;
  parentId: string;
  parentName: string;
  degreeIds: string[];
  searchText: string;
  officialUrl: string;
};

export type AnabinBac = {
  id: string;
  section: string;
  code: string;
  accessRules: Array<{
    code: string;
    access: string;
    institutionType: string;
    bindingComment: string;
  }>;
  searchText: string;
  officialUrl: string;
};

export type AnabinCatalog = {
  lastSyncedAt: string | null;
  status: string;
  lastError: string;
  counts: { degrees: number; institutions: number; bac: number };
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

export type AnabinFilters = {
  goal: "" | "B" | "M" | "D";
  level: string;
  schoolId: string;
  schoolQuery: string;
  query: string;
  specialty: string;
  sector: string;
  city: string;
  bac: string;
};

const RAW_ALIASES: Record<string, string> = {
  انفو: "info",
  اعلامية: "info",
  الإعلامية: "info",
  الاعلامية: "info",
  master: "maste",
  maths: "math",
  المنستير: "monastir",
  تونس: "tunis",
  صفاقس: "sfax",
  اسبيريت: "esprit",
  إسبريت: "esprit",
  اسبريت: "esprit",
};

export const emptyFilters: AnabinFilters = {
  goal: "",
  level: "",
  schoolId: "",
  schoolQuery: "",
  query: "",
  specialty: "",
  sector: "",
  city: "",
  bac: "",
};

export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0654\u0655]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, " ")
    .trim();
}

const ALIASES = Object.fromEntries(
  Object.entries(RAW_ALIASES).map(([key, value]) => [normalizeSearch(key), value]),
);

export function searchTokens(value: string): string[] {
  return normalizeSearch(value)
    .split(" ")
    .filter(Boolean)
    .map((word) => ALIASES[word] || word);
}

export function matchesSearch(haystack: string, query: string): boolean {
  const tokens = searchTokens(query);
  if (!tokens.length) return true;
  const normalized = normalizeSearch(haystack);
  return tokens.every((token) => normalized.includes(token));
}

export function linkedDegreeIds(institution: AnabinInstitution, degrees: AnabinDegree[]): string[] {
  const fromInstitution = new Set(institution.degreeIds);
  for (const degree of degrees) {
    if (degree.institutionIds.includes(institution.id)) {
      fromInstitution.add(degree.id);
    }
  }
  return [...fromInstitution];
}

export function parentUniversityFallback(
  institution: AnabinInstitution,
  institutions: AnabinInstitution[],
  degrees: AnabinDegree[],
): AnabinInstitution | null {
  if (linkedDegreeIds(institution, degrees).length > 0) {
    return null;
  }

  if (!institution.parentId) {
    return null;
  }

  return institutions.find((item) => item.id === institution.parentId) || null;
}

export function isNotFound(results: unknown[], filtersActive: boolean): boolean {
  return filtersActive && results.length === 0;
}

export function filtersAreActive(filters: AnabinFilters, tab: AnabinTab): boolean {
  if (tab === "bac") {
    return Boolean(filters.bac || filters.goal || filters.query);
  }

  return Boolean(
    filters.goal ||
      filters.level ||
      filters.schoolId ||
      filters.schoolQuery ||
      filters.query ||
      filters.specialty ||
      filters.sector ||
      filters.city,
  );
}

function goalMatchesDegree(degree: AnabinDegree, goal: AnabinFilters["goal"]) {
  if (goal === "M") {
    return /licence|bachelor|ma[iî]trise/i.test(`${degree.level} ${degree.titleFr}`);
  }
  if (goal === "D") {
    return /mast[eè]re|master/i.test(`${degree.level} ${degree.titleFr}`);
  }
  return true;
}

export function filterDegrees(
  catalog: AnabinCatalog,
  filters: AnabinFilters,
): AnabinDegree[] {
  const institutions = catalog.institutions.filter((institution) => {
    if (filters.schoolId && institution.id !== filters.schoolId) return false;
    if (!filters.schoolId && filters.schoolQuery && !matchesSearch(institution.searchText, filters.schoolQuery)) {
      return false;
    }
    if (filters.sector && institution.sector !== filters.sector) return false;
    if (filters.city && institution.city !== filters.city) return false;
    return true;
  });
  const institutionIds = new Set(institutions.map((item) => item.id));
  const schoolFilter = Boolean(filters.schoolId || filters.schoolQuery || filters.sector || filters.city);

  return catalog.degrees.filter((degree) => {
    if (filters.level && degree.level !== filters.level) return false;
    if (!goalMatchesDegree(degree, filters.goal)) return false;
    if (filters.specialty && degree.fieldOfStudy !== filters.specialty) return false;
    if (filters.query && !matchesSearch(degree.searchText, filters.query)) return false;
    if (schoolFilter && !degree.institutionIds.some((id) => institutionIds.has(id))) return false;
    return true;
  });
}

export function filterInstitutions(
  catalog: AnabinCatalog,
  filters: AnabinFilters,
): AnabinInstitution[] {
  return catalog.institutions.filter((institution) => {
    if (filters.schoolId && institution.id !== filters.schoolId) return false;
    if (!filters.schoolId && filters.schoolQuery && !matchesSearch(institution.searchText, filters.schoolQuery)) {
      return false;
    }
    if (filters.sector && institution.sector !== filters.sector) return false;
    if (filters.city && institution.city !== filters.city) return false;
    if (filters.query && !matchesSearch(institution.searchText, filters.query)) return false;
    return true;
  });
}

export function filterBac(catalog: AnabinCatalog, filters: AnabinFilters): AnabinBac[] {
  return catalog.bac.filter((item) => {
    if (filters.bac && item.section !== filters.bac && item.id !== filters.bac) return false;
    if (filters.query && !matchesSearch(item.searchText, filters.query)) return false;
    return true;
  });
}

export function findFiche(catalog: AnabinCatalog, fiche: string) {
  return (
    catalog.degrees.find((item) => item.id === fiche) ||
    catalog.institutions.find((item) => item.id === fiche) ||
    catalog.bac.find((item) => item.id === fiche || item.code === fiche) ||
    null
  );
}

export function formatSyncedAt(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-TN" : locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function officialSearchTerm(record: AnabinDegree | AnabinInstitution | AnabinBac): string {
  if ("title" in record) {
    return record.title.trim();
  }
  if ("name" in record) {
    return record.name.trim();
  }
  return record.section.replace(/^Section:\s*/i, "").trim();
}
