"use client";

import { Check, ChevronDown, Lightbulb, ListChecks, Search, SlidersHorizontal, X } from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import "@/components/catalog/catalog.css";
import "./universities.css";
import { Modal, UniversityLogo, useCatalogCopy } from "@/components/catalog/shared";
import { api, ApiError } from "@/lib/api";
import {
  LEVELS, buildEntries, emptyCatalogFilters, fieldLabel, fieldsFor, fill, filterEntries, groupBySection,
  groupByUniversity, hasValue, logoSrc, paginate, programCity, safeUrl, sectionLabel, textOf, uniqueSorted,
  type CatalogEntry, type CatalogField, type CatalogFilters, type CatalogTest, type Choice, type Extra,
  type FieldValue, type ProgramDetail, type PublicCatalog,
} from "@/lib/catalog";

const ROWS_PER_PAGE = 2;
// Must match the grid breakpoints in universities.css.
const DESKTOP = "(min-width: 1200px)";
const TABLET = "(min-width: 640px)";

function subscribeColumns(onChange: () => void) {
  const queries = [DESKTOP, TABLET].map((q) => window.matchMedia(q));
  queries.forEach((q) => q.addEventListener("change", onChange));
  return () => queries.forEach((q) => q.removeEventListener("change", onChange));
}

function readColumns() {
  if (window.matchMedia(DESKTOP).matches) return 3;
  return window.matchMedia(TABLET).matches ? 2 : 1;
}

function PageHeader() {
  const { copy } = useCatalogCopy();
  return (
    <header className="uc-header">
      <h1>{copy.title}</h1>
      <p className="uc-tip"><Lightbulb size={16} aria-hidden="true" />{copy.tip}</p>
    </header>
  );
}

