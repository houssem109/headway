"use client";

import { Copy, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useCatalogCopy } from "@/components/catalog/shared";
import { LEVELS, fieldsFor, fill, normalize, paginate, type AdminField, type AdminProgram, type AdminUniversity, type Level } from "@/lib/catalog";
import { deleteUniversityPath } from "./AdminUniversities";
import { LogoEditor, UniversityFields, activeOnly, useUniversityForm } from "./UniversityForm";
import {
  AdminPage, Check, ConfirmDialog, CustomFields, Field, FormDialog, FormMessage, IconButton, LoadState,
  MoveButtons, Pager, StatusBadge, button, card, changedExtra, get, inputClass, primaryButton, send, swap,
  useActions, useLoad, useSaver, type Confirmation, type Draft,
} from "./ui";

type Detail = { university: AdminUniversity; programs: AdminProgram[]; fields: AdminField[] };

function ProgramDialog({ universityId, program, fields, categories, onClose, onSaved }: {
  universityId: string;
  program: AdminProgram | null;
  fields: AdminField[];
  categories: string[];
  onClose: () => void;
  onSaved: (program: AdminProgram) => void;
}) {
  const { copy } = useCatalogCopy();
  const t = copy.admin;
  const saver = useSaver();
  const [form, setForm] = useState({
    name: program?.name ?? "",
    level: (program?.level ?? "") as Level | "",
    category: program?.category ?? "",
    isPublished: program?.isPublished ?? true,
  });
  const [draft, setDraft] = useState<Draft>(program?.extra ?? {});
  const custom = fieldsFor(activeOnly(fields), "program", form.level);

  const submit = () =>
    saver.save(async () => {
      const body = { ...form, extra: changedExtra(custom, draft, program?.extra ?? {}) };
      onSaved(
        program
          ? await send<AdminProgram>("PATCH", `/programs/${program.id}`, body)
          : await send<AdminProgram>("POST", `/universities/${universityId}/programs`, body),
      );
    });

  return (
    <FormDialog title={program ? t.editProgram : t.addProgram} onClose={onClose} onSubmit={submit} saving={saver.saving} message={saver.message}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.name} error={saver.errors.name} required wide>
          <input className={inputClass} dir="auto" aria-invalid={Boolean(saver.errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label={t.level} error={saver.errors.level} required>
          <select className={inputClass} aria-invalid={Boolean(saver.errors.level)} value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as Level })}>
            <option value="">{t.choose}</option>
            {LEVELS.map((level) => <option key={level}>{level}</option>)}
          </select>
        </Field>
        <Field label={t.category} error={saver.errors.category}>
          <input className={inputClass} list="catalog-categories" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <datalist id="catalog-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Check label={t.visible} checked={form.isPublished} onChange={(v) => setForm({ ...form, isPublished: v })} />
      </div>
      <CustomFields fields={custom} draft={draft} errors={saver.errors} onChange={setDraft} />
    </FormDialog>
  );
}

function UniversityEditor({ university, fields, logoError, onChange, onSaved }: {
  university: AdminUniversity;
  fields: AdminField[];
  logoError: string;
  onChange: (u: AdminUniversity) => void;
  onSaved: () => void;
}) {
  const { copy } = useCatalogCopy();
  const state = useUniversityForm(fields, university);
  const saver = useSaver();
  return (
    <form
      noValidate
      className={card}
      onSubmit={(e) => {
        e.preventDefault();
        void saver.save(async () => {
          onChange(await state.submit());
          onSaved();
        });
      }}
    >
      <h2 className="mb-4 text-lg font-bold text-ink">{copy.admin.editUniversity}</h2>
      <UniversityFields
        state={state}
        errors={saver.errors}
        logo={<LogoEditor university={university} initialError={logoError} onChange={(logo) => onChange({ ...university, logo })} onSaved={onSaved} />}
      />
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <div className="me-auto"><FormMessage message={saver.message} /></div>
        <button type="submit" className={primaryButton} disabled={saver.saving}>{saver.saving ? copy.admin.saving : copy.admin.save}</button>
      </div>
    </form>
  );
}

