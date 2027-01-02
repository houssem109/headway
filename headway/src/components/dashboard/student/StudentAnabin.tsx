"use client";

import { Check, Copy, ExternalLink, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { api, ApiError } from "@/lib/api";
import {
  emptyFilters,
  filterBac,
  filterDegrees,
  filterInstitutions,
  filtersAreActive,
  findFiche,
  formatSyncedAt,
  isNotFound,
  linkedDegreeIds,
  matchesSearch,
  officialSearchTerm,
  parentUniversityFallback,
  type AnabinBac,
  type AnabinCatalog,
  type AnabinDegree,
  type AnabinFilters,
  type AnabinInstitution,
  type AnabinTab,
} from "@/lib/anabin";

function statusClass(status: AnabinInstitution["status"]) {
  if (status === "H+") return "bg-[#de8b77] text-[#1b3c45]";
  if (status === "H+/-") return "bg-[#fff4db] text-[#77561d]";
  if (status === "H-") return "bg-[#f8d7d3] text-[#8a2d24]";
  return "bg-chip text-muted";
}

function equivalenceClass(value: string) {
  return value === "Entspricht" ? "bg-chip text-primary" : "bg-[#fff4db] text-[#77561d]";
}

export default function StudentAnabin() {
  const { locale, dictionary } = useLanguage();
  const copy = dictionary.anabin;
  const searchParams = useSearchParams();
  const fiche = searchParams.get("fiche") || "";
  const backButton = (
    <Link
      href="/student/parcours/anabin-file"
      className="mb-4 inline-flex min-h-10 items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary"
    >
      {copy.backToFile}
    </Link>
  );
  const [catalog, setCatalog] = useState<AnabinCatalog | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<AnabinTab>("degrees");
  const [filters, setFilters] = useState<AnabinFilters>(emptyFilters);
  const [visible, setVisible] = useState(12);
  const [highlight, setHighlight] = useState("");
  const [copiedSearch, setCopiedSearch] = useState("");
  const [schoolOpen, setSchoolOpen] = useState(false);
  const [schoolIndex, setSchoolIndex] = useState(-1);
  const schoolRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<AnabinCatalog>("/api/anabin/catalog")
      .then((result) => {
        setCatalog(result);
        if (fiche) {
          const found = findFiche(result, fiche);
          if (found && "title" in found) {
            setTab("degrees");
            setFilters({ ...emptyFilters, query: found.titleFr || found.title });
            setHighlight(found.id);
          } else if (found && "name" in found) {
            setTab("institutions");
            setFilters({ ...emptyFilters, schoolId: found.id, schoolQuery: found.acronym || found.name });
            setHighlight(found.id);
          } else if (found && "section" in found) {
            setTab("bac");
            setFilters({ ...emptyFilters, bac: found.section });
            setHighlight(found.id);
          }
        }
      })
      .catch((caught) => {
        const code = caught instanceof ApiError ? caught.code : "REQUEST_FAILED";
        setError(copy.errors[code as keyof typeof copy.errors] || copy.errors.REQUEST_FAILED);
      });
  }, [copy.errors, fiche]);

  const institutionsById = useMemo(() => {
    return new Map((catalog?.institutions || []).map((item) => [item.id, item]));
  }, [catalog]);

  const schoolMatches = useMemo(() => {
    if (!catalog) return [];
    return catalog.institutions
      .filter((item) => matchesSearch(item.searchText, filters.schoolQuery))
      .slice(0, 8);
  }, [catalog, filters.schoolQuery]);

  const results = useMemo(() => {
    if (!catalog) return [];
    if (tab === "degrees") return filterDegrees(catalog, filters);
    if (tab === "institutions") return filterInstitutions(catalog, filters);
    return filterBac(catalog, filters);
  }, [catalog, filters, tab]);

  const levels = useMemo(() => {
    return [...new Set((catalog?.degrees || []).map((item) => item.level).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, locale),
    );
  }, [catalog, locale]);

  const specialties = useMemo(() => {
    const degrees = catalog ? filterDegrees(catalog, { ...filters, specialty: "" }) : [];
    return [...new Set(degrees.map((item) => item.fieldOfStudy).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, locale),
    );
  }, [catalog, filters, locale]);

  const cities = useMemo(() => {
    return [...new Set((catalog?.institutions || []).map((item) => item.city).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, locale),
    );
  }, [catalog, locale]);

  function updateFilters(patch: Partial<AnabinFilters>) {
    setFilters((current) => ({ ...current, ...patch }));
    setVisible(12);
  }

  function resetFilters() {
    setFilters(emptyFilters);
    setVisible(12);
    setHighlight("");
    setCopiedSearch("");
  }

  async function copyOfficialSearch(term: string) {
    const value = term.trim();
    if (!value) {
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      setCopiedSearch(value);
      return;
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      document.body.removeChild(area);
      setCopiedSearch(copied ? value : "");
    }
  }

  function chooseGoal(goal: AnabinFilters["goal"]) {
    if (goal === "B") {
      setTab("bac");
      setFilters({ ...emptyFilters, goal });
    } else if (goal === "M") {
      setTab("degrees");
      setFilters({ ...emptyFilters, goal, level: levels.find((item) => /licence|bachelor/i.test(item)) || "" });
    } else if (goal === "D") {
      setTab("degrees");
      setFilters({ ...emptyFilters, goal });
    } else {
      setFilters({ ...emptyFilters, goal });
    }
    setVisible(12);
  }

  function pickSchool(institution: AnabinInstitution) {
    updateFilters({ schoolId: institution.id, schoolQuery: institution.acronym || institution.name });
    setSchoolOpen(false);
    setSchoolIndex(-1);
  }

  function showParentDegrees(parent: AnabinInstitution) {
    const linked = catalog ? linkedDegreeIds(parent, catalog.degrees) : [];
    if (linked.length) {
      setTab("degrees");
      setFilters({
        ...emptyFilters,
        schoolId: parent.id,
        schoolQuery: parent.acronym || parent.name,
      });
    } else {
      setTab("institutions");
      setFilters({
        ...emptyFilters,
        schoolId: parent.id,
        schoolQuery: parent.acronym || parent.name,
      });
    }
    setVisible(12);
    setHighlight(parent.id);
  }

  const syncedLabel = catalog?.lastSyncedAt
    ? formatSyncedAt(catalog.lastSyncedAt, locale)
    : copy.notSynced;

  if (error) {
    return (
      <div>
        {backButton}
        <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">{error}</p>
      </div>
    );
  }

  if (!catalog) {
    return (
      <div>
        {backButton}
        <p className="text-sm text-muted">{copy.loading}</p>
      </div>
    );
  }

  const shown = results.slice(0, visible);
  const notFound = isNotFound(results, filtersAreActive(filters, tab));
  const sourceLink =
    tab === "institutions" ? catalog.sources.institutions : tab === "bac" ? catalog.sources.bac : catalog.sources.degrees;

  return (
    <div className="mx-auto max-w-6xl">
      {backButton}
      <section className="overflow-hidden rounded-[28px] bg-[#e4ecee] px-5 py-7 md:px-8">
        <p className="text-[11px] font-bold tracking-[0.16em] text-primary uppercase">{copy.eyebrow}</p>
        <h1 className="mt-2 text-[2rem] font-bold tracking-[-0.04em] text-ink md:text-[2.6rem]">{copy.title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{copy.subtitle}</p>
        <a
          href={catalog.sources.home}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary"
        >
          {copy.openAnabin}
          <ExternalLink className="h-4 w-4" />
        </a>
      </section>

      <p className="mt-4 rounded-2xl bg-surface px-4 py-3 text-sm leading-6 text-muted">{copy.disclaimer}</p>

      <div className="mt-5 flex flex-wrap gap-5 border-b border-line">
        {(
          [
            ["degrees", copy.tabs.degrees, catalog.counts.degrees],
            ["institutions", copy.tabs.institutions, catalog.counts.institutions],
            ["bac", copy.tabs.bac, catalog.counts.bac],
          ] as const
        ).map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setVisible(12);
            }}
            className={`border-b-[3px] px-1 py-3 text-sm font-semibold ${
              tab === id ? "border-primary text-primary" : "border-transparent text-muted"
            }`}
          >
            {label}{" "}
            <span dir="ltr" className="rounded-full bg-chip px-2 py-0.5 text-xs">
              {count}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(240px,31%)_1fr]">
        <aside
          className={`rounded-[22px] border border-line bg-surface lg:sticky lg:top-20 lg:flex lg:max-h-[calc(100dvh-6rem)] lg:flex-col ${
            schoolOpen ? "lg:overflow-visible" : "lg:overflow-hidden"
          }`}
        >
          <div className="flex items-center justify-between gap-3 px-5 pt-5">
            <h2 className="text-lg font-bold text-ink">{copy.pathTitle}</h2>
            <button type="button" onClick={resetFilters} className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
              <RotateCcw className="h-3.5 w-3.5" />
              {copy.reset}
            </button>
          </div>

          <div
            className={`page-scroll px-5 pb-5 ${
              schoolOpen ? "overflow-visible" : "max-h-[70dvh] overflow-y-auto lg:max-h-none lg:min-h-0 lg:flex-1"
            }`}
          >
          <label className="mt-4 block text-sm font-semibold text-ink">
            {copy.goal}
            <select
              className="mt-2 min-h-11 w-full rounded-[10px] border border-line bg-page px-3 text-sm"
              value={filters.goal}
              onChange={(event) => chooseGoal(event.target.value as AnabinFilters["goal"])}
            >
              <option value="">{copy.allGoals}</option>
              <option value="B">{copy.goals.bachelor}</option>
              <option value="M">{copy.goals.master}</option>
              <option value="D">{copy.goals.doctorate}</option>
            </select>
          </label>

          {tab === "degrees" ? (
            <>
              <label className="mt-4 block text-sm font-semibold text-ink">
                {copy.level}
                <select
                  className="mt-2 min-h-11 w-full rounded-[10px] border border-line bg-page px-3 text-sm"
                  value={filters.level}
                  onChange={(event) => updateFilters({ level: event.target.value, specialty: "" })}
                >
                  <option value="">{copy.allLevels}</option>
                  {levels.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </label>
              <label className="mt-4 block text-sm font-semibold text-ink">
                {copy.specialty}
                <select
                  className="mt-2 min-h-11 w-full rounded-[10px] border border-line bg-page px-3 text-sm"
                  value={filters.specialty}
                  onChange={(event) => updateFilters({ specialty: event.target.value })}
                >
                  <option value="">{copy.allSpecialties}</option>
                  {specialties.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : null}

          <label className="mt-4 block text-sm font-semibold text-ink">
            {copy.search}
            <input
              type="search"
              value={filters.query}
              placeholder={copy.searchPlaceholder}
              onChange={(event) => updateFilters({ query: event.target.value })}
              className="mt-2 min-h-11 w-full rounded-[10px] border border-line bg-page px-3 text-sm"
            />
          </label>

          {tab !== "bac" ? (
            <>
              <div className="relative mt-4">
                <label className="block text-sm font-semibold text-ink" htmlFor="anabin-school">
                  {copy.institution}
                </label>
                <input
                  id="anabin-school"
                  ref={schoolRef}
                  role="combobox"
                  aria-expanded={schoolOpen}
                  aria-controls="anabin-school-list"
                  aria-autocomplete="list"
                  value={filters.schoolQuery}
                  onFocus={() => setSchoolOpen(true)}
                  onChange={(event) => {
                    updateFilters({ schoolQuery: event.target.value, schoolId: "" });
                    setSchoolOpen(true);
                    setSchoolIndex(-1);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      setSchoolOpen(false);
                      return;
                    }
                    if (!["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return;
                    event.preventDefault();
                    if (!schoolOpen) setSchoolOpen(true);
                    if (event.key === "Enter") {
                      const selected = schoolMatches[Math.max(schoolIndex, 0)];
                      if (selected) pickSchool(selected);
                      return;
                    }
                    setSchoolIndex((current) => {
                      if (!schoolMatches.length) return -1;
                      if (event.key === "ArrowDown") return (current + 1) % schoolMatches.length;
                      return (current <= 0 ? schoolMatches.length : current) - 1;
                    });
                  }}
                  className="mt-2 min-h-11 w-full rounded-[10px] border border-line bg-page px-3 text-sm"
                />
                {schoolOpen ? (
                  <div id="anabin-school-list" role="listbox" className="absolute z-20 mt-1 max-h-52 w-full overflow-auto rounded-xl border border-line bg-surface">
                    {schoolMatches.length ? (
                      schoolMatches.map((item, index) => (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={index === schoolIndex}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => pickSchool(item)}
                          className={`block w-full px-3 py-2 text-start text-sm ${index === schoolIndex ? "bg-chip" : ""}`}
                        >
                          {item.acronym ? `${item.acronym} · ` : ""}
                          {item.name}
                          <small className="block text-muted">{item.city}</small>
                        </button>
                      ))
                    ) : (
                      <p className="px-3 py-2 text-sm text-muted">{copy.noSchool}</p>
                    )}
                  </div>
                ) : null}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                <label className="block text-sm font-semibold text-ink">
                  {copy.sector}
                  <select
                    className="mt-2 min-h-11 w-full rounded-[10px] border border-line bg-page px-3 text-sm"
                    value={filters.sector}
                    onChange={(event) => updateFilters({ sector: event.target.value })}
                  >
                    <option value="">{copy.allSectors}</option>
                    <option value="Public">{copy.sectors.public}</option>
                    <option value="Privé">{copy.sectors.private}</option>
                    <option value="Militaire">{copy.sectors.military}</option>
                  </select>
                </label>
                <label className="block text-sm font-semibold text-ink">
                  {copy.city}
                  <select
                    className="mt-2 min-h-11 w-full rounded-[10px] border border-line bg-page px-3 text-sm"
                    value={filters.city}
                    onChange={(event) => updateFilters({ city: event.target.value })}
                  >
                    <option value="">{copy.allCities}</option>
                    {cities.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          ) : (
            <label className="mt-4 block text-sm font-semibold text-ink">
              {copy.bacSection}
              <select
                className="mt-2 min-h-11 w-full rounded-[10px] border border-line bg-page px-3 text-sm"
                value={filters.bac}
                onChange={(event) => updateFilters({ bac: event.target.value })}
              >
                <option value="">{copy.allBac}</option>
                {catalog.bac.map((item) => (
                  <option key={item.id} value={item.section}>
                    {item.section}
                  </option>
                ))}
              </select>
            </label>
          )}
          </div>
        </aside>

        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-xl font-bold text-ink">
              <span dir="ltr">{results.length}</span> {copy.results}
            </h2>
            <p className="text-sm text-muted">
              {copy.lastSynced}: <span dir="ltr">{syncedLabel}</span>
            </p>
          </div>
          {tab === "institutions" || tab === "bac" ? (
            <p className="mt-3 rounded-2xl bg-[#f6eeeb] px-4 py-3 text-sm leading-6 text-muted">
              {tab === "institutions" ? copy.institutionHelp : copy.bacHelp}
            </p>
          ) : null}

          {notFound ? (
            <article className="mt-4 rounded-[22px] border border-line bg-surface p-5">
              <h3 className="text-lg font-bold text-ink">{copy.notFoundTitle}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{copy.notFoundText}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={sourceLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => copyOfficialSearch(filters.query)}
                  className="inline-flex min-h-11 items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary"
                >
                  {copy.checkLive}
                </a>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-11 items-center rounded-[10px] border border-line px-4 text-sm font-semibold text-primary"
                >
                  {copy.reset}
                </button>
              </div>
            </article>
          ) : (
            <div className="mt-4 grid gap-3">
              {shown.map((item) => {
                if (tab === "degrees") {
                  const degree = item as AnabinDegree;
                  return (
                    <article
                      key={degree.id}
                      className={`rounded-[22px] border bg-surface p-5 ${highlight === degree.id ? "border-primary" : "border-line"}`}
                    >
                      <div className="flex flex-wrap gap-2">
                        <span className="rounded-full bg-chip px-2.5 py-1 text-xs font-semibold text-muted">{degree.level}</span>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${equivalenceClass(degree.equivalence)}`}>
                          {degree.equivalence === "Entspricht"
                            ? copy.equivalence.corresponds
                            : degree.equivalence === "Bedingt vergleichbar"
                              ? copy.equivalence.conditional
                              : degree.equivalence || copy.equivalence.unknown}
                        </span>
                      </div>
                      <h3 className="mt-3 text-lg font-bold text-ink">{degree.titleFr || degree.title}</h3>
                      {degree.germanReference ? (
                        <p className="mt-1 text-sm text-muted">
                          {copy.germanReference}: <strong>{degree.germanReference}</strong>
                        </p>
                      ) : null}
                      <OfficialPrintActions
                        copy={copy}
                        copied={copiedSearch === officialSearchTerm(degree)}
                        officialUrl={degree.officialUrl}
                        officialSearch={officialSearchTerm(degree)}
                        onCopy={copyOfficialSearch}
                        id={degree.id}
                      />
                      {degree.institutionIds.length ? (
                        <details className="mt-3 text-sm text-muted">
                          <summary className="cursor-pointer font-semibold text-primary">
                            <span dir="ltr">{degree.institutionIds.length}</span> {copy.linkedInstitutions}
                          </summary>
                          <ul className="mt-2 list-disc ps-5">
                            {degree.institutionIds.map((id) => (
                              <li key={id}>{institutionsById.get(id)?.name || id}</li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <p className="mt-3 text-sm text-muted">{copy.noLinkedInstitution}</p>
                      )}
                    </article>
                  );
                }

                if (tab === "institutions") {
                  const institution = item as AnabinInstitution;
                  const parent = parentUniversityFallback(institution, catalog.institutions, catalog.degrees);
                  const linked = linkedDegreeIds(institution, catalog.degrees);
                  return (
                    <article
                      key={institution.id}
                      className={`rounded-[22px] border bg-surface p-5 ${highlight === institution.id ? "border-primary" : "border-line"}`}
                    >
                      <div className="flex flex-wrap gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(institution.status)}`}>
                          {institution.status || copy.statusUnknown}
                        </span>
                        <span className="rounded-full bg-chip px-2.5 py-1 text-xs font-semibold text-muted">
                          {institution.sector === "Public"
                            ? copy.sectors.public
                            : institution.sector === "Privé"
                              ? copy.sectors.private
                              : institution.sector === "Militaire"
                                ? copy.sectors.military
                                : institution.sector}
                        </span>
                      </div>
                      <h3 className="mt-3 text-lg font-bold text-ink">
                        {institution.acronym ? `${institution.acronym} · ` : ""}
                        {institution.name}
                      </h3>
                      <p className="mt-1 text-sm text-muted">
                        {[institution.city, institution.parentName].filter(Boolean).join(" · ")}
                      </p>
                      <OfficialPrintActions
                        copy={copy}
                        copied={copiedSearch === officialSearchTerm(institution)}
                        officialUrl={institution.officialUrl}
                        officialSearch={officialSearchTerm(institution)}
                        onCopy={copyOfficialSearch}
                        id={institution.id}
                      />
                      {linked.length ? (
                        <button
                          type="button"
                          onClick={() => {
                            setTab("degrees");
                            updateFilters({ schoolId: institution.id, schoolQuery: institution.acronym || institution.name });
                          }}
                          className="mt-3 text-sm font-semibold text-primary"
                        >
                          {copy.viewDegrees} (<span dir="ltr">{linked.length}</span>)
                        </button>
                      ) : parent ? (
                        <div className="mt-3 rounded-2xl bg-chip px-4 py-3 text-sm text-ink">
                          <p>{copy.parentFallback}</p>
                          <button
                            type="button"
                            onClick={() => showParentDegrees(parent)}
                            className="mt-2 font-semibold text-primary"
                          >
                            {linkedDegreeIds(parent, catalog.degrees).length
                              ? `${copy.viewParentDegrees}: ${parent.name}`
                              : `${copy.viewParentUniversity}: ${parent.name}`}
                          </button>
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-muted">{copy.noLinkedDegrees}</p>
                      )}
                    </article>
                  );
                }

                const bac = item as AnabinBac;
                return (
                  <article
                    key={bac.id}
                    className={`rounded-[22px] border bg-surface p-5 ${highlight === bac.id ? "border-primary" : "border-line"}`}
                  >
                    <span className="rounded-full bg-chip px-2.5 py-1 text-xs font-semibold text-primary">{copy.accessCheck}</span>
                    <h3 className="mt-3 text-lg font-bold text-ink">
                      {copy.bacPrefix} {bac.section}
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      {bac.accessRules[0]?.access || copy.bacHelp}
                      {bac.accessRules[0]?.bindingComment ? ` · ${bac.accessRules[0].bindingComment}` : ""}
                    </p>
                    <OfficialPrintActions
                      copy={copy}
                      copied={copiedSearch === officialSearchTerm(bac)}
                      officialUrl={bac.officialUrl}
                      officialSearch={officialSearchTerm(bac)}
                      onCopy={copyOfficialSearch}
                      id={bac.id}
                      displayId={bac.code || bac.id}
                    />
                  </article>
                );
              })}
            </div>
          )}

          {visible < results.length ? (
            <button
              type="button"
              onClick={() => setVisible((current) => current + 24)}
              className="mx-auto mt-4 flex min-h-11 items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-on-primary"
            >
              {copy.showMore}
            </button>
          ) : null}
        </section>
      </div>

      <footer className="mt-8 text-sm leading-6 text-muted">
        {copy.footer}{" "}
        <a href={catalog.sources.home} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">
          anabin.kmk.org
        </a>
        .{" "}
        <a href={catalog.sources.impressum} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">
          {copy.impressum}
        </a>
      </footer>
    </div>
  );
}

function boldIhreSuche(hint: string) {
  const marker = "Ihre Suche";
  const index = hint.indexOf(marker);
  if (index < 0) return hint;
  return (
    <>
      {hint.slice(0, index)}
      <strong className="font-bold text-ink">{marker}</strong>
      {hint.slice(index + marker.length)}
    </>
  );
}

function OfficialPrintActions({
  copy,
  copied,
  officialUrl,
  officialSearch,
  onCopy,
  id,
  displayId,
}: {
  copy: {
    copySearch: string;
    copiedSearch: string;
    openOfficial: string;
    officialSearchHint: string;
  };
  copied: boolean;
  officialUrl: string;
  officialSearch: string;
  onCopy: (term: string) => void;
  id: string;
  displayId?: string;
}) {
  return (
    <div className="mt-4 grid gap-3">
      {officialSearch ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-chip px-3 py-2">
          <p className="min-w-0 flex-1 text-sm leading-6 text-muted">
            {boldIhreSuche(copy.officialSearchHint)}{" "}
            <strong className="text-ink" dir="ltr">
              {officialSearch}
            </strong>
          </p>
          <button
            type="button"
            onClick={() => onCopy(officialSearch)}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[10px] bg-primary px-3 text-sm font-semibold text-on-primary"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? copy.copiedSearch : copy.copySearch}
          </button>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={officialUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onCopy(officialSearch)}
          className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-line px-3 text-sm font-semibold text-primary"
        >
          {copy.openOfficial}
          <ExternalLink className="h-4 w-4" />
        </a>
        <small className="ms-auto text-muted" dir="ltr">
          {displayId || id}
        </small>
      </div>
    </div>
  );
}
