"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Calendar,
  Copy,
  Download,
  ExternalLink,
  FileText,
  LayoutGrid,
  List,
  Mail,
  NotebookPen,
  Pencil,
  Plus,
  Printer,
  Search,
  Send,
  Sparkles,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { safeJobUrl } from "@/lib/letters";
import { downloadLetterPdf } from "@/lib/download-letter";
import {
  deleteApplication,
  duplicateApplication,
  getUserApplications,
  updateTracker,
} from "@/lib/services";
import {
  statusLabels,
  type ApplicationStatus,
  type Draft,
  type JobApplication,
  type ReapplyInput,
} from "@/lib/types";
import { MessagesModal } from "./editor-tools";
import { Paper } from "./paper";
import { Confirm, Empty, Modal, notifyError, Spinner, useLoad } from "./ui";

const statusOrder = Object.keys(statusLabels) as ApplicationStatus[];

function toDraft(a: JobApplication): Draft {
  const {
    id: _,
    userId: _u,
    templateId: _t,
    createdAt: _c,
    updatedAt: _a,
    ...draft
  } = a;
  return draft;
}

export function Stats({ items }: { items: [LucideIcon, string, number][] }) {
  return (
    <div className={"stats " + (items.length === 4 ? "four" : "")}>
      {items.map(([Icon, label, n]) => (
        <div className="panel stat" key={label}>
          <span>
            <Icon />
          </span>
          <div>
            <small>{label}</small>
            <h2>{n.toLocaleString("id-ID")}</h2>
          </div>
        </div>
      ))}
    </div>
  );
}