export default function AdminUniversityDetail({ id, created, logoError }: { id: string; created: boolean; logoError: string }) {
  const { copy } = useCatalogCopy();
  const t = copy.admin;
  const router = useRouter();
  const loader = useCallback(async (): Promise<Detail> => {
    const [detail, { fields }] = await Promise.all([
      get<Omit<Detail, "fields">>(`/universities/${id}`),
      get<{ fields: AdminField[] }>("/fields"),
    ]);
    return { ...detail, fields };
  }, [id]);
  const { data, setData, error, reload } = useLoad(loader);
  const actions = useActions();
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<AdminProgram | "new" | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [showEditor, setShowEditor] = useState(created || Boolean(logoError));

  useEffect(() => {
    if (created) {
      actions.notify(t.saved);
      router.replace(`/admin/universities/${id}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!data) {
    return (
      <AdminPage title={t.tabUniversities} text="">
        <LoadState error={error} onRetry={reload} />
      </AdminPage>
    );
  }

  const { university, programs, fields } = data;
  const q = normalize(query.trim());
  const shown = programs.filter((p) => (!level || p.level === level) && (!q || normalize(`${p.name} ${p.category}`).includes(q)));
  const paged = paginate(shown, page, 15);
  const categories = [...new Set(programs.map((p) => p.category).filter(Boolean))].sort();

  const setPrograms = (fn: (list: AdminProgram[]) => AdminProgram[]) => setData((d) => d && { ...d, programs: fn(d.programs) });
  const replace = (p: AdminProgram) => setPrograms((list) => list.map((x) => (x.id === p.id ? p : x)));

  function move(p: AdminProgram, step: number) {
    const ids = swap(programs.map((x) => x.id), p.id, shown[shown.indexOf(p) + step]?.id);
    void actions.run(async () => {
      await send("PUT", `/universities/${id}/programs/order`, { ids });
      const byId = new Map(programs.map((x) => [x.id, x]));
      setPrograms(() => ids.map((key) => byId.get(key)!));
    }, t.reordered);
  }

  return (
    <AdminPage
      title={university.name}
      text={[university.city, university.state].filter(Boolean).join(" · ")}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge published={university.isPublished} />
          <button type="button" className={button} aria-expanded={showEditor} onClick={() => setShowEditor((v) => !v)}>
            <Pencil size={15} /> {t.editUniversity}
          </button>
          <IconButton
            label={t.delete}
            danger
            onClick={() =>
              setConfirmation({
                title: fill(t.confirmDelete, { name: university.name }),
                text: programs.length ? fill(t.deleteUniversityWarning, { n: programs.length }) : t.irreversible,
                onConfirm: async () => {
                  if (await actions.run(() => send("DELETE", deleteUniversityPath(id, programs.length)), t.deleted)) {
                    router.push("/admin/universities");
                  } else {
                    await reload();
                  }
                },
              })
            }
          >
            <Trash2 size={15} />
          </IconButton>
        </div>
      }
    >
      <Link href="/admin/universities" className="mb-4 inline-block text-sm font-semibold text-muted hover:text-ink">{copy.back}</Link>

      {showEditor ? (
        <div className="mb-8">
          <UniversityEditor
            university={university}
            fields={fields}
            logoError={logoError}
            onChange={(u) => setData((d) => d && { ...d, university: u })}
            onSaved={() => actions.notify(t.saved)}
          />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">{copy.programmes} ({programs.length})</h2>
        <button type="button" className={primaryButton} onClick={() => setEditing("new")}><Plus size={16} /> {t.addProgram}</button>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_220px]">
        <input type="search" className={inputClass} aria-label={t.searchProgram} placeholder={t.searchProgram} value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
        <select className={inputClass} aria-label={t.level} value={level} onChange={(e) => { setLevel(e.target.value); setPage(0); }}>
          <option value="">Bachelor + Master</option>
          {LEVELS.map((l) => <option key={l}>{l}</option>)}
        </select>
      </div>

      <ul className="mt-4 grid gap-2">
        {paged.items.map((p) => {
          const index = shown.indexOf(p);
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-[14px] border border-line bg-surface px-4 py-3">
              <div className="min-w-[200px] flex-1">
                <button type="button" className="text-start font-semibold text-ink hover:underline" dir="auto" onClick={() => setEditing(p)}>{p.name}</button>
                <p className="text-xs text-muted">{[p.level, p.category].filter(Boolean).join(" · ")}</p>
              </div>
              <StatusBadge published={p.isPublished} />
              <div className="flex flex-wrap gap-1.5">
                <MoveButtons first={index === 0} last={index === shown.length - 1} disabled={actions.busy} onMove={(s) => move(p, s)} />
                <IconButton label={t.edit} onClick={() => setEditing(p)}><Pencil size={15} /></IconButton>
                <IconButton
                  label={t.duplicate}
                  disabled={actions.busy}
                  onClick={() => actions.run(async () => { await send("POST", `/programs/${p.id}/duplicate`); await reload(); }, t.duplicated)}
                >
                  <Copy size={15} />
                </IconButton>
                <IconButton
                  label={p.isPublished ? t.unpublish : t.publish}
                  disabled={actions.busy}
                  onClick={() => actions.run(async () => replace(await send<AdminProgram>("PATCH", `/programs/${p.id}`, { isPublished: !p.isPublished })), t.saved)}
                >
                  {p.isPublished ? <EyeOff size={15} /> : <Eye size={15} />}
                </IconButton>
                <IconButton
                  label={t.delete}
                  danger
                  onClick={() =>
                    setConfirmation({
                      title: fill(t.confirmDelete, { name: p.name }),
                      text: t.irreversible,
                      onConfirm: () =>
                        actions.run(async () => {
                          await send("DELETE", `/programs/${p.id}`);
                          setPrograms((list) => list.filter((x) => x.id !== p.id));
                        }, t.deleted),
                    })
                  }
                >
                  <Trash2 size={15} />
                </IconButton>
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length ? null : <p className={`${card} mt-4 text-center text-sm text-muted`}>{copy.empty}</p>}
      <Pager page={paged.page} pages={paged.pages} onPage={setPage} />

      {editing ? (
        <ProgramDialog
          universityId={id}
          program={editing === "new" ? null : editing}
          fields={fields}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            if (editing === "new") {
              setPrograms((list) => [...list, saved]);
              setQuery("");
              setLevel("");
              setPage(Math.floor(programs.length / 15));
            } else {
              replace(saved);
            }
            setEditing(null);
            actions.notify(t.saved);
          }}
        />
      ) : null}
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
      {actions.banner}
    </AdminPage>
  );
}
