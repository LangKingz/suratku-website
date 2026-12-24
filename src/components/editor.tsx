"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookText,
  CloudCheck,
  Download,
  FilePenLine,
  FileSliders,
  Layers,
  Mail,
  Plus,
  Printer,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { usePreferences } from "./preferences";
import { getApplicationById, updateApplication } from "@/lib/services";
import type {
  Draft,
  JobApplication,
  LetterBlock,
  TemplateLayoutConfig,
} from "@/lib/types";
import { statusLabels } from "@/lib/types";
import { pdfName } from "@/lib/letters";
import { LayoutField, SenderFields, useSignature } from "./fields";
import {
  AttachmentChecklist,
  MessagesModal,
  SnippetsModal,
} from "./editor-tools";
import {
  BlockInspector,
  BlockListEditor,
  DocSettingsInspector,
  StudioShell,
  ZoomControls,
  type ZoomMode,
} from "./studio";
import { Modal, notifyError, Spinner, useLoad } from "./ui";
import { useAuth } from "./auth";
import {
  attachmentCount,
  block,
  blockText,
  defaultLayout,
  ensureDraftBlocks,
  MAX_BLOCKS,
  missingFields,
} from "@/lib/templates";

export function Editor({ id, print }: { id: string; print: boolean }) {
  const load = useCallback(() => getApplicationById(id), [id]);
  const { data, fallback } = useLoad(load);
  return data && data.id === id ? (
    <EditorStudio key={id} initial={data} print={print} />
  ) : (
    fallback
  );
}

function extract({
  id: _,
  userId: _u,
  templateId: _t,
  createdAt: _c,
  updatedAt: _a,
  ...draft
}: JobApplication): Draft {
  const { blocks, layoutConfig } = ensureDraftBlocks(draft);
  return {
    ...draft,
    blocks,
    layoutConfig,
  };
}

