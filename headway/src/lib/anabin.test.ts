import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  emptyFilters,
  filterInstitutions,
  isNotFound,
  matchesSearch,
  formatSyncedAt,
  officialSearchTerm,
  parentUniversityFallback,
  searchTokens,
  type AnabinBac,
  type AnabinCatalog,
  type AnabinDegree,
  type AnabinInstitution,
} from "./anabin";

const parent: AnabinInstitution = {
  id: "6729e7d34a3c434b0b3cac60",
  name: "Université Centrale Privée de Tunis",
  acronym: "",
  status: "H+/-",
  sector: "Privé",
  city: "Tunis",
  website: "",
  parentId: "",
  parentName: "",
  degreeIds: ["degree-1"],
  searchText: "universite centrale privee de tunis",
  officialUrl: "https://anabin.kmk.org/db/institutionen?land=tun",
};

const child: AnabinInstitution = {
  id: "6729e7d34a3c434b0b3cd60a",
  name: "Ecole Centrale Superieure Privee d Informatique",
  acronym: "",
  status: "H+/-",
  sector: "Privé",
  city: "Tunis",
  website: "",
  parentId: parent.id,
  parentName: parent.name,
  degreeIds: [],
  searchText: "ecole centrale superieure privee informatique",
  officialUrl: parent.officialUrl,
};

const degree: AnabinDegree = {
  id: "degree-1",
  title: "Licence",
  titleFr: "Licence",
  titleDe: "",
  level: "Licence / Bachelor",
  equivalence: "Entspricht",
  germanReference: "Bachelor 3j",
  fieldOfStudy: "Informatique",
  institutionIds: [parent.id],
  searchText: "licence informatique",
  officialUrl: "https://anabin.kmk.org/db/hochschulabschluesse?land=tun",
};

const bac: AnabinBac = {
  id: "bac-1",
  section: "Informatique",
  code: "TUN-BV08",
  accessRules: [],
  searchText: "informatique",
  officialUrl: "https://anabin.kmk.org/db/schulabschluesse-mit-hochschulzugang?land=tun",
};

const catalog: AnabinCatalog = {
  lastSyncedAt: "2026-12-25T00:00:00.000Z",
  status: "ok",
  lastError: "",
  counts: { degrees: 1, institutions: 2, bac: 1 },
  sources: {
    degrees: degree.officialUrl,
    institutions: parent.officialUrl,
    bac: "https://anabin.kmk.org/db/schulabschluesse-mit-hochschulzugang?land=tun",
    impressum: "https://anabin.kmk.org/impressum",
    home: "https://anabin.kmk.org",
  },
  degrees: [degree],
  institutions: [parent, child],
  bac: [bac],
};

describe("Anabin student finder helpers", () => {
  it("normalizes Tunisia shorthand", () => {
    assert.deepEqual(searchTokens("انفو"), ["info"]);
    assert.deepEqual(searchTokens("اسبيريت"), ["esprit"]);
    assert.deepEqual(searchTokens("إسبريت"), ["esprit"]);
    assert.equal(matchesSearch("universite de sfax", "صفاقس"), true);
  });

  it("links a faculty with no degrees to its parent university", () => {
    const fallback = parentUniversityFallback(child, catalog.institutions, catalog.degrees);
    assert.equal(fallback?.id, parent.id);
    assert.equal(parentUniversityFallback(parent, catalog.institutions, catalog.degrees), null);
  });

  it("marks an unmatched search as not found", () => {
    const results = filterInstitutions(catalog, { ...emptyFilters, query: "missing-campus" });
    assert.equal(results.length, 0);
    assert.equal(isNotFound(results, true), true);
  });

  it("uses the official Anabin title as the live search term", () => {
    assert.equal(officialSearchTerm(degree), "Licence");
    assert.equal(officialSearchTerm(parent), parent.name);
    assert.equal(officialSearchTerm(bac), "Informatique");
  });

  it("formats the last sync time as a date and time", () => {
    const formatted = formatSyncedAt("2026-12-30T21:29:54.841Z", "en");
    assert.equal(formatted.includes("2026-12-30T21:29:54.841Z"), false);
    assert.match(formatted, /2026/);
    assert.match(formatted, /\d{1,2}:\d{2}/);
  });
});
