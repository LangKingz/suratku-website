"use client";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import { MAX_BLOCKS } from "@/lib/templates";
import type { Draft, LetterBlock, TemplateLayoutConfig } from "@/lib/types";
import { VariableChips } from "./fields";
import { Paper } from "./paper";

export const blockTypeLabels: Record<LetterBlock["type"], string> = {
  date_city: "Kota & Tanggal",
  subject_meta: "Hal & Lampiran",
  recipient: "Tujuan Surat",
  salutation: "Salam Pembuka",
  paragraph: "Paragraf",
  biodata: "Biodata",
  attachments: "Lampiran",
  closing: "Penutup",
  signature: "Tanda Tangan",
};

export type ZoomMode = "75" | "90" | "100" | "fit";

export function ZoomControls({
  zoom,
  onChange,
}: {
  zoom: ZoomMode;
  onChange: (z: ZoomMode) => void;
}) {
  return (
    <div className="builder-zoom" role="group" aria-label="Zoom preview">
      {(["75", "90", "100", "fit"] as ZoomMode[]).map((z) => (
        <button
          key={z}
          type="button"
          aria-pressed={zoom === z}
          onClick={() => onChange(z)}
        >
          {z === "fit" ? "Fit" : `${z}%`}
        </button>
      ))}
    </div>
  );
}