function useAutosave(id: string, initial: Draft, autoSave: boolean) {
  const { registerSave } = useAuth();
  const activeWrite = useRef<Promise<void> | null>(null);
  const [draft, set] = useState(initial),
    [state, status] = useState<"saved" | "waiting" | "saving" | "failed">(
      "saved",
    );
  const latest = useRef(draft),
    written = useRef(draft),
    pending = useRef<Draft | null>(null);

  const save = useCallback(async () => {
    const value = latest.current;
    if (pending.current === value)
      return activeWrite.current?.catch(() => undefined);
    if (!pending.current && written.current === value) return;
    pending.current = value;
    status("saving");
    try {
      activeWrite.current = updateApplication(id, value);
      await activeWrite.current;
      written.current = value;
      if (value === latest.current) status("saved");
    } catch (e) {
      if (value === latest.current) {
        status("failed");
        notifyError(e);
      }
    } finally {
      if (pending.current === value) pending.current = null;
    }
  }, [id]);

  useEffect(() => {
    return registerSave(async () => {
      if (autoSave || pending.current === latest.current) await save();
      return written.current === latest.current;
    });
  }, [registerSave, save, autoSave]);

  useEffect(() => {
    if (!autoSave || state !== "waiting") return;
    const timer = setTimeout(save, 1500);
    return () => clearTimeout(timer);
  }, [state, draft, save, autoSave]);

  const flushOnExit = useRef(autoSave);
  useEffect(() => {
    flushOnExit.current = autoSave;
    const unload = (e: BeforeUnloadEvent) => {
      if (latest.current !== written.current) {
        if (autoSave) void save();
        e.preventDefault();
        e.returnValue = true;
      }
    };
    const hide = () => {
      if (autoSave && document.hidden) void save();
    };
    const navigate = (event: MouseEvent) => {
      if (
        autoSave ||
        latest.current === written.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element && event.target.closest("a[href]");
      if (
        link &&
        link.getAttribute("target") !== "_blank" &&
        !window.confirm(
          "Perubahan belum disimpan. Tinggalkan editor tanpa menyimpan?",
        )
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save();
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("visibilitychange", hide);
    document.addEventListener("click", navigate, true);
    document.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("visibilitychange", hide);
      document.removeEventListener("click", navigate, true);
      document.removeEventListener("keydown", shortcut);
    };
  }, [save, autoSave]);

  useEffect(
    () => () => {
      if (flushOnExit.current) void save();
    },
    [save],
  );

  function patch(values: Partial<Draft>) {
    latest.current = { ...latest.current, ...values };
    set(latest.current);
    status("waiting");
  }
  return { draft, state, patch, save };
}

function EditorStudio({
  initial,
  print,
}: {
  initial: JobApplication;
  print: boolean;
}) {
  const { preferences } = usePreferences();
  const { autoSave } = preferences;
  const extracted = useState(() => extract(initial))[0];
  const {
    draft: d,
    patch,
    state,
    save,
  } = useAutosave(initial.id, extracted, autoSave);

  const blocks = d.blocks ?? [];
  const cfg = d.layoutConfig ?? defaultLayout;

  const [selectedId, setSelectedId] = useState<string>(blocks[0]?.id ?? "");
  const [leftTab, setLeftTab] = useState<"data" | "blocks">("data");
  const [rightTab, setRightTab] = useState<"block" | "doc">("block");
  const [mobilePane, setMobilePane] = useState<"left" | "preview" | "right">(
    print ? "preview" : "left",
  );
  const [zoom, setZoom] = useState<ZoomMode>("fit");
  const [pdf, setPdf] = useState(false);
  const [showMsgs, setShowMsgs] = useState(false);
  const [snippetTarget, setSnippetTarget] = useState<string | null>(null);
  const [request, setRequest] = useState(print);

  const areaRef = useRef<HTMLTextAreaElement>(null);
  const { url: signatureUrl, failed, loading: sigLoading } = useSignature(
    d.senderSnapshot?.signatureUrl ?? "",
  );

  const selectedBlock = blocks.find((b) => b.id === selectedId);
  const missing = missingFields(d);
  const suggestedPdfTitle = pdfName(d);

  useEffect(() => {
    if (!request || sigLoading || pdf) return;
    let cancelled = false;
    const run = async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(
          document.querySelectorAll<HTMLImageElement>(".paper-sign img, .sign img"),
        ).map((img) => img.decode().catch(() => undefined)),
      );
      if (!cancelled) {
        setRequest(false);
        const old = document.title;
        const restore = () => {
          document.title = old;
        };
        document.title = suggestedPdfTitle;
        window.addEventListener("afterprint", restore, { once: true });
        window.print();
        setTimeout(restore, 1000);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [request, sigLoading, pdf, suggestedPdfTitle, signatureUrl]);

  function patchBlock(blockId: string, changes: Partial<LetterBlock>) {
    const nextBlocks = blocks.map((b) =>
      b.id === blockId ? { ...b, ...changes } : b,
    );
    patch({ blocks: nextBlocks, bodyContent: blockText(nextBlocks) });
  }

  function patchConfig(changes: Partial<TemplateLayoutConfig>) {
    const nextCfg: TemplateLayoutConfig = { ...cfg, ...changes };
    const nextBlocks = changes.signatureAlign
      ? blocks.map((b) =>
          b.type === "signature" ? { ...b, align: changes.signatureAlign! } : b,
        )
      : blocks;
    patch({ layoutConfig: nextCfg, blocks: nextBlocks });
  }

  function selectBlock(blockId: string) {
    setSelectedId(blockId);
    setRightTab("block");
  }

  function addParagraph() {
    if (blocks.length >= MAX_BLOCKS) {
      toast.error(`Maksimal ${MAX_BLOCKS} blok per surat.`);
      return;
    }
    const newId = "paragraph-" + Math.random().toString(36).slice(2, 7);
    const added = block(
      "paragraph",
      "Paragraf Tambahan",
      "Tulis paragraf tambahan di sini.",
      newId,
      "justify",
    );
    const idx = blocks.findIndex(
      (b) =>
        b.type === "attachments" ||
        b.type === "closing" ||
        b.type === "signature",
    );
    const next = [...blocks];
    if (idx === -1) next.push(added);
    else next.splice(idx, 0, added);
    patch({ blocks: next, bodyContent: blockText(next) });
    setSelectedId(newId);
    setRightTab("block");
  }

  function duplicateBlock(blockId: string) {
    if (blocks.length >= MAX_BLOCKS) {
      toast.error(`Maksimal ${MAX_BLOCKS} blok per surat.`);
      return;
    }
    const idx = blocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return;
    const source = blocks[idx];
    const newId = "paragraph-" + Math.random().toString(36).slice(2, 7);
    const copy: LetterBlock = {
      ...source,
      id: newId,
      label: (source.label + " (Salinan)").slice(0, 160),
    };
    const next = [...blocks];
    next.splice(idx + 1, 0, copy);
    patch({ blocks: next, bodyContent: blockText(next) });
    setSelectedId(newId);
    setRightTab("block");
  }

  function removeBlock(blockId: string) {
    if (blocks.length <= 1) {
      toast.error("Minimal harus ada satu blok.");
      return;
    }
    const next = blocks.filter((b) => b.id !== blockId);
    if (!next.some((b) => b.visible)) {
      toast.error("Minimal satu blok harus ditampilkan.");
      return;
    }
    patch({ blocks: next, bodyContent: blockText(next) });
    if (selectedId === blockId) setSelectedId(next[0]?.id ?? "");
  }

  function moveBlock(fromId: string, toId: string, pos: "before" | "after") {
    if (fromId === toId) return;
    const next = [...blocks];
    const fromIdx = next.findIndex((b) => b.id === fromId);
    if (fromIdx === -1) return;
    const [item] = next.splice(fromIdx, 1);
    const adjustedTo = next.findIndex((b) => b.id === toId);
    if (adjustedTo === -1) return;
    next.splice(pos === "before" ? adjustedTo : adjustedTo + 1, 0, item);
    patch({ blocks: next, bodyContent: blockText(next) });
  }

  function nudgeBlock(idx: number, delta: number) {
    const next = [...blocks];
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= next.length) return;
    const [item] = next.splice(idx, 1);
    next.splice(targetIdx, 0, item);
    patch({ blocks: next, bodyContent: blockText(next) });
  }

  function openSnippetsFor(targetId?: string) {
    if (targetId) {
      setSnippetTarget(targetId);
      return;
    }
    if (
      selectedBlock &&
      (selectedBlock.type === "paragraph" || selectedBlock.type === "closing")
    ) {
      setSnippetTarget(selectedBlock.id);
      return;
    }
    const firstPara =
      blocks.find((b) => b.type === "paragraph" && b.visible) ??
      blocks.find((b) => b.visible);
    setSnippetTarget(firstPara?.id ?? null);
  }

  function insertSnippetContent(text: string) {
    if (!snippetTarget) return;
    const target = blocks.find((b) => b.id === snippetTarget);
    if (!target) return;
    const area = snippetTarget === selectedId ? areaRef.current : null;
    if (area) {
      const start = area.selectionStart ?? target.content.length;
      const end = area.selectionEnd ?? target.content.length;
      const next = (
        target.content.slice(0, start) +
        text +
        target.content.slice(end)
      ).slice(0, 20000);
      patchBlock(target.id, { content: next });
    } else {
      const sep = target.content.trim() ? "\n\n" : "";
      patchBlock(target.id, {
        content: (target.content + sep + text).slice(0, 20000),
      });
    }
  }

  const pageMarginCss = `${cfg.marginTopMm}mm ${cfg.marginRightMm}mm ${cfg.marginBottomMm}mm ${cfg.marginLeftMm}mm`;

  return (
    <>
      <StudioShell
        className="editor"
        extraHead={<style media="print">{`@page { margin: ${pageMarginCss}; }`}</style>}
        draft={d}
        signature={signatureUrl}
        selectedBlockId={selectedId}
        onSelectBlock={selectBlock}
        zoom={zoom}
        layoutConfig={cfg}
        mobilePane={mobilePane}
        onMobilePane={setMobilePane}
        leftMobileLabel="Isi Data"
        rightMobileLabel="Inspector"
        toolbar={
          <>
            <div className="builder-toolbar-left">
              <Link
                href="/dashboard"
                className="icon"
                title="Kembali ke Dashboard"
                aria-label="Kembali ke Dashboard"
              >
                <ArrowLeft />
              </Link>
              <input
                aria-label="Judul draf"
                className="builder-title-input"
                maxLength={160}
                value={d.title}
                placeholder="Judul draf..."
                onChange={(e) => patch({ title: e.target.value })}
              />
              <select
                aria-label="Status tracker"
                className="tracker-status-select"
                value={d.status}
                onChange={(e) =>
                  patch({ status: e.target.value as Draft["status"] })
                }
              >
                {Object.entries(statusLabels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <div className="save-state" role="status">
                {state === "saved" ? (
                  <>
                    <CloudCheck size={16} /> Tersimpan
                  </>
                ) : state === "waiting" && !autoSave ? (
                  <span className="builder-status dirty">Belum disimpan</span>
                ) : state === "failed" ? (
                  <button className="text-btn error text-xs" onClick={save}>
                    Gagal. Coba lagi
                  </button>
                ) : (
                  <>
                    <Spinner /> Menyimpan…
                  </>
                )}
              </div>
            </div>

            <div className="builder-toolbar-right flex-wrap">
              <ZoomControls zoom={zoom} onChange={setZoom} />
              <button
                type="button"
                className="btn"
                style={{ minHeight: 34, paddingInline: 11, fontSize: "0.82rem" }}
                onClick={() => openSnippetsFor()}
                title="Sisipkan potongan paragraf tersimpan"
              >
                <BookText size={15} /> Snippet
              </button>
              <button
                type="button"
                className="btn"
                style={{ minHeight: 34, paddingInline: 11, fontSize: "0.82rem" }}
                onClick={() => setShowMsgs(true)}
                title="Buat teks pengantar Email & WhatsApp"
              >
                <Mail size={15} /> Pesan Pengantar
              </button>
              {!autoSave && (
                <button
                  type="button"
                  className="btn manual-save"
                  style={{ minHeight: 34, paddingInline: 11, fontSize: "0.82rem" }}
                  disabled={state === "saved" || state === "saving"}
                  onClick={save}
                  title="Simpan draf (Ctrl+S)"
                >
                  <Save size={15} /> Simpan
                </button>
              )}
              <button
                type="button"
                className="btn"
                style={{ minHeight: 34, paddingInline: 11, fontSize: "0.82rem" }}
                disabled={sigLoading}
                onClick={() => setRequest(true)}
              >
                <Printer size={15} /> Cetak
              </button>
              <button
                type="button"
                className="btn primary"
                style={{ minHeight: 34, paddingInline: 13, fontSize: "0.82rem" }}
                disabled={sigLoading}
                onClick={() => setPdf(true)}
              >
                <Download size={15} /> Simpan ke PDF
              </button>
            </div>
          </>
        }
        leftTabs={
          <>
            <button
              type="button"
              aria-pressed={leftTab === "data"}
              onClick={() => setLeftTab("data")}
            >
              <FilePenLine size={14} /> Isi Data
            </button>
            <button
              type="button"
              aria-pressed={leftTab === "blocks"}
              onClick={() => setLeftTab("blocks")}
            >
              <Layers size={14} /> Susunan Blok ({blocks.length})
            </button>
          </>
        }
        leftContent={
          leftTab === "data" ? (
            <div className="space-y-4">
              {failed && (
                <p className="error text-xs">
                  Tanda tangan tidak tersedia. Surat akan dicetak tanpa tanda
                  tangan.
                </p>
              )}
              {missing.length > 0 && (
                <p className="hint text-xs">
                  Lengkapi sebelum cetak: {missing.join(", ")}.
                </p>
              )}

              <div className="editor-group space-y-2.5">
                <h3>Tujuan Lamaran</h3>
                <label>
                  Nama perusahaan
                  <input
                    maxLength={2000}
                    placeholder="PT Bank Nusantara Tbk"
                    value={d.companyName}
                    onChange={(e) => patch({ companyName: e.target.value })}
                  />
                </label>
                <label>
                  Nama penerima / HRD
                  <input
                    maxLength={2000}
                    placeholder="Kepala HRD"
                    value={d.recipientName}
                    onChange={(e) => patch({ recipientName: e.target.value })}
                  />
                </label>
                <label>
                  Cabang / unit penerima
                  <input
                    maxLength={2000}
                    placeholder="Kantor Cabang Bandung"
                    value={d.recipientBranch ?? ""}
                    onChange={(e) =>
                      patch({ recipientBranch: e.target.value })
                    }
                  />
                </label>
                <label>
                  Alamat perusahaan
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={d.companyAddress}
                    onChange={(e) => patch({ companyAddress: e.target.value })}
                  />
                </label>
              </div>

              <div className="editor-group space-y-2.5">
                <h3>Detail Posisi</h3>
                <label>
                  Posisi yang dilamar
                  <input
                    maxLength={2000}
                    placeholder="Customer Service"
                    value={d.position}
                    onChange={(e) => patch({ position: e.target.value })}
                  />
                </label>
                <label>
                  Penempatan
                  <input
                    maxLength={2000}
                    placeholder="Jakarta Selatan"
                    value={d.placement ?? ""}
                    onChange={(e) => patch({ placement: e.target.value })}
                  />
                </label>
                <label>
                  Sumber lowongan
                  <input
                    maxLength={2000}
                    placeholder="LinkedIn / JobStreet / situs perusahaan"
                    value={d.jobSource ?? ""}
                    onChange={(e) => patch({ jobSource: e.target.value })}
                  />
                </label>
                <label>
                  Hal / Perihal
                  <input
                    maxLength={2000}
                    placeholder={
                      d.language === "en"
                        ? "Job Application"
                        : "Lamaran Pekerjaan"
                    }
                    value={d.subject ?? ""}
                    onChange={(e) => patch({ subject: e.target.value })}
                  />
                </label>
              </div>

              <div className="editor-group space-y-2.5">
                <h3>Kota &amp; Tanggal</h3>
                <div className="form-grid" style={{ gap: 10 }}>
                  <label>
                    Kota surat
                    <input
                      maxLength={2000}
                      value={d.city}
                      onChange={(e) => patch({ city: e.target.value })}
                    />
                  </label>
                  <label>
                    Tanggal surat
                    <input
                      type="date"
                      max="9999-12-31"
                      value={d.letterDate}
                      onChange={(e) => patch({ letterDate: e.target.value })}
                    />
                  </label>
                </div>
              </div>

              <div className="editor-group space-y-3">
                <AttachmentChecklist
                  attachments={d.attachments}
                  customAttachments={d.customAttachments ?? []}
                  onChange={(nextAttachments, nextCustom) =>
                    patch({
                      attachments: nextAttachments,
                      customAttachments: nextCustom,
                      attachmentLabel: attachmentCount(
                        nextAttachments,
                        d.language,
                      ),
                    })
                  }
                />
                <label>
                  Label lampiran
                  <input
                    maxLength={200}
                    placeholder={attachmentCount(d.attachments, d.language)}
                    value={d.attachmentLabel ?? ""}
                    onChange={(e) =>
                      patch({ attachmentLabel: e.target.value })
                    }
                  />
                </label>
              </div>

              <details>
                <summary>
                  Data pengirim
                  <Plus size={16} />
                </summary>
                <div className="pb-4">
                  <SenderFields
                    value={{
                      ...d.senderSnapshot,
                      gender: d.gender ?? d.senderSnapshot.gender ?? "",
                    }}
                    editor
                    change={(s) =>
                      patch({ senderSnapshot: s, gender: s.gender ?? "" })
                    }
                  />
                </div>
              </details>

              <details>
                <summary>
                  Catatan &amp; Tracking
                  <Plus size={16} />
                </summary>
                <div className="pb-4 space-y-2.5">
                  <LayoutField
                    value={d.layoutStyle}
                    change={(layoutStyle) => patch({ layoutStyle })}
                  />
                  <label>
                    Tanggal kirim
                    <input
                      type="date"
                      max="9999-12-31"
                      value={d.appliedDate ?? ""}
                      onChange={(e) => patch({ appliedDate: e.target.value })}
                    />
                  </label>
                  <label>
                    Link lowongan
                    <input
                      type="url"
                      maxLength={2000}
                      placeholder="https://..."
                      value={d.jobUrl ?? ""}
                      onChange={(e) => patch({ jobUrl: e.target.value })}
                    />
                  </label>
                  <label>
                    Catatan
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={d.notes ?? ""}
                      onChange={(e) => patch({ notes: e.target.value })}
                    />
                  </label>
                </div>
              </details>
            </div>
          ) : (
            <BlockListEditor
              blocks={blocks}
              selectedId={selectedId}
              onSelect={selectBlock}
              onToggleVisible={(bid, visible) => patchBlock(bid, { visible })}
              onDuplicate={duplicateBlock}
              onRemove={removeBlock}
              onMove={moveBlock}
              onAddParagraph={addParagraph}
            />
          )
        }
        rightTabs={
          <>
            <button
              type="button"
              aria-pressed={rightTab === "block"}
              onClick={() => setRightTab("block")}
            >
              <Layers size={14} /> Blok Terpilih
            </button>
            <button
              type="button"
              aria-pressed={rightTab === "doc"}
              onClick={() => setRightTab("doc")}
            >
              <FileSliders size={14} /> Dokumen A4
            </button>
          </>
        }
        rightContent={
          rightTab === "block" ? (
            <BlockInspector
              blocks={blocks}
              selectedBlock={selectedBlock}
              onPatchBlock={patchBlock}
              onPatchConfig={patchConfig}
              onNudge={nudgeBlock}
              areaRef={areaRef}
              contentExtra={
                selectedBlock &&
                (selectedBlock.type === "paragraph" ||
                  selectedBlock.type === "closing") ? (
                  <button
                    type="button"
                    className="text-btn text-xs"
                    onClick={() => openSnippetsFor(selectedBlock.id)}
                  >
                    <BookText size={13} /> Snippet
                  </button>
                ) : undefined
              }
            />
          ) : (
            <DocSettingsInspector config={cfg} onChange={patchConfig} />
          )
        }
      />

      {pdf && (
        <Modal title="Simpan ke PDF" close={() => setPdf(false)}>
          {missing.length > 0 && (
            <p className="hint mb-4">Periksa kembali: {missing.join(", ")}.</p>
          )}
          <p className="muted text-sm mb-3">
            Nama berkas PDF otomatis:{" "}
            <code className="font-semibold">{suggestedPdfTitle}.pdf</code>
          </p>
          <p className="muted text-sm">
            Pilih <b>Simpan sebagai PDF</b> di tujuan cetak. Gunakan ukuran A4,
            skala 100%, dan margin default. Nonaktifkan header dan footer
            browser.
          </p>
          <button
            className="btn primary mt-6"
            onClick={() => {
              setPdf(false);
              setRequest(true);
            }}
          >
            Buka dialog cetak
          </button>
        </Modal>
      )}

      {snippetTarget !== null && (
        <SnippetsModal
          onInsert={insertSnippetContent}
          close={() => setSnippetTarget(null)}
        />
      )}

      {showMsgs && (
        <MessagesModal draft={d} close={() => setShowMsgs(false)} />
      )}
    </>
  );
}
