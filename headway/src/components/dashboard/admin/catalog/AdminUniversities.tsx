"use client";

import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UniversityLogo, useCatalogCopy } from "@/components/catalog/shared";
import { adminLogoSrc, fill, normalize, paginate, uniqueSorted, type AdminField, type UniversityRow } from "@/lib/catalog";
import { UniversityFields, useUniversityForm } from "./UniversityForm";
import {
  AdminPage, ConfirmDialog, FormDialog, IconButton, LoadState, Pager, StatusBadge,
  button, card, get, inputClass, primaryButton, send, useActions, useLoad, useSaver, type Confirmation,
} from "./ui";

async function load() {
  const [{ universities }, { fields }] = await Promise.all([
    get<{ universities: UniversityRow[] }>("/universities"),
    get<{ fields: AdminField[] }>("/fields"),
  ]);
  return { universities, fields };
}

export function deleteUniversityPath(id: string, programs: number) {
  return `/universities/${id}?confirmPrograms=${programs}`;
}

function CreateDialog({ fields, onClose }: { fields: AdminField[]; onClose: () => void }) {
  const { copy } = useCatalogCopy();
  const router = useRouter();
  const state = useUniversityForm(fields, null);
  const saver = useSaver();
  return (
    <FormDialog
      title={copy.admin.addUniversity}
      onClose={onClose}
      saving={saver.saving}
      message={saver.message}
      onSubmit={() =>
        saver.save(async () => {
          const created = await state.submit();
          router.push(`/admin/universities/${created.id}${created.logoError ? `?logoError=${created.logoError}` : "?created=1"}`);
        })
      }
    >
      <UniversityFields state={state} errors={saver.errors} />
    </FormDialog>
  );
}

export default function AdminUniversities() {
  const { copy } = useCatalogCopy();
  const t = copy.admin;
  const { data, setData, error, reload } = useLoad(load);
  const actions = useActions();
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const all = data?.universities ?? [];
  const q = normalize(query.trim());
  const shown = all.filter((u) => (!state || u.state === state) && (!q || normalize(`${u.name} ${u.city}`).includes(q)));
  const paged = paginate(shown, page, 15);
  const total = (key: "programs" | "bachelor" | "master") => all.reduce((sum, u) => sum + u.counts[key], 0);

  function togglePublish(u: UniversityRow) {
    void actions.run(async () => {
      const saved = await send<UniversityRow>("PATCH", `/universities/${u.id}`, { isPublished: !u.isPublished });
      setData((d) => d && { ...d, universities: d.universities.map((x) => (x.id === u.id ? { ...x, isPublished: saved.isPublished } : x)) });
    }, t.saved);
  }

  function confirmDelete(u: UniversityRow) {
    setConfirmation({
      title: fill(t.confirmDelete, { name: u.name }),
      text: u.counts.programs ? fill(t.deleteUniversityWarning, { n: u.counts.programs }) : t.irreversible,
      onConfirm: async () => {
        await actions.run(() => send("DELETE", deleteUniversityPath(u.id, u.counts.programs)), t.deleted);
        await reload();
      },
    });
  }

  return (
    <AdminPage
      title={t.tabUniversities}
      text={t.universitiesText}
      action={
        <button type="button" className={primaryButton} disabled={!data} onClick={() => setCreating(true)}>
          <Plus size={16} /> {t.addUniversity}
        </button>
      }
    >
      {!data ? (
        <LoadState error={error} onRetry={reload} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [copy.universities, all.length],
              [copy.programmes, total("programs")],
              ["Bachelor", total("bachelor")],
              ["Master", total("master")],
            ].map(([label, value]) => (
              <div key={label} className="rounded-[16px] bg-surface-muted px-4 py-3">
                <p className="text-2xl font-bold text-ink">{value}</p>
                <p className="text-xs text-muted">{label}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_260px]">
            <input type="search" className={inputClass} aria-label={t.searchUniversity} placeholder={t.searchUniversity} value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
            <select className={inputClass} aria-label={t.state} value={state} onChange={(e) => { setState(e.target.value); setPage(0); }}>
              <option value="">{t.allStates}</option>
              {uniqueSorted(all.map((u) => u.state)).map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>

          <ul className="mt-5 grid gap-3">
            {paged.items.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-4 rounded-[16px] border border-line bg-surface p-4">
                <UniversityLogo name={u.name} src={adminLogoSrc(u)} />
                <div className="min-w-[200px] flex-1">
                  <Link href={`/admin/universities/${u.id}`} className="font-semibold text-ink hover:underline" dir="auto">{u.name}</Link>
                  <p className="mt-0.5 text-xs text-muted">
                    {[u.city, u.state].filter(Boolean).join(" · ")}
                    {u.logo && !u.logoIsOfficial ? ` · ${t.logo}: ${t.badge}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-ink">
                    {u.counts.programs} {copy.programmes} · {u.counts.bachelor} Bachelor · {u.counts.master} Master
                  </p>
                </div>
                <StatusBadge published={u.isPublished} />
                <div className="flex items-center gap-2">
                  <IconButton label={u.isPublished ? t.unpublish : t.publish} disabled={actions.busy} onClick={() => togglePublish(u)}>
                    {u.isPublished ? <EyeOff size={15} /> : <Eye size={15} />}
                  </IconButton>
                  <IconButton label={t.delete} danger onClick={() => confirmDelete(u)}><Trash2 size={15} /></IconButton>
                  <Link href={`/admin/universities/${u.id}`} className={button}>{t.open}</Link>
                </div>
              </li>
            ))}
          </ul>
          {shown.length ? null : <p className={`${card} mt-5 text-center text-sm text-muted`}>{t.noUniversities}</p>}
          <Pager page={paged.page} pages={paged.pages} onPage={setPage} />
          {creating ? <CreateDialog fields={data.fields} onClose={() => setCreating(false)} /> : null}
        </>
      )}
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
      {actions.banner}
    </AdminPage>
  );
}