export function StudioShell({
  className = "",
  toolbar,
  extraHead,
  leftTabs,
  leftContent,
  rightTabs,
  rightContent,
  draft,
  signature,
  example = false,
  raw = false,
  selectedBlockId,
  onSelectBlock,
  showGuides = false,
  zoom,
  layoutConfig,
  mobilePane,
  onMobilePane,
  leftMobileLabel = "Struktur",
  rightMobileLabel = "Inspector",
}: {
  className?: string;
  toolbar: ReactNode;
  extraHead?: ReactNode;
  leftTabs: ReactNode;
  leftContent: ReactNode;
  rightTabs: ReactNode;
  rightContent: ReactNode;
  draft: Draft;
  signature?: string;
  example?: boolean;
  raw?: boolean;
  selectedBlockId?: string;
  onSelectBlock?: (id: string) => void;
  showGuides?: boolean;
  zoom: ZoomMode;
  layoutConfig: TemplateLayoutConfig;
  mobilePane: "left" | "preview" | "right";
  onMobilePane: (p: "left" | "preview" | "right") => void;
  leftMobileLabel?: string;
  rightMobileLabel?: string;
}) {
  const stageRef = useRef<HTMLElement>(null);
  const [fitWidth, setFitWidth] = useState(660);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const available = el.clientWidth - 48;
      setFitWidth(Math.max(320, Math.min(794, Math.floor(available))));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const previewWidth = useMemo(() => {
    if (zoom === "fit") return fitWidth;
    return Math.round(794 * (Number(zoom) / 100));
  }, [zoom, fitWidth]);

  return (
    <main className={"builder-page " + className}>
      {extraHead}
      <div className="builder-toolbar no-print">{toolbar}</div>

      <div className="builder-mobile-tabs no-print" role="tablist">
        {(
          [
            ["left", leftMobileLabel],
            ["preview", "Preview A4"],
            ["right", rightMobileLabel],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mobilePane === key}
            onClick={() => onMobilePane(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="builder-grid">
        <aside
          className={
            "builder-panel builder-left no-print " +
            (mobilePane !== "left" ? "builder-hidden-mobile" : "")
          }
        >
          <div className="builder-panel-tabs">{leftTabs}</div>
          <div className="builder-panel-body space-y-3">{leftContent}</div>
        </aside>

        <section
          ref={stageRef}
          aria-label="Pratinjau A4 langsung"
          className={
            "builder-center preview " +
            (mobilePane !== "preview" ? "builder-hidden-mobile" : "")
          }
        >
          <div
            className="builder-canvas-wrap"
            style={{ width: `${previewWidth}px`, maxWidth: "none" }}
          >
            <Paper
              draft={draft}
              signature={signature}
              example={example}
              raw={raw}
              selectedBlockId={selectedBlockId}
              onSelectBlock={onSelectBlock}
              showGuides={showGuides}
            />
          </div>
          <p className="builder-canvas-meta no-print">
            A4 (210 × 297 mm) ·{" "}
            {layoutConfig.fontFamily === "serif" ? "Serif" : "Sans"}{" "}
            {layoutConfig.fontSizePt} pt · Line height {layoutConfig.lineHeight}{" "}
            · Margin {layoutConfig.marginTopMm}/{layoutConfig.marginRightMm}/
            {layoutConfig.marginBottomMm}/{layoutConfig.marginLeftMm} mm
          </p>
        </section>

        <aside
          className={
            "builder-panel builder-right no-print " +
            (mobilePane !== "right" ? "builder-hidden-mobile" : "")
          }
        >
          <div className="builder-panel-tabs">{rightTabs}</div>
          <div className="builder-panel-body space-y-4">{rightContent}</div>
        </aside>
      </div>
    </main>
  );
}

export function BlockListEditor({
  blocks,
  selectedId,
  onSelect,
  onToggleVisible,
  onDuplicate,
  onRemove,
  onMove,
  onAddParagraph,
}: {
  blocks: LetterBlock[];
  selectedId: string;
  onSelect: (id: string) => void;
  onToggleVisible: (id: string, visible: boolean) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (fromId: string, toId: string, pos: "before" | "after") => void;
  onAddParagraph: () => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    id: string;
    pos: "before" | "after";
  } | null>(null);

  return (
    <>
      <p className="text-xs muted">
        Seret pegangan untuk mengurutkan blok. Klik blok untuk mengedit properti.
      </p>
      <div className="block-list">
        {blocks.map((b) => {
          const isDropBefore =
            dropTarget?.id === b.id && dropTarget.pos === "before";
          const isDropAfter =
            dropTarget?.id === b.id && dropTarget.pos === "after";
          const isParagraph = b.type === "paragraph";
          return (
            <div
              key={b.id}
              draggable
              onDragStart={(e) => {
                setDragId(b.id);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", b.id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!dragId || dragId === b.id) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const pos =
                  e.clientY < rect.top + rect.height / 2 ? "before" : "after";
                setDropTarget({ id: b.id, pos });
              }}
              onDragLeave={() => {
                setDropTarget((cur) => (cur?.id === b.id ? null : cur));
              }}
              onDrop={(e) => {
                e.preventDefault();
                const from = dragId || e.dataTransfer.getData("text/plain");
                if (from && from !== b.id && dropTarget) {
                  onMove(from, b.id, dropTarget.pos);
                }
                setDragId(null);
                setDropTarget(null);
              }}
              onDragEnd={() => {
                setDragId(null);
                setDropTarget(null);
              }}
              className={
                "block-item" +
                (selectedId === b.id ? " is-selected" : "") +
                (!b.visible ? " is-hidden" : "") +
                (dragId === b.id ? " is-dragging" : "") +
                (isDropBefore ? " is-drop-before" : "") +
                (isDropAfter ? " is-drop-after" : "")
              }
            >
              <span
                className="drag-handle"
                title="Seret untuk mengurutkan"
                aria-hidden="true"
              >
                <GripVertical size={15} />
              </span>
              <button
                type="button"
                className="block-item-select"
                onClick={() => onSelect(b.id)}
              >
                <strong>{b.label}</strong>
                <small>{blockTypeLabels[b.type]}</small>
              </button>
              <div className="block-item-actions">
                <button
                  type="button"
                  className="icon"
                  title={b.visible ? "Sembunyikan" : "Tampilkan"}
                  aria-label={
                    (b.visible ? "Sembunyikan " : "Tampilkan ") + b.label
                  }
                  onClick={() => onToggleVisible(b.id, !b.visible)}
                >
                  {b.visible ? <Eye /> : <EyeOff />}
                </button>
                {isParagraph && (
                  <>
                    <button
                      type="button"
                      className="icon"
                      title="Duplikasi paragraf"
                      aria-label={"Duplikasi " + b.label}
                      disabled={blocks.length >= MAX_BLOCKS}
                      onClick={() => onDuplicate(b.id)}
                    >
                      <Copy />
                    </button>
                    <button
                      type="button"
                      className="icon error"
                      title="Hapus paragraf"
                      aria-label={"Hapus " + b.label}
                      onClick={() => onRemove(b.id)}
                    >
                      <Trash2 />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className="btn w-full"
        style={{ minHeight: 38 }}
        disabled={blocks.length >= MAX_BLOCKS}
        onClick={onAddParagraph}
      >
        <Plus size={16} /> Tambah Paragraf
      </button>
    </>
  );
}

export function BlockInspector({
  blocks,
  selectedBlock,
  onPatchBlock,
  onPatchConfig,
  onNudge,
  contentExtra,
  areaRef,
}: {
  blocks: LetterBlock[];
  selectedBlock?: LetterBlock;
  onPatchBlock: (blockId: string, changes: Partial<LetterBlock>) => void;
  onPatchConfig: (changes: Partial<TemplateLayoutConfig>) => void;
  onNudge: (idx: number, delta: number) => void;
  contentExtra?: ReactNode;
  areaRef?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const ref = areaRef ?? internalRef;

  if (!selectedBlock) {
    return (
      <p className="muted text-sm">
        Pilih blok dari daftar kiri atau klik langsung di kanvas A4.
      </p>
    );
  }

  const index = blocks.findIndex((b) => b.id === selectedBlock.id);

  function insertVariable(key: string) {
    if (!selectedBlock) return;
    const placeholder = `{{${key}}}`;
    const area = ref.current;
    const val = selectedBlock.content;
    if (!area) {
      onPatchBlock(selectedBlock.id, { content: val + placeholder });
      return;
    }
    const start = area.selectionStart ?? val.length;
    const end = area.selectionEnd ?? val.length;
    const nextVal = val.slice(0, start) + placeholder + val.slice(end);
    onPatchBlock(selectedBlock.id, { content: nextVal });
    area.focus();
    requestAnimationFrame(() => {
      area.setSelectionRange(
        start + placeholder.length,
        start + placeholder.length,
      );
    });
  }

  return (
    <>
      <div className="row">
        <div>
          <strong className="text-sm">
            {blockTypeLabels[selectedBlock.type]}
          </strong>
          <small className="block text-xs">ID: {selectedBlock.id}</small>
        </div>
        <div className="inline-actions">
          <button
            type="button"
            className="icon"
            title="Naikkan blok"
            aria-label="Naikkan blok"
            disabled={index <= 0}
            onClick={() => onNudge(index, -1)}
          >
            <ArrowUp size={15} />
          </button>
          <button
            type="button"
            className="icon"
            title="Turunkan blok"
            aria-label="Turunkan blok"
            disabled={index >= blocks.length - 1}
            onClick={() => onNudge(index, 1)}
          >
            <ArrowDown size={15} />
          </button>
        </div>
      </div>

      <label>
        Label blok
        <input
          maxLength={160}
          value={selectedBlock.label}
          onChange={(e) =>
            onPatchBlock(selectedBlock.id, { label: e.target.value })
          }
        />
      </label>

      <div>
        <div className="row mb-1.5">
          <span className="label">Isi teks blok</span>
          {contentExtra}
        </div>
        <textarea
          ref={ref}
          rows={selectedBlock.type === "paragraph" ? 6 : 4}
          maxLength={20000}
          value={selectedBlock.content}
          onChange={(e) =>
            onPatchBlock(selectedBlock.id, { content: e.target.value })
          }
        />
      </div>

      <div>
        <span className="label text-xs mb-2">Sisipkan Variabel</span>
        <VariableChips onInsert={insertVariable} />
      </div>

      <div>
        <span className="label text-xs mb-1.5">Perataan teks</span>
        <div className="seg-group">
          {(
            [
              ["left", AlignLeft, "Kiri"],
              ["center", AlignCenter, "Tengah"],
              ["right", AlignRight, "Kanan"],
              ["justify", AlignJustify, "Rata kiri-kanan"],
            ] as const
          ).map(([val, Icon, title]) => (
            <button
              key={val}
              type="button"
              title={title}
              aria-label={title}
              aria-pressed={selectedBlock.align === val}
              onClick={() => {
                if (
                  selectedBlock.type === "signature" &&
                  (val === "left" || val === "right")
                ) {
                  onPatchConfig({ signatureAlign: val });
                } else {
                  onPatchBlock(selectedBlock.id, { align: val });
                }
              }}
            >
              <Icon size={15} />
            </button>
          ))}
        </div>
      </div>

      <label>
        Jarak atas (px)
        <div className="range-row">
          <input
            type="range"
            min={0}
            max={48}
            step={1}
            value={selectedBlock.spaceTopPx}
            onChange={(e) =>
              onPatchBlock(selectedBlock.id, {
                spaceTopPx: Number(e.target.value),
              })
            }
          />
          <input
            type="number"
            min={0}
            max={48}
            value={selectedBlock.spaceTopPx}
            onChange={(e) =>
              onPatchBlock(selectedBlock.id, {
                spaceTopPx: Math.min(
                  48,
                  Math.max(0, Number(e.target.value) || 0),
                ),
              })
            }
          />
        </div>
      </label>

      <label>
        Jarak bawah (px)
        <div className="range-row">
          <input
            type="range"
            min={0}
            max={48}
            step={1}
            value={selectedBlock.spaceBottomPx}
            onChange={(e) =>
              onPatchBlock(selectedBlock.id, {
                spaceBottomPx: Number(e.target.value),
              })
            }
          />
          <input
            type="number"
            min={0}
            max={48}
            value={selectedBlock.spaceBottomPx}
            onChange={(e) =>
              onPatchBlock(selectedBlock.id, {
                spaceBottomPx: Math.min(
                  48,
                  Math.max(0, Number(e.target.value) || 0),
                ),
              })
            }
          />
        </div>
      </label>

      <div className="flex flex-col gap-2 pt-2 border-t border-[var(--line)]">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={selectedBlock.bold}
            onChange={(e) =>
              onPatchBlock(selectedBlock.id, { bold: e.target.checked })
            }
          />
          <Bold size={14} /> Cetak tebal (Bold)
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={selectedBlock.visible}
            onChange={(e) =>
              onPatchBlock(selectedBlock.id, { visible: e.target.checked })
            }
          />
          <Eye size={14} /> Tampilkan blok di surat
        </label>
      </div>
    </>
  );
}

export function DocSettingsInspector({
  config: cfg,
  onChange,
}: {
  config: TemplateLayoutConfig;
  onChange: (changes: Partial<TemplateLayoutConfig>) => void;
}) {
  const sigHeight = cfg.signatureHeightPx ?? 64;
  return (
    <div className="space-y-4">
      <div>
        <span className="label text-xs mb-1.5">Jenis Font</span>
        <div className="seg-group two">
          {(
            [
              ["serif", "Serif (Times)"],
              ["sans", "Sans (Arial)"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              aria-pressed={cfg.fontFamily === val}
              onClick={() => onChange({ fontFamily: val })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <label>
        Ukuran Font (pt)
        <div className="range-row">
          <input
            type="range"
            min={9}
            max={12}
            step={0.5}
            value={cfg.fontSizePt}
            onChange={(e) => onChange({ fontSizePt: Number(e.target.value) })}
          />
          <input
            type="number"
            min={9}
            max={12}
            step={0.5}
            value={cfg.fontSizePt}
            onChange={(e) =>
              onChange({
                fontSizePt: Math.min(
                  12,
                  Math.max(9, Number(e.target.value) || 10.5),
                ),
              })
            }
          />
        </div>
      </label>

      <label>
        Spasi Baris (Line Height)
        <div className="range-row">
          <input
            type="range"
            min={1.2}
            max={1.8}
            step={0.05}
            value={cfg.lineHeight}
            onChange={(e) => onChange({ lineHeight: Number(e.target.value) })}
          />
          <input
            type="number"
            min={1.2}
            max={1.8}
            step={0.05}
            value={cfg.lineHeight}
            onChange={(e) =>
              onChange({
                lineHeight: Math.min(
                  1.8,
                  Math.max(1.2, Number(e.target.value) || 1.45),
                ),
              })
            }
          />
        </div>
      </label>

      <div className="pt-2 border-t border-[var(--line)]">
        <span className="label text-xs mb-2">Margin A4 (mm)</span>
        <div className="form-grid" style={{ gap: 10 }}>
          {(
            [
              ["marginTopMm", "Atas"],
              ["marginRightMm", "Kanan"],
              ["marginBottomMm", "Bawah"],
              ["marginLeftMm", "Kiri"],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              <span className="text-xs">{label}</span>
              <input
                type="number"
                min={10}
                max={30}
                value={cfg[key]}
                onChange={(e) =>
                  onChange({
                    [key]: Math.min(
                      30,
                      Math.max(10, Number(e.target.value) || 18),
                    ),
                  })
                }
              />
            </label>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-[var(--line)] space-y-3">
        <div>
          <span className="label text-xs mb-1.5">Kolom Lampiran</span>
          <div className="seg-group two">
            {([1, 2] as const).map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={cfg.attachmentColumns === n}
                onClick={() => onChange({ attachmentColumns: n })}
              >
                {n} Kolom
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="label text-xs mb-1.5">Posisi Tanda Tangan</span>
          <div className="seg-group two">
            {(
              [
                ["left", "Kiri"],
                ["right", "Kanan"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={cfg.signatureAlign === val}
                onClick={() => onChange({ signatureAlign: val })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <label>
          Ukuran Tanda Tangan (px)
          <div className="range-row">
            <input
              type="range"
              min={40}
              max={100}
              step={2}
              value={sigHeight}
              onChange={(e) =>
                onChange({ signatureHeightPx: Number(e.target.value) })
              }
            />
            <input
              type="number"
              min={40}
              max={100}
              value={sigHeight}
              onChange={(e) =>
                onChange({
                  signatureHeightPx: Math.min(
                    100,
                    Math.max(40, Number(e.target.value) || 64),
                  ),
                })
              }
            />
          </div>
        </label>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.showSignatureContact}
            onChange={(e) =>
              onChange({ showSignatureContact: e.target.checked })
            }
          />
          Tampilkan No HP &amp; Email di bawah tanda tangan
        </label>
      </div>
    </div>
  );
}
