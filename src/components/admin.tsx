"use client";
import { useState } from "react";
import Link from "next/link";
import {
  FileText,
  LayoutTemplate,
  Archive,
  Users,
  Plus,
  Pencil,
  Trash2,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  getAdminStats,
  getAllUsers,
  updateUserRole,
  getAllTemplates,
  updateTemplate,
  deleteTemplate,
  seedTemplates,
  importTemplates,
} from "@/lib/services";
import {
  exportJSON,
  parseImport,
  type ImportRow,
} from "@/lib/template-json";
import { formalTemplate } from "@/lib/templates";
import { layoutLabels, type LetterTemplate, type Role } from "@/lib/types";
import { useAuth } from "./auth";
import { Stats, SearchBox } from "./dashboard";
import { Empty, Confirm, Modal, notifyError, Spinner, useLoad } from "./ui";

function downloadJson(content: string, filename: string) {
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function Admin() {
  const [tab, set] = useState(0);
  return (
    <main className="shell section">
      <h1>Panel admin</h1>
      <div className="tabs">
        {["Ringkasan", "Kelola Template", "Pengguna"].map((name, i) => (
          <button key={name} aria-pressed={i === tab} onClick={() => set(i)}>
            {name}
          </button>
        ))}
      </div>
      {tab === 0 ? <Summary /> : tab === 1 ? <Templates /> : <People />}
    </main>
  );
}

function Summary() {
  const { data, fallback } = useLoad(getAdminStats);
  return data ? (
    <Stats
      items={[
        [Users, "Pengguna", data.users],
        [LayoutTemplate, "Template aktif", data.active],
        [Archive, "Nonaktif", data.inactive],
        [FileText, "Total lamaran", data.applications],
      ]}
    />
  ) : (
    fallback
  );
}

function People() {
  const { profile } = useAuth();
  const { data, fallback, error, reload } = useLoad(getAllUsers);
  const [query, set] = useState(""),
    [busy, setBusy] = useState("");
  if (!data || error) return fallback;
  const results = data.filter((p) =>
    (p.displayName + " " + p.email)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  async function change(id: string, role: Role) {
    setBusy(id);
    try {
      await updateUserRole(id, role);
      reload();
      toast.success("Role diperbarui.");
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <div className="filters">
        <SearchBox value={query} set={set} placeholder="Cari nama atau email" />
      </div>
      {results.length ? (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pengguna</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {results.map((p) => (
                <tr key={p.uid}>
                  <td>
                    <b>{p.displayName}</b>
                    {profile?.uid === p.uid ? " (Anda)" : ""}
                    <br />
                    <small>{p.email}</small>
                  </td>
                  <td>
                    <select
                      aria-label={"Role " + p.email}
                      disabled={!!busy || p.uid === profile?.uid}
                      value={p.role}
                      onChange={(e) => change(p.uid, e.target.value as Role)}
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="Pengguna tidak ditemukan" />
      )}
    </>
  );
}

function Templates() {
  const { data, fallback, error, reload } = useLoad(getAllTemplates);
  const [deleting, setDelete] = useState<LetterTemplate>(),
    [showImport, setShowImport] = useState(false),
    [busy, setBusy] = useState(false);
  if (!data || error) return fallback;

  const missingFormal =
    data.length > 0 && !data.some((t) => t.slug === formalTemplate.slug);

  async function run(task: () => Promise<unknown>, msg: string) {
    setBusy(true);
    try {
      await task();
      reload();
      toast.success(msg);
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="row my-6 flex-wrap gap-3">
        <h2>Template surat ({data.length})</h2>
        <div className="flex flex-wrap gap-2">
          {missingFormal && (
            <button
              className="btn"
              disabled={busy}
              onClick={() =>
                run(seedTemplates, "Template Formal Indonesia ditambahkan.")
              }
            >
              <Sparkles /> Tambah formal-id
            </button>
          )}
          <button
            className="btn"
            disabled={busy || !data.length}
            onClick={() => {
              downloadJson(exportJSON(data), "suratku-templates-backup.json");
              toast.success(`${data.length} template diekspor.`);
            }}
          >
            <Download /> Ekspor Semua
          </button>
          <button
            className="btn"
            disabled={busy}
            onClick={() => setShowImport(true)}
          >
            <Upload /> Impor JSON
          </button>
          <Link href="/admin/templates/new" className="btn primary">
            <Plus />
            Buat Template
          </Link>
        </div>
      </div>

      {!data.length ? (
        <Empty title="Belum ada template">
          <p className="muted">
            Mulai dengan template bawaan (Formal Instansi, Modern Swasta,
            English Cover Letter, dan Formal Standar Indonesia).
          </p>
          <button
            className="btn"
            disabled={busy}
            onClick={() => run(seedTemplates, "Katalog template diperbarui.")}
          >
            {busy ? <Spinner /> : "Tambahkan template awal"}
          </button>
        </Empty>
      ) : (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Template</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {data.map((t) => (
                <tr key={t.id}>
                  <td>
                    <b>{t.title}</b>
                    <br />
                    <small>
                      {t.slug} · {t.category} · {t.language.toUpperCase()} ·{" "}
                      {layoutLabels[t.layoutStyle]}
                      {t.blocks?.length ? ` · ${t.blocks.length} blok` : ""}
                    </small>
                  </td>
                  <td>
                    <button
                      disabled={busy}
                      role="switch"
                      aria-checked={t.isActive}
                      className={"chip " + (!t.isActive ? "draft" : "")}
                      onClick={() =>
                        run(
                          () => updateTemplate(t.id, { isActive: !t.isActive }),
                          "Status template diperbarui.",
                        )
                      }
                    >
                      {t.isActive ? "Aktif" : "Nonaktif"}
                    </button>
                  </td>
                  <td>
                    <div className="inline-actions">
                      <Link
                        href={"/admin/templates/" + t.id}
                        className="icon"
                        title="Edit di Template Builder"
                        aria-label={"Edit " + t.title}
                      >
                        <Pencil />
                      </Link>
                      <button
                        className="icon"
                        title="Ekspor JSON"
                        aria-label={"Ekspor JSON " + t.title}
                        onClick={() => {
                          downloadJson(
                            exportJSON([t]),
                            `${t.slug}.template.json`,
                          );
                          toast.success(`"${t.title}" diekspor.`);
                        }}
                      >
                        <Download />
                      </button>
                      <button
                        className="icon error"
                        title="Hapus template"
                        aria-label={"Hapus " + t.title}
                        onClick={() => setDelete(t)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showImport && (
        <ImportModal
          existingSlugs={new Set(data.map((t) => t.slug))}
          close={() => setShowImport(false)}
          onDone={() => {
            setShowImport(false);
            reload();
          }}
        />
      )}

      {deleting && (
        <Confirm
          title="Hapus template?"
          detail={
            "Template “" +
            deleting.title +
            "” akan dihapus. Surat yang sudah dibuat tidak berubah."
          }
          close={() => setDelete(undefined)}
          onConfirm={async () => {
            await deleteTemplate(deleting.id);
            reload();
            toast.success("Template dihapus.");
          }}
        />
      )}
    </>
  );
}

function ImportModal({
  existingSlugs,
  close,
  onDone,
}: {
  existingSlugs: Set<string>;
  close: () => void;
  onDone: () => void;
}) {
  const [raw, setRaw] = useState("");
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [parseError, setParseError] = useState("");
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);

  function validate(text: string) {
    setRaw(text);
    if (!text.trim()) {
      setRows(null);
      setParseError("");
      return;
    }
    try {
      setRows(parseImport(text));
      setParseError("");
    } catch (e) {
      setRows(null);
      setParseError(
        e instanceof Error ? e.message : "Format JSON tidak valid.",
      );
    }
  }

  async function onFile(file?: File) {
    if (!file) return;
    try {
      const content = await file.text();
      validate(content);
    } catch {
      toast.error("Gagal membaca berkas JSON.");
    }
  }

  const validItems = (rows ?? []).filter((r) => r.value !== undefined);
  const invalidItems = (rows ?? []).filter((r) => r.error !== "");

  async function handleImport() {
    if (!validItems.length || busy) return;
    setBusy(true);
    try {
      const res = await importTemplates(
        validItems.map((r) => r.value!),
        overwrite,
      );
      toast.success(
        `Impor selesai: ${res.added} ditambahkan, ${res.changed} diperbarui, ${res.skipped} dilewati.`,
      );
      onDone();
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Impor Template (JSON)" close={() => !busy && close()} wide>
      <div className="space-y-4">
        <p className="muted text-sm">
          Unggah berkas <code>.json</code> hasil ekspor Suratku (
          <code>schemaVersion: 1</code>) atau tempel teks JSON langsung di bawah.
          Mendukung format blok terbaru maupun format <code>bodyContent</code>{" "}
          lama.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <label className="btn" style={{ minHeight: 38 }}>
            <Upload size={16} /> Pilih berkas .json
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {raw && (
            <button
              type="button"
              className="text-btn"
              onClick={() => validate("")}
            >
              Bersihkan
            </button>
          )}
        </div>

        <label>
          Teks JSON
          <textarea
            rows={6}
            placeholder='{"schemaVersion": 1, "exportedAt": "...", "templates": [...]}'
            value={raw}
            style={{ fontFamily: "ui-monospace, monospace", fontSize: "0.8rem" }}
            onChange={(e) => validate(e.target.value)}
          />
        </label>

        {parseError && (
          <p className="error flex items-center gap-2">
            <AlertCircle size={16} /> {parseError}
          </p>
        )}

        {rows && (
          <div className="space-y-3">
            <div className="row flex-wrap gap-2">
              <strong className="text-sm">
                Pratinjau: {validItems.length} valid, {invalidItems.length} tidak
                valid
              </strong>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2 cursor-pointer font-normal">
                  <input
                    type="radio"
                    name="conflict"
                    checked={!overwrite}
                    onChange={() => setOverwrite(false)}
                  />
                  Lewati duplikat slug
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-normal">
                  <input
                    type="radio"
                    name="conflict"
                    checked={overwrite}
                    onChange={() => setOverwrite(true)}
                  />
                  Timpa / Perbarui
                </label>
              </div>
            </div>

            <div className="import-preview">
              <table>
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Judul</th>
                    <th>Slug / Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const dup = r.value && existingSlugs.has(r.value.slug);
                    return (
                      <tr key={i}>
                        <td>
                          {r.value ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                              <CheckCircle2 size={14} /> Valid
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold error">
                              <AlertCircle size={14} /> Invalid
                            </span>
                          )}
                        </td>
                        <td>
                          <b>{r.title}</b>
                        </td>
                        <td>
                          {r.value ? (
                            <small>
                              <code>{r.value.slug}</code> ·{" "}
                              {r.value.blocks?.length
                                ? `${r.value.blocks.length} blok`
                                : "legacy bodyContent"}
                              {dup
                                ? overwrite
                                  ? " · akan menimpa"
                                  : " · akan dilewati"
                                : " · baru"}
                            </small>
                          ) : (
                            <small className="error">{r.error}</small>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={close}
          >
            Batal
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={busy || !validItems.length}
            onClick={() => void handleImport()}
          >
            {busy ? <Spinner /> : <Upload size={16} />}
            Impor {validItems.length > 0 ? `${validItems.length} Template` : ""}
          </button>
        </div>
      </div>
    </Modal>
  );
}
