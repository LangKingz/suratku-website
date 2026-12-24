"use client";
import { useCallback, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookText,
  Check,
  Copy,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { commonFiles, messages, whatsappMessage, type WhatsAppStyle } from "@/lib/letters";
import { deleteSnippet, getSnippets, saveSnippet } from "@/lib/services";
import type { Draft, Snippet, SnippetInput } from "@/lib/types";
import { Modal, notifyError, Spinner, useLoad } from "./ui";

const snippetCategories = [
  ["pembuka", "Pembuka"],
  ["pengalaman", "Pengalaman"],
  ["penutup", "Penutup"],
  ["lainnya", "Lainnya"],
] as const;

const categoryLabel: Record<Snippet["category"], string> = {
  pembuka: "Pembuka",
  pengalaman: "Pengalaman",
  penutup: "Penutup",
  lainnya: "Lainnya",
};

export function AttachmentChecklist({
  attachments,
  customAttachments,
  onChange,
}: {
  attachments: string[];
  customAttachments: string[];
  onChange: (nextAttachments: string[], nextCustom: string[]) => void;
}) {
  const [newItem, setNewItem] = useState("");

  // Keep any existing non-common checked attachments visible as custom options too
  const allCustom = Array.from(
    new Set([
      ...customAttachments,
      ...attachments.filter(
        (f) => f.trim() && !commonFiles.includes(f),
      ),
    ]),
  );

  function toggle(item: string, checked: boolean) {
    if (checked) {
      if (attachments.includes(item)) return;
      if (attachments.length >= 12) {
        toast.error("Maksimal 12 lampiran per lamaran.");
        return;
      }
      onChange([...attachments, item], allCustom);
    } else {
      onChange(
        attachments.filter((f) => f !== item),
        allCustom,
      );
    }
  }

  function addCustom() {
    const trimmed = newItem.trim();
    if (!trimmed) return;
    if (trimmed.length > 200) {
      toast.error("Nama berkas maksimal 200 karakter.");
      return;
    }
    const nextCustom = Array.from(new Set([...allCustom, trimmed])).slice(0, 12);
    if (attachments.includes(trimmed)) {
      setNewItem("");
      return;
    }
    if (attachments.length >= 12) {
      toast.error("Maksimal 12 lampiran yang dicentang.");
      return;
    }
    onChange([...attachments, trimmed], nextCustom);
    setNewItem("");
  }

  function removeCustom(item: string) {
    onChange(
      attachments.filter((f) => f !== item),
      allCustom.filter((f) => f !== item),
    );
  }

  function move(i: number, delta: number) {
    const copy = [...attachments];
    const target = i + delta;
    if (target < 0 || target >= copy.length) return;
    const [moved] = copy.splice(i, 1);
    copy.splice(target, 0, moved);
    onChange(copy, allCustom);
  }

  return (
    <div className="space-y-3">
      <div className="row">
        <span className="label">
          Checklist Lampiran ({attachments.length}/12)
        </span>
      </div>

      <div className="checklist-grid">
        {commonFiles.map((file) => {
          const checked = attachments.includes(file);
          return (
            <label className="checklist-item" key={file}>
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => toggle(file, e.target.checked)}
              />
              <span>{file}</span>
            </label>
          );
        })}
        {allCustom
          .filter((f) => !commonFiles.includes(f))
          .map((file) => {
            const checked = attachments.includes(file);
            return (
              <div className="checklist-item justify-between" key={file}>
                <label className="flex items-center gap-2 grow min-w-0 cursor-pointer font-normal">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => toggle(file, e.target.checked)}
                  />
                  <span className="truncate">{file}</span>
                </label>
                <button
                  type="button"
                  className="icon error"
                  style={{ width: 24, minHeight: 24 }}
                  aria-label={"Hapus berkas kustom " + file}
                  onClick={() => removeCustom(file)}
                >
                  <X size={13} />
                </button>
              </div>
            );
          })}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          maxLength={200}
          placeholder="Tambah berkas kustom (mis. Surat Keterangan Sehat)"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCustom();
            }
          }}
        />
        <button
          type="button"
          className="btn"
          style={{ minHeight: 42 }}
          onClick={addCustom}
        >
          <Plus size={16} /> Tambah
        </button>
      </div>

      {attachments.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-[var(--line)]">
          <small className="block font-semibold">
            Urutan di surat ({attachments.length} berkas):
          </small>
          {attachments.map((file, i) => (
            <div className="attachment" key={`${file}-${i}`}>
              <span className="text-sm grow truncate">
                <b>{i + 1}.</b> {file}
              </span>
              <button
                disabled={i === 0}
                className="icon"
                aria-label="Naikkan lampiran"
                type="button"
                onClick={() => move(i, -1)}
              >
                <ArrowUp size={14} />
              </button>
              <button
                disabled={i === attachments.length - 1}
                className="icon"
                aria-label="Turunkan lampiran"
                type="button"
                onClick={() => move(i, 1)}
              >
                <ArrowDown size={14} />
              </button>
              <button
                className="icon error"
                type="button"
                aria-label="Lepas centang lampiran"
                onClick={() => toggle(file, false)}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SnippetsModal({
  onInsert,
  close,
}: {
  onInsert: (content: string) => void;
  close: () => void;
}) {
  const load = useCallback(() => getSnippets(), []);
  const { data, fallback, error, reload } = useLoad(load);
  const [catFilter, setCatFilter] = useState<string>("");
  const [editing, setEditing] = useState<Snippet | "new" | null>(null);
  const [form, setForm] = useState<SnippetInput>({
    title: "",
    category: "pembuka",
    content: "",
  });
  const [busy, setBusy] = useState(false);

  function startNew() {
    setForm({ title: "", category: "pembuka", content: "" });
    setEditing("new");
  }

  function startEdit(s: Snippet) {
    setForm({ title: s.title, category: s.category, content: s.content });
    setEditing(s);
  }

  async function submitForm(e: FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      toast.error("Judul dan isi snippet wajib diisi.");
      return;
    }
    setBusy(true);
    try {
      await saveSnippet(
        {
          title: form.title.trim(),
          category: form.category,
          content: form.content.trim(),
        },
        editing && editing !== "new" ? editing.id : undefined,
      );
      toast.success(
        editing === "new" ? "Snippet ditambahkan." : "Snippet diperbarui.",
      );
      setEditing(null);
      reload();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  async function remove(s: Snippet) {
    setBusy(true);
    try {
      await deleteSnippet(s.id);
      toast.success("Snippet dihapus.");
      reload();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  const list = (data ?? []).filter(
    (s) => !catFilter || s.category === catFilter,
  );

  return (
    <Modal title="Bank Paragraf (Snippets)" close={() => !busy && close()} wide>
      {editing ? (
        <form onSubmit={submitForm} className="space-y-4">
          <div className="form-grid">
            <label>
              Judul snippet
              <input
                required
                maxLength={160}
                placeholder="Mis. Pembuka Fresh Graduate"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <label>
              Kategori
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as Snippet["category"],
                  })
                }
              >
                {snippetCategories.map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Isi paragraf
            <textarea
              required
              rows={6}
              maxLength={5000}
              placeholder="Bisa menyertakan variabel seperti {{position}}, {{companyName}}, atau {{jobSource}}."
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => setEditing(null)}
            >
              Batal
            </button>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? <Spinner /> : "Simpan Snippet"}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="row flex-wrap gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className={"chip " + (!catFilter ? "" : "draft")}
                onClick={() => setCatFilter("")}
              >
                Semua
              </button>
              {snippetCategories.map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  className={"chip " + (catFilter === k ? "" : "draft")}
                  onClick={() => setCatFilter(k)}
                >
                  {v}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn primary"
              style={{ minHeight: 36 }}
              onClick={startNew}
            >
              <Plus size={15} /> Snippet Baru
            </button>
          </div>

          {!data || error ? (
            fallback
          ) : !list.length ? (
            <div className="panel p-8 text-center space-y-2">
              <BookText size={28} className="mx-auto text-teal-700" />
              <p className="muted text-sm">
                {data.length
                  ? "Tidak ada snippet di kategori ini."
                  : "Simpan paragraf pembuka, pengalaman, atau penutup favorit Anda untuk dipakai ulang di semua lamaran."}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
              {list.map((s) => (
                <div className="snippet-card space-y-2" key={s.id}>
                  <div className="row flex-wrap gap-2">
                    <div className="min-w-0">
                      <strong className="text-sm">{s.title}</strong>{" "}
                      <span className="chip draft ml-1" style={{ fontSize: "0.7rem", padding: "2px 8px" }}>
                        {categoryLabel[s.category]}
                      </span>
                    </div>
                    <div className="inline-actions">
                      <button
                        type="button"
                        className="btn primary"
                        style={{ minHeight: 32, paddingInline: 12, fontSize: "0.8rem" }}
                        onClick={() => {
                          onInsert(s.content);
                          toast.success(`Snippet "${s.title}" disisipkan.`);
                          close();
                        }}
                      >
                        Sisipkan
                      </button>
                      <button
                        type="button"
                        className="icon"
                        disabled={busy}
                        aria-label={"Edit " + s.title}
                        onClick={() => startEdit(s)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon error"
                        disabled={busy}
                        aria-label={"Hapus " + s.title}
                        onClick={() => void remove(s)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                  <p className="muted text-xs">{s.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

const whatsAppStyles: { value: WhatsAppStyle; label: string }[] = [
  { value: "formal", label: "Formal" },
  { value: "short", label: "Singkat" },
  { value: "follow-up", label: "Follow-Up" },
];

export function MessagesModal({
  draft,
  close,
}: {
  draft: Draft;
  close: () => void;
}) {
  const [tab, setTab] = useState<"email" | "wa">("email");
  const [waStyle, setWaStyle] = useState<WhatsAppStyle>("formal");
  const [copied, setCopied] = useState<string>("");
  const generated = messages(draft);
  const whatsapp = whatsappMessage(draft, waStyle);

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      toast.success(label === "Pesan WA" ? "Pesan WA disalin" : `${label} disalin ke clipboard.`);
      setTimeout(() => setCopied((c) => (c === label ? "" : c)), 1800);
    } catch {
      toast.error("Gagal menyalin teks. Salin secara manual.");
    }
  }

  return (
    <Modal title="Generator Pesan Pengantar" close={close} wide>
      <div className="tabs" style={{ marginTop: 0 }}>
        <button
          type="button"
          aria-pressed={tab === "email"}
          onClick={() => setTab("email")}
          className="inline-flex items-center gap-2"
        >
          <Mail size={16} /> Email Formal
        </button>
        <button
          type="button"
          aria-pressed={tab === "wa"}
          onClick={() => setTab("wa")}
          className="inline-flex items-center gap-2"
        >
          <MessageCircle size={16} /> WhatsApp
        </button>
      </div>

      {tab === "email" ? (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="row">
              <strong className="text-sm">Subjek Email</strong>
              <button
                type="button"
                className="btn"
                style={{ minHeight: 34, paddingInline: 12, fontSize: "0.82rem" }}
                onClick={() => void copy("Subjek email", generated.emailSubject)}
              >
                {copied === "Subjek email" ? <Check size={14} /> : <Copy size={14} />}
                Salin Subjek
              </button>
            </div>
            <div className="msg-box font-semibold">{generated.emailSubject}</div>
          </div>

          <div className="space-y-2">
            <div className="row">
              <strong className="text-sm">Isi Email</strong>
              <button
                type="button"
                className="btn primary"
                style={{ minHeight: 34, paddingInline: 12, fontSize: "0.82rem" }}
                onClick={() => void copy("Isi email", generated.emailBody)}
              >
                {copied === "Isi email" ? <Check size={14} /> : <Copy size={14} />}
                Salin Isi Email
              </button>
            </div>
            <div className="msg-box">{generated.emailBody}</div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="tabs flex-wrap" role="group" aria-label="Gaya pesan WhatsApp">
            {whatsAppStyles.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={waStyle === value}
                onClick={() => {
                  setCopied("");
                  setWaStyle(value);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="msg-box">{whatsapp}</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn primary"
              style={{ minHeight: 34, paddingInline: 12, fontSize: "0.82rem" }}
              onClick={() => void copy("Pesan WA", whatsapp)}
            >
              {copied === "Pesan WA" ? <Check size={14} /> : <Copy size={14} />}
              Salin Pesan
            </button>
            <a
              className="btn"
              href={`https://wa.me/?text=${encodeURIComponent(whatsapp)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={14} /> Buka di WhatsApp
            </a>
          </div>
        </div>
      )}
    </Modal>
  );
}
