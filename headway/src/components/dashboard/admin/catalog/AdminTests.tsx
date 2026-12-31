"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useCatalogCopy } from "@/components/catalog/shared";
import { fieldsFor, fill, type AdminField, type AdminTest } from "@/lib/catalog";
import { activeOnly } from "./UniversityForm";
import {
  AdminPage, ConfirmDialog, CustomFields, Field, FormDialog, IconButton, LoadState,
  card, changedExtra, get, inputClass, primaryButton, send, useActions, useLoad, useSaver,
  type Confirmation, type Draft,
} from "./ui";

async function load() {
  const [{ tests }, { fields }] = await Promise.all([
    get<{ tests: AdminTest[] }>("/tests"),
    get<{ fields: AdminField[] }>("/fields"),
  ]);
  return { tests, fields: fieldsFor(activeOnly(fields), "test") };
}

function TestDialog({ test, fields, onClose, onSaved }: { test: AdminTest | null; fields: AdminField[]; onClose: () => void; onSaved: () => void }) {
  const { copy } = useCatalogCopy();
  const t = copy.admin;
  const saver = useSaver();
  const [code, setCode] = useState(test?.code ?? "");
  const [name, setName] = useState(test?.name ?? "");
  const [draft, setDraft] = useState<Draft>(test?.extra ?? {});

  const submit = () =>
    saver.save(async () => {
      const body = { name, extra: changedExtra(fields, draft, test?.extra ?? {}) };
      if (test) await send("PATCH", `/tests/${test.id}`, body);
      else await send("POST", "/tests", { ...body, code });
      onSaved();
    });

  return (
    <FormDialog title={test ? t.editTest : t.addTest} onClose={onClose} onSubmit={submit} saving={saver.saving} message={saver.message}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.code} error={saver.errors.code} required>
          <input className={inputClass} dir="ltr" disabled={Boolean(test)} aria-invalid={Boolean(saver.errors.code)} value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
        <Field label={t.name} error={saver.errors.name} required>
          <input className={inputClass} dir="auto" aria-invalid={Boolean(saver.errors.name)} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </div>
      <CustomFields fields={fields} draft={draft} errors={saver.errors} onChange={setDraft} />
    </FormDialog>
  );
}

export default function AdminTests() {
  const { copy } = useCatalogCopy();
  const t = copy.admin;
  const { data, error, reload } = useLoad(load);
  const actions = useActions();
  const [editing, setEditing] = useState<AdminTest | "new" | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  return (
    <AdminPage
      title={t.tabTests}
      text={t.testsText}
      action={<button type="button" className={primaryButton} disabled={!data} onClick={() => setEditing("new")}><Plus size={16} /> {t.addTest}</button>}
    >
      {!data ? (
        <LoadState error={error} onRetry={reload} />
      ) : (
        <>
          {data.tests.length ? null : <p className={`${card} text-center text-sm text-muted`}>{t.noTests}</p>}
          <ul className="grid gap-2">
            {data.tests.map((test) => {
              const summary = data.fields.map((f) => test.extra[f.key]).find((v) => typeof v === "string" && v);
              return (
                <li key={test.id} className="flex items-center gap-4 rounded-[14px] border border-line bg-surface px-4 py-3">
                  <span className="w-24 shrink-0 truncate rounded-full bg-chip px-2.5 py-1 text-center text-xs font-semibold text-ink" dir="ltr">{test.code}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink" dir="auto">{test.name}</p>
                    {summary ? <p className="truncate text-xs text-muted" dir="auto">{String(summary)}</p> : null}
                  </div>
                  <IconButton label={t.edit} onClick={() => setEditing(test)}><Pencil size={15} /></IconButton>
                  <IconButton
                    label={t.delete}
                    danger
                    onClick={() =>
                      setConfirmation({
                        title: fill(t.confirmDelete, { name: test.name }),
                        text: t.deleteTestWarning,
                        onConfirm: () => actions.run(async () => { await send("DELETE", `/tests/${test.id}`); await reload(); }, t.deleted),
                      })
                    }
                  >
                    <Trash2 size={15} />
                  </IconButton>
                </li>
              );
            })}
          </ul>
          {editing ? (
            <TestDialog
              test={editing === "new" ? null : editing}
              fields={data.fields}
              onClose={() => setEditing(null)}
              onSaved={() => {
                setEditing(null);
                actions.notify(t.saved);
                void reload();
              }}
            />
          ) : null}
        </>
      )}
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
      {actions.banner}
    </AdminPage>
  );
}