function commonLanguages(entries: CatalogEntry[]) {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const language = textOf(entry.program.extra, "teaching_language");
    if (language) counts.set(language, (counts.get(language) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([language]) => language).join(", ");
}

const place = (...parts: string[]) => parts.filter(Boolean).join(" · ");

function FieldDetails({ fields, extra, tests = [], testFields = [] }: {
  fields: CatalogField[];
  extra: Extra;
  tests?: CatalogTest[];
  testFields?: CatalogField[];
}) {
  const { locale, copy } = useCatalogCopy();

  const format = (field: CatalogField, value: FieldValue) => {
    if (typeof value === "boolean") return value ? copy.yes : copy.no;
    if (Array.isArray(value)) return value.join(", ");
    if (field.type === "date" && typeof value === "string") {
      return new Date(`${value}T00:00:00Z`).toLocaleDateString(locale, { dateStyle: "long", timeZone: "UTC" });
    }
    return String(value);
  };

  return groupBySection(fields.filter((field) => hasValue(extra[field.key]))).map((group) => {
    const links = group.fields.filter((field) => field.type === "url" && safeUrl(extra[field.key]));
    const linked = group.fields.filter((field) => field.optionsSource === "tests");
    const rows = group.fields.filter((field) => field.type !== "url" && field.optionsSource !== "tests");
    return (
      <Fragment key={group.section}>
        {group.section ? <h4 className="uc-section">{sectionLabel(group.fields[0]!, locale)}</h4> : null}
        {rows.length ? (
          <dl>
            {rows.map((field) => (
              <Fragment key={field.key}>
                <dt>{fieldLabel(field, locale)}</dt>
                <dd dir="auto">{format(field, extra[field.key]!)}</dd>
              </Fragment>
            ))}
          </dl>
        ) : null}
        {linked.map((field) => {
          const value = extra[field.key];
          const codes = Array.isArray(value) ? value : [String(value)];
          return (
            <div key={field.key} className="uc-tests" aria-label={fieldLabel(field, locale)}>
              {codes.map((code) => {
                const test = tests.find((item) => item.code === code);
                if (!test) return null;
                return (
                  <details key={code}>
                    <summary dir="auto">{test.name}</summary>
                    <FieldDetails fields={testFields} extra={test.extra} />
                  </details>
                );
              })}
            </div>
          );
        })}
        {links.length ? (
          <div className="uc-links">
            {links.map((field) => (
              <a key={field.key} href={safeUrl(extra[field.key])} target="_blank" rel="noopener noreferrer">
                {fieldLabel(field, locale)} ↗
              </a>
            ))}
          </div>
        ) : null}
      </Fragment>
    );
  });
}

function SelectButton({ selected, busy, onClick }: { selected: boolean; busy: boolean; onClick: () => void }) {
  const { copy } = useCatalogCopy();
  return (
    <button type="button" className="uc-btn primary" aria-pressed={selected} disabled={busy} onClick={onClick}>
      {selected ? <Check size={16} aria-hidden="true" /> : null}
      {selected ? copy.selected : copy.select}
    </button>
  );
}

/** Always open on desktop; collapses behind a button on smaller screens. */
function Panel({ id, title, icon, badge, action, children }: {
  id: string;
  title: string;
  icon: ReactNode;
  badge?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className={`uc-panel ${open ? "is-open" : ""}`} aria-label={title}>
      <button type="button" className="uc-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        {icon}
        <span>{title}</span>
        {badge}
        <ChevronDown size={18} className="uc-chevron" aria-hidden="true" />
      </button>
      <div className="uc-panel-head">
        <h2>{icon}{title}</h2>
        {action ?? badge}
      </div>
      <div id={id} className="uc-panel-body">
        {children}
        {action ? <div className="uc-mobile-only">{action}</div> : null}
      </div>
    </section>
  );
}

function DetailDialog({ entry, onClose, action, error }: {
  entry: CatalogEntry;
  onClose: () => void;
  action: ReactNode;
  error: string;
}) {
  const { copy, errorText } = useCatalogCopy();
  const [detail, setDetail] = useState<ProgramDetail | null>(null);
  const [loadError, setLoadError] = useState("");
  const id = entry.program.id;

  useEffect(() => {
    let active = true;
    api<ProgramDetail>(`/api/catalog/programs/${id}`)
      .then((result) => active && setDetail(result))
      .catch((caught) => active && setLoadError(errorText(caught)));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const program = detail?.program ?? entry.program;
  const university = detail?.university ?? entry.university;

  return (
    <Modal label={program.name} onClose={onClose} className="uc-dialog">
      <div className="uc-dialog-inner">
        <div className="uc-dialog-body">
          <div className="uc-dialog-head">
            <UniversityLogo name={university.name} src={logoSrc(university.logo)} />
            <div>
              <h2 dir="auto">{program.name}</h2>
              <p dir="auto">{place(university.name, programCity(program, university), university.state)}</p>
            </div>
            <button type="button" className="uc-close" aria-label={copy.close} onClick={onClose}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="uc-tags">
            <span>{program.level}</span>
            {program.category ? <span>{program.category}</span> : null}
          </div>
          {loadError ? <p className="uc-error" role="alert" style={{ marginTop: 20 }}>{loadError}</p> : null}
          {!detail && !loadError ? <p className="uc-sub" style={{ marginTop: 20 }}>{copy.loading}</p> : null}
          {detail ? (
            <FieldDetails
              fields={fieldsFor(detail.fields, "program", program.level)}
              extra={program.extra}
              tests={detail.tests}
              testFields={fieldsFor(detail.fields, "test")}
            />
          ) : null}
        </div>
        <div className="uc-dialog-actions">
          {error ? <p className="uc-error" role="alert">{error}</p> : null}
          {action}
        </div>
      </div>
    </Modal>
  );
}

export default function StudentUniversities() {
  const { copy, errorText } = useCatalogCopy();
  const [catalog, setCatalog] = useState<PublicCatalog | null>(null);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState<CatalogFilters>(emptyCatalogFilters);
  const columns = useSyncExternalStore(subscribeColumns, readColumns, () => 3);
  const pageSize = columns * ROWS_PER_PAGE;
  // Stored as an item offset so the same cards stay in view when the grid resizes.
  const [offset, setOffset] = useState(0);
  const setPage = (next: number) => setOffset(next * pageSize);
  const [activeUniversity, setActiveUniversity] = useState("");
  const [detail, setDetail] = useState<CatalogEntry | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const resultLine = useRef<HTMLDivElement>(null);

  const loadChoices = useCallback(async () => {
    setChoices((await api<{ choices: Choice[] }>("/student/choices")).choices);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([api<PublicCatalog>("/api/catalog"), api<{ choices: Choice[] }>("/student/choices")])
      .then(([data, saved]) => {
        if (!active) return;
        setCatalog(data);
        setChoices(saved.choices);
      })
      .catch((caught) => active && setLoadError(errorText(caught)));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const entries = useMemo(() => (catalog ? buildEntries(catalog) : []), [catalog]);
  const options = useMemo(
    () => ({
      regions: uniqueSorted(entries.map((e) => e.university.state)),
      categories: uniqueSorted(entries.map((e) => e.program.category)),
      levels: uniqueSorted(entries.map((e) => e.level)),
      universities: groupByUniversity(entries).size,
      ids: new Set(entries.map((e) => e.program.id)),
    }),
    [entries],
  );
  const results = useMemo(() => filterEntries(entries, filters), [entries, filters]);
  const grouped = useMemo(() => groupByUniversity(results), [results]);

  const byProgram = new Map(choices.filter((c) => c.programId).map((c) => [c.programId!, c]));
  const perUniversity = new Map<string, number>();
  for (const entry of entries) {
    if (byProgram.has(entry.program.id)) {
      perUniversity.set(entry.university.id, (perUniversity.get(entry.university.id) ?? 0) + 1);
    }
  }
  const choiceGroups = new Map<string, Choice[]>();
  for (const choice of choices) {
    const key = choice.snapshot.universityId || choice.snapshot.university;
    choiceGroups.set(key, [...(choiceGroups.get(key) ?? []), choice]);
  }

  function update(next: Partial<CatalogFilters>) {
    setFilters((current) => ({ ...current, ...next }));
    setActiveUniversity("");
    setPage(0);
  }

  function openUniversity(id: string) {
    setActiveUniversity(id);
    setPage(0);
  }

  function goTo(next: number) {
    setPage(next);
    resultLine.current?.scrollIntoView({ block: "start" });
  }

  async function change(key: string, work: () => Promise<void>) {
    if (busy.has(key)) return;
    setBusy((current) => new Set(current).add(key));
    setError("");
    try {
      await work();
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 409 || caught.status === 404)) {
        await loadChoices().catch(() => undefined);
        if (caught.status === 404) setError(errorText(caught));
      } else {
        setError(errorText(caught));
      }
    } finally {
      setBusy((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  }

  const remove = (choice: Choice) =>
    change(choice.programId ?? choice.id, async () => {
      await api(`/student/choices/${choice.id}`, { method: "DELETE" });
      setChoices((current) => current.filter((item) => item.id !== choice.id));
    });

  function toggle(programId: string) {
    const existing = byProgram.get(programId);
    if (existing) return remove(existing);
    return change(programId, async () => {
      const { choice } = await api<{ choice: Choice }>("/student/choices", {
        method: "POST",
        body: JSON.stringify({ programId }),
      });
      setChoices((current) => [...current, choice]);
    });
  }

  const selectButton = (programId: string) => (
    <SelectButton selected={byProgram.has(programId)} busy={busy.has(programId)} onClick={() => toggle(programId)} />
  );

  const filterSelect = (key: keyof CatalogFilters, name: string, all: string, values: string[]) => (
    <label className="uc-field">
      {name}
      <select value={filters[key]} onChange={(e) => update({ [key]: e.target.value })}>
        <option value="">{all}</option>
        {values.map((value) => (
          <option key={value} value={value}>{value}</option>
        ))}
      </select>
    </label>
  );

  if (!catalog) {
    return (
      <div className="uc">
        <PageHeader />
        {loadError ? (
          <div className="uc-error" role="alert">
            {loadError}
            <button type="button" className="uc-btn" onClick={() => { setLoadError(""); setAttempt((n) => n + 1); }}>
              {copy.retry}
            </button>
          </div>
        ) : (
          <p className="uc-empty">{copy.loading}</p>
        )}
      </div>
    );
  }

  const university = catalog.universities.find((u) => u.id === activeUniversity);
  const universityFields = fieldsFor(catalog.fields, "university");
  const list = university ? (grouped.get(university.id) ?? []) : [];
  const groups = [...grouped.values()];
  const paged = paginate<unknown>(university ? list : groups, Math.floor(offset / pageSize), pageSize);
  const hasAbout = university && (safeUrl(university.website) || universityFields.some((f) => hasValue(university.extra[f.key])));
  const activeFilters = Object.values(filters).filter((value) => value.trim()).length;

  return (
    <div className="uc">
      <PageHeader />
      <div className="uc-layout">
        <aside className="uc-side">
          <Panel
            id="uc-choices"
            title={copy.yourChoices}
            icon={<ListChecks size={17} aria-hidden="true" />}
            badge={
              <span className="uc-badge" aria-live="polite">
                <span aria-hidden="true">{choices.length}</span>
                <span className="sr-only">{fill(copy.choicesSaved, { n: choices.length })}</span>
              </span>
            }
          >
            {choices.length ? (
              <div className="uc-choices">
                {[...choiceGroups].map(([key, items]) => (
                  <div key={key}>
                    <strong dir="auto">{items[0]!.snapshot.university}</strong>
                    <ul>
                      {items.map((choice) => (
                        <li key={choice.id}>
                          <div>
                            <span dir="auto">{choice.snapshot.name}</span>
                            <small>
                              {choice.programId && options.ids.has(choice.programId) ? choice.snapshot.level : copy.unavailable}
                            </small>
                          </div>
                          <button
                            type="button"
                            aria-label={`${copy.remove}: ${choice.snapshot.name}`}
                            title={copy.remove}
                            disabled={busy.has(choice.programId ?? choice.id)}
                            onClick={() => remove(choice)}
                          >
                            <X size={15} aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <p className="uc-sub">{copy.noChoices}</p>
            )}
          </Panel>

          <Panel
            id="uc-filters"
            title={copy.filtersToggle}
            icon={<SlidersHorizontal size={17} aria-hidden="true" />}
            badge={activeFilters ? <span className="uc-badge">{activeFilters}</span> : null}
            action={
              <button type="button" className="uc-text" onClick={() => update(emptyCatalogFilters)}>{copy.reset}</button>
            }
          >
            <div className="uc-filters">
              <label className="uc-field">
                {copy.filterSearch}
                <span className="uc-search">
                  <Search size={16} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder={copy.search}
                    value={filters.query}
                    onChange={(e) => update({ query: e.target.value })}
                  />
                </span>
              </label>
              {filterSelect("cycle", copy.filterCycle, "Bachelor + Master", LEVELS)}
              {filterSelect("region", copy.filterRegion, copy.allRegions, options.regions)}
              {filterSelect("category", copy.filterCategory, copy.allCategories, options.categories)}
              {options.levels.length ? filterSelect("level", copy.filterLevel, copy.allLevels, options.levels) : null}
            </div>
            <div className="uc-stats">
              {[
                [entries.length, copy.programmes],
                [options.universities, copy.universities],
                [options.regions.length, copy.regions],
              ].map(([count, label]) => (
                <div key={label}><b>{count}</b><span>{label}</span></div>
              ))}
            </div>
          </Panel>
        </aside>
 
        <section className="uc-main" aria-label={copy.catalogue}>
          <div className="uc-toolbar" ref={resultLine}>
            <div className="uc-toolbar-title">
              {university ? (
                <button type="button" className="uc-back" onClick={() => openUniversity("")}>{copy.back}</button>
              ) : null}
              {university ? <h2 dir="auto">{university.name}</h2> : null}
            </div>
            <span className="uc-count" aria-live="polite">
              {university
                ? `${list.length} ${copy.programmes}`
                : `${grouped.size} ${copy.universities} · ${results.length} ${copy.programmes}`}
            </span>
          </div>

          {error && !detail ? <p className="uc-error" role="alert">{error}</p> : null}

          {university && hasAbout ? (
            <details className="uc-about">
              <summary>{copy.aboutUniversity}</summary>
              <FieldDetails fields={universityFields} extra={university.extra} />
              {safeUrl(university.website) ? (
                <div className="uc-links">
                  <a href={safeUrl(university.website)} target="_blank" rel="noopener noreferrer">{copy.website} ↗</a>
                </div>
              ) : null}
            </details>
          ) : null}

          <div className="uc-grid">
            {university
              ? (paged.items as CatalogEntry[]).map((entry) => {
                  const { program } = entry;
                  const language = place(textOf(program.extra, "teaching_language"), entry.level);
                  const meta = place(entry.city, program.category);
                  return (
                    <article key={program.id} className={`uc-item ${byProgram.has(program.id) ? "is-selected" : ""}`}>
                      <h2 dir="auto" title={program.name}>{program.name}</h2>
                      <p className="uc-meta" dir="auto" title={meta}>{meta || "\u00a0"}</p>
                      <p className="uc-facts">
                        <b>{program.level}</b>
                        {language ? <span title={language}>{language}</span> : null}
                      </p>
                      <div className="uc-actions">
                        <button type="button" className="uc-btn" onClick={() => { setError(""); setDetail(entry); }}>
                          {copy.details}
                        </button>
                        {selectButton(program.id)}
                      </div>
                    </article>
                  );
                })
              : (paged.items as CatalogEntry[][]).map((group) => {
                  const first = group[0]!;
                  const chosen = perUniversity.get(first.university.id) ?? 0;
                  const languages = commonLanguages(group);
                  const meta = place(first.city, first.university.state);
                  return (
                    <article key={first.university.id} className={`uc-item ${chosen ? "is-selected" : ""}`}>
                      <div className="uc-card-top">
                        <UniversityLogo name={first.university.name} src={logoSrc(first.university.logo)} />
                        {chosen ? (
                          <span className="uc-chosen"><Check size={13} aria-hidden="true" />{fill(copy.choicesSaved, { n: chosen })}</span>
                        ) : null}
                      </div>
                      <h2 dir="auto" title={first.university.name}>{first.university.name}</h2>
                      <p className="uc-meta" dir="auto" title={meta}>{meta || "\u00a0"}</p>
                      <p className="uc-facts">
                        <b>{group.length} {copy.programmes}</b>
                      </p>
                      <p className="uc-lang" dir="auto" title={languages}>{languages || "\u00a0"}</p>
                      <div className="uc-actions">
                        <button type="button" className="uc-btn soft" onClick={() => openUniversity(first.university.id)}>
                          {copy.viewProgrammes}
                        </button>
                      </div>
                    </article>
                  );
                })}
            {paged.items.length ? null : <p className="uc-empty">{copy.empty}</p>}
          </div>

          {paged.pages > 1 ? (
            <div className="uc-pages">
              <button type="button" className="uc-btn" disabled={paged.page === 0} onClick={() => goTo(paged.page - 1)}>
                {copy.previous}
              </button>
              <span>{copy.page} {paged.page + 1} / {paged.pages}</span>
              <button type="button" className="uc-btn" disabled={paged.page === paged.pages - 1} onClick={() => goTo(paged.page + 1)}>
                {copy.next}
              </button>
            </div>
          ) : null}
        </section>
     </div>

      {detail ? (
        <DetailDialog
          key={detail.program.id}
          entry={detail}
          error={error}
          onClose={() => { setDetail(null); setError(""); }}
          action={selectButton(detail.program.id)}
        />
      ) : null}
    </div>
  );
}