export function SearchBox({
  value,
  set,
  placeholder,
}: {
  value: string;
  set: (q: string) => void;
  placeholder: string;
}) {
  return (
    <div className="search">
      <Search />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}

export function Dashboard() {
  const { data, reload, fallback, error } = useLoad(getUserApplications);
  const [query, search] = useState(""),
    [status, filter] = useState<string>(""),
    [view, setView] = useState<"grid" | "list">("grid"),
    [target, choose] = useState<JobApplication>(),
    [reapplyItem, setReapply] = useState<JobApplication>(),
    [msgItem, setMsgItem] = useState<JobApplication>(),
    [trackingId, setTrackingId] = useState<string>(""),
    [pdfId, setPdfId] = useState<string>(""),
    [busy, setBusy] = useState("");

  if (!data || error) return fallback;

  const q = query.trim().toLowerCase();
  const results = data.filter(
    (d) =>
      (!status || d.status === status) &&
      (
        d.title +
        " " +
        d.companyName +
        " " +
        d.position +
        " " +
        (d.placement ?? "") +
        " " +
        (d.notes ?? "")
      )
        .toLowerCase()
        .includes(q),
  );

  const inProgressCount = data.filter((d) =>
    ["ready", "sent", "test"].includes(d.status),
  ).length;
  const highlightCount = data.filter((d) =>
    ["interview", "accepted"].includes(d.status),
  ).length;

  async function duplicate(id: string) {
    setBusy(id);
    try {
      await duplicateApplication(id);
      reload();
      toast.success("Salinan disimpan sebagai draf.");
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy("");
    }
  }

  async function savePdf(application: JobApplication) {
    setPdfId(application.id);
    try {
      await downloadLetterPdf(toDraft(application));
      toast.success("Unduhan PDF dimulai.");
    } catch (error) {
      notifyError(error);
    } finally {
      setPdfId("");
    }
  }

  function pdfButton(application: JobApplication) {
    const loading = pdfId === application.id;
    const label = loading ? "Membuat PDF…" : "Unduh PDF";
    return (
      <button
        type="button"
        className="icon"
        title={label}
        aria-label={label}
        disabled={!!pdfId}
        onClick={() => void savePdf(application)}
      >
        {loading ? <Spinner /> : <Download size={15} />}
      </button>
    );
  }

  async function quickStatus(a: JobApplication, next: ApplicationStatus) {
    setBusy(a.id);
    try {
      await updateTracker(a.id, {
        status: next,
        jobUrl: a.jobUrl ?? "",
        appliedDate: a.appliedDate ?? "",
        notes: a.notes ?? "",
      });
      reload();
      toast.success(`Status diubah menjadi ${statusLabels[next]}.`);
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy("");
    }
  }

  return (
    <main className="shell section">
      <div className="row flex-wrap gap-3">
        <div>
          <h1>Lamaran saya</h1>
          <p className="muted">
            Kelola surat lamaran, pantau tahap seleksi, dan kirim ulang ke
            perusahaan lain dalam hitungan detik.
          </p>
        </div>
        <Link href="/templates" className="btn primary">
          <Plus />
          Buat lamaran baru
        </Link>
      </div>

      {/* 3 Clean Summary Metrics */}
      <Stats
        items={[
          [FileText, "Total Lamaran", data.length],
          [Send, "Sedang Diproses", inProgressCount],
          [Sparkles, "Interview / Diterima", highlightCount],
        ]}
      />

      {!data.length ? (
        <Empty title="Belum ada surat lamaran">
          <p className="muted max-w-md">
            Mulai dari template profesional yang sudah terstruktur, lalu
            sesuaikan dengan posisi impian Anda.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link className="btn primary" href="/templates">
              <Plus size={16} /> Pilih Template
            </Link>
            <Link className="btn" href="/profile">
              Lengkapi Profil
            </Link>
          </div>
        </Empty>
      ) : (
        <>
          {/* Horizontal Status Pill Filter Bar */}
          <div
            className="status-pills"
            role="group"
            aria-label="Filter status lamaran"
          >
            <button
              type="button"
              className="status-pill"
              aria-pressed={status === ""}
              onClick={() => filter("")}
            >
              Semua <span>{data.length}</span>
            </button>
            {statusOrder.map((st) => {
              const count = data.filter((d) => d.status === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  className="status-pill"
                  aria-pressed={status === st}
                  onClick={() => filter(status === st ? "" : st)}
                >
                  {statusLabels[st]} <span>{count}</span>
                </button>
              );
            })}
          </div>

          {/* Search & View Toggle Bar */}
          <div className="row flex-wrap gap-3 my-5">
            <SearchBox
              value={query}
              set={search}
              placeholder="Cari posisi, perusahaan, penempatan, atau catatan"
            />
            <div className="view-toggle" role="group" aria-label="Mode tampilan">
              <button
                type="button"
                aria-pressed={view === "grid"}
                onClick={() => setView("grid")}
                title="Tampilan Grid"
              >
                <LayoutGrid size={16} /> Grid
              </button>
              <button
                type="button"
                aria-pressed={view === "list"}
                onClick={() => setView("list")}
                title="Tampilan List"
              >
                <List size={16} /> List
              </button>
            </div>
          </div>

          {results.length ? (
            view === "grid" ? (
              <div className="tracker-grid">
                {results.map((a) => {
                  const jobHref = safeJobUrl(a.jobUrl);
                  return (
                    <article className="panel job-card" key={a.id}>
                      <Link
                        href={"/editor/" + a.id}
                        className="job-card-preview"
                        aria-label={"Buka " + (a.title || "surat")}
                      >
                        <div className="job-card-paper">
                          <Paper draft={toDraft(a)} />
                        </div>
                        <span
                          className={"chip job-card-badge " + a.status}
                        >
                          {statusLabels[a.status]}
                        </span>
                      </Link>

                      <div className="job-card-body">
                        <div className="min-w-0">
                          <h2 className="truncate">
                            {a.position || a.title || "Tanpa judul"}
                          </h2>
                          <p className="muted text-sm truncate mt-0.5">
                            {[a.companyName, a.placement]
                              .filter(Boolean)
                              .join(" · ") || "Tujuan perusahaan belum diisi"}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs muted">
                          <span>
                            {a.updatedAt
                              .toDate()
                              .toLocaleDateString("id-ID", {
                                dateStyle: "medium",
                              })}
                          </span>
                          {jobHref && (
                            <a
                              href={jobHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="tracker-link"
                            >
                              <ExternalLink size={12} /> Lowongan
                            </a>
                          )}
                        </div>

                        <select
                          aria-label={"Ubah status " + (a.title || "surat")}
                          className="tracker-status-select w-full"
                          style={{ width: "100%" }}
                          disabled={busy === a.id}
                          value={a.status}
                          onChange={(e) =>
                            void quickStatus(
                              a,
                              e.target.value as ApplicationStatus,
                            )
                          }
                        >
                          {statusOrder.map((k) => (
                            <option value={k} key={k}>
                              {statusLabels[k]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="job-card-footer">
                        <div className="flex gap-2">
                          <Link
                            className="btn primary grow"
                            style={{ minHeight: 36, paddingInline: 12, fontSize: "0.84rem" }}
                            href={"/editor/" + a.id}
                          >
                            <Pencil size={14} /> Edit
                          </Link>
                          <button
                            type="button"
                            className="btn"
                            style={{ minHeight: 36, paddingInline: 11, fontSize: "0.82rem" }}
                            onClick={() => setReapply(a)}
                            title="Lamar ke Perusahaan Lain"
                          >
                            <Briefcase size={14} /> Lamar Lain
                          </button>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[var(--line)]">
                          <button
                            type="button"
                            className="icon"
                            title="Pesan Pengantar (Email / WA)"
                            aria-label="Pesan Pengantar"
                            onClick={() => setMsgItem(a)}
                          >
                            <Mail size={15} />
                          </button>
                          {pdfButton(a)}
                          <Link
                            className="icon"
                            title="Cetak"
                            aria-label="Cetak"
                            href={"/editor/" + a.id + "?print=1"}
                          >
                            <Printer size={15} />
                          </Link>
                          <button
                            type="button"
                            className="icon"
                            title="Edit tracking & catatan"
                            aria-label="Edit tracking"
                            onClick={() => setTrackingId(a.id)}
                          >
                            <NotebookPen size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon"
                            title="Duplikasi"
                            aria-label="Duplikasi"
                            disabled={!!busy}
                            onClick={() => void duplicate(a.id)}
                          >
                            {busy === a.id ? <Spinner /> : <Copy size={15} />}
                          </button>
                          <button
                            type="button"
                            className="icon error"
                            title="Hapus"
                            aria-label="Hapus"
                            onClick={() => choose(a)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="panel">
                {results.map((a) => {
                  const jobHref = safeJobUrl(a.jobUrl);
                  return (
                    <article className="tracker-card" key={a.id}>
                      <div className="row flex-wrap gap-3">
                        <Link
                          href={"/editor/" + a.id}
                          className="job-list-thumb"
                          aria-label={"Buka " + (a.title || "surat")}
                        >
                          <Paper draft={toDraft(a)} />
                        </Link>
                        <div className="grow min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="truncate">
                              {a.position || a.title || "Tanpa judul"}
                            </h2>
                            <span
                              className={"chip " + a.status}
                              style={{ fontSize: "0.72rem", padding: "2px 8px" }}
                            >
                              {statusLabels[a.status]}
                            </span>
                          </div>
                          <p className="muted text-sm mt-0.5 truncate">
                            {[a.companyName, a.placement]
                              .filter(Boolean)
                              .join(" · ") || "Tujuan belum diisi"}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs muted">
                            <span>
                              Diperbarui{" "}
                              {a.updatedAt
                                .toDate()
                                .toLocaleDateString("id-ID", {
                                  dateStyle: "medium",
                                })}
                            </span>
                            {a.appliedDate && (
                              <span className="inline-flex items-center gap-1">
                                <Calendar size={12} /> Dikirim{" "}
                                {new Date(
                                  a.appliedDate + "T00:00:00",
                                ).toLocaleDateString("id-ID", {
                                  dateStyle: "medium",
                                })}
                              </span>
                            )}
                            {jobHref && (
                              <a
                                href={jobHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="tracker-link"
                              >
                                <ExternalLink size={12} /> Link lowongan
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={"Ubah status " + (a.title || "surat")}
                            className="tracker-status-select"
                            disabled={busy === a.id}
                            value={a.status}
                            onChange={(e) =>
                              void quickStatus(
                                a,
                                e.target.value as ApplicationStatus,
                              )
                            }
                          >
                            {statusOrder.map((k) => (
                              <option value={k} key={k}>
                                {statusLabels[k]}
                              </option>
                            ))}
                          </select>
                          <div className="inline-actions">
                            <Link className="btn" href={"/editor/" + a.id}>
                              <Pencil /> Edit
                            </Link>
                            <button
                              type="button"
                              className="btn"
                              onClick={() => setReapply(a)}
                            >
                              <Briefcase /> Lamar Lain
                            </button>
                            <button
                              type="button"
                              className="icon"
                              title="Pesan Pengantar"
                              onClick={() => setMsgItem(a)}
                            >
                              <Mail />
                            </button>
                            <button
                              type="button"
                              className="icon"
                              title="Edit tracking"
                              onClick={() => setTrackingId(a.id)}
                            >
                              <NotebookPen />
                            </button>
                            <button
                              type="button"
                              className="icon"
                              title="Duplikasi"
                              disabled={!!busy}
                              onClick={() => void duplicate(a.id)}
                            >
                              {busy === a.id ? <Spinner /> : <Copy />}
                            </button>
                            {pdfButton(a)}
                            <Link
                              className="icon"
                              title="Cetak"
                              href={"/editor/" + a.id + "?print=1"}
                            >
                              <Printer />
                            </Link>
                            <button
                              type="button"
                              className="icon error"
                              title="Hapus"
                              onClick={() => choose(a)}
                            >
                              <Trash2 />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : (
            <Empty title="Surat tidak ditemukan">
              <button
                className="btn"
                onClick={() => {
                  search("");
                  filter("");
                }}
              >
                Atur ulang pencarian
              </button>
            </Empty>
          )}
        </>
      )}

      {trackingId && (() => {
        const item = data.find((d) => d.id === trackingId);
        return item ? (
          <TrackerModal
            app={item}
            close={() => setTrackingId("")}
            onSaved={() => {
              setTrackingId("");
              reload();
            }}
          />
        ) : null;
      })()}

      {msgItem && (
        <MessagesModal draft={toDraft(msgItem)} close={() => setMsgItem(undefined)} />
      )}

      {reapplyItem && (
        <ReapplyModal
          source={reapplyItem}
          close={() => setReapply(undefined)}
        />
      )}

      {target && (
        <Confirm
          title="Hapus surat lamaran?"
          detail={
            "Surat “" +
            (target.title || "Tanpa judul") +
            "” akan dihapus permanen."
          }
          close={() => choose(undefined)}
          onConfirm={async () => {
            await deleteApplication(target.id);
            reload();
            toast.success("Surat dihapus.");
          }}
        />
      )}
    </main>
  );
}

function TrackerModal({
  app,
  close,
  onSaved,
}: {
  app: JobApplication;
  close: () => void;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState<ApplicationStatus>(app.status);
  const [jobUrl, setJobUrl] = useState(app.jobUrl ?? "");
  const [appliedDate, setAppliedDate] = useState(app.appliedDate ?? "");
  const [notes, setNotes] = useState(app.notes ?? "");
  const [saving, setSaving] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateTracker(app.id, {
        status,
        jobUrl: jobUrl.trim(),
        appliedDate,
        notes: notes.trim(),
      });
      toast.success("Data tracking disimpan.");
      onSaved();
    } catch (err) {
      notifyError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Edit Tracking Lamaran" close={() => !saving && close()}>
      <form onSubmit={save} className="space-y-4">
        <div className="form-grid" style={{ gap: 12 }}>
          <label>
            Status
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
            >
              {statusOrder.map((k) => (
                <option key={k} value={k}>
                  {statusLabels[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tanggal kirim
            <input
              type="date"
              max="9999-12-31"
              value={appliedDate}
              onChange={(e) => setAppliedDate(e.target.value)}
            />
          </label>
          <label className="full">
            Link lowongan
            <input
              type="url"
              maxLength={2000}
              placeholder="https://..."
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
            />
          </label>
          <label className="full">
            Catatan pribadi
            <textarea
              rows={3}
              maxLength={2000}
              placeholder="Jadwal tes/interview, kontak HRD, atau tindak lanjut..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            className="btn"
            disabled={saving}
            onClick={close}
          >
            Batal
          </button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? <Spinner /> : "Simpan Tracking"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ReapplyModal({
  source,
  close,
}: {
  source: JobApplication;
  close: () => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState<ReapplyInput>({
    companyName: "",
    position: source.position,
    placement: source.placement ?? "",
    recipientName: source.recipientName || "Kepala HRD",
    jobSource: source.jobSource ?? "",
  });
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.companyName.trim() || !form.position.trim()) {
      toast.error("Nama perusahaan dan posisi wajib diisi.");
      return;
    }
    setBusy(true);
    try {
      const newId = await duplicateApplication(source.id, {
        companyName: form.companyName.trim(),
        position: form.position.trim(),
        placement: (form.placement ?? "").trim(),
        recipientName: form.recipientName.trim() || "Kepala HRD",
        jobSource: (form.jobSource ?? "").trim(),
      });
      toast.success("Lamaran baru dibuat dari salinan ini.");
      close();
      router.push("/editor/" + newId);
    } catch (err) {
      notifyError(err);
      setBusy(false);
    }
  }

  return (
    <Modal title="Lamar ke Perusahaan Lain" close={() => !busy && close()}>
      <p className="muted text-sm mb-4">
        Duplikasi isi surat, data diri, dan lampiran dari{" "}
        <b>{source.title || "lamaran ini"}</b> ke tujuan perusahaan baru.
      </p>
      <form onSubmit={submit} className="space-y-4">
        <div className="form-grid" style={{ gap: 12 }}>
          <label className="full">
            Nama perusahaan baru
            <input
              required
              autoFocus
              maxLength={2000}
              placeholder="Mis. PT Bank Nusantara Tbk"
              value={form.companyName}
              onChange={(e) =>
                setForm({ ...form, companyName: e.target.value })
              }
            />
          </label>
          <label className="full">
            Posisi yang dilamar
            <input
              required
              maxLength={2000}
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
            />
          </label>
          <label>
            Penempatan
            <input
              maxLength={2000}
              placeholder="Mis. Jakarta Selatan"
              value={form.placement ?? ""}
              onChange={(e) => setForm({ ...form, placement: e.target.value })}
            />
          </label>
          <label>
            Penerima / HRD
            <input
              maxLength={2000}
              value={form.recipientName}
              onChange={(e) =>
                setForm({ ...form, recipientName: e.target.value })
              }
            />
          </label>
          <label className="full">
            Sumber lowongan
            <input
              maxLength={2000}
              placeholder="Mis. LinkedIn / JobStreet / situs karier"
              value={form.jobSource ?? ""}
              onChange={(e) => setForm({ ...form, jobSource: e.target.value })}
            />
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={close}
          >
            Batal
          </button>
          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? <Spinner /> : <Briefcase size={16} />}
            Buat &amp; Buka Editor
          </button>
        </div>
      </form>
    </Modal>
  );
}
