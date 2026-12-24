"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Eye,
  FileSliders,
  Grid,
  Info,
  Layers,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import {
  createTemplate,
  getTemplateById,
  updateTemplate,
} from "@/lib/services";
import { templateSchema } from "@/lib/template-json";
import {
  block,
  blockText,
  defaultLayout,
  editableTemplate,
  formalTemplate,
  MAX_BLOCKS,
  sample,
} from "@/lib/templates";
import type {
  LetterBlock,
  LetterTemplate,
  TemplateInput,
  TemplateLayoutConfig,
} from "@/lib/types";
import { Attachments, LayoutField } from "./fields";
import {
  BlockInspector,
  BlockListEditor,
  DocSettingsInspector,
  StudioShell,
  ZoomControls,
  type ZoomMode,
} from "./studio";
import { notifyError, Spinner, useLoad } from "./ui";

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function toInput({
  id: _,
  createdAt: _c,
  updatedAt: _u,
  createdBy: _b,
  ...rest
}: LetterTemplate): TemplateInput {
  return rest;
}

function newTemplateDraft(): TemplateInput {
  const freshBlocks = (formalTemplate.blocks ?? []).map((b) => ({ ...b }));
  return {
    title: "Template Surat Baru",
    slug: "",
    category: "Formal",
    description: "",
    language: "id",
    isActive: true,
    layoutStyle: "formal-id",
    bodyContent: blockText(freshBlocks),
    blocks: freshBlocks,
    layoutConfig: { ...defaultLayout },
    defaultAttachments: [...formalTemplate.defaultAttachments],
  };
}

export function TemplateBuilder({ id }: { id?: string }) {
  if (!id) return <BuilderWorkspace key="new" initial={newTemplateDraft()} />;
  return <ExistingTemplateBuilder id={id} />;
}

function ExistingTemplateBuilder({ id }: { id: string }) {
  const load = useCallback(() => getTemplateById(id), [id]);
  const { data, fallback, error } = useLoad(load);
  if (!data || error) return fallback;
  return (
    <BuilderWorkspace
      key={data.id}
      id={data.id}
      initial={editableTemplate(toInput(data))}
    />
  );
}

function BuilderWorkspace({
  id,
  initial,
}: {
  id?: string;
  initial: TemplateInput;
}) {
  const router = useRouter();
  const [tpl, setTpl] = useState<TemplateInput>(() => ({
    ...initial,
    blocks: (initial.blocks ?? []).map((b) => ({ ...b })),
    layoutConfig: { ...defaultLayout, ...(initial.layoutConfig ?? {}) },
    defaultAttachments: [...initial.defaultAttachments],
  }));
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify(initial),
  );
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(
    initial.blocks?.[0]?.id ?? "",
  );
  const [leftTab, setLeftTab] = useState<"blocks" | "info">("blocks");
  const [rightTab, setRightTab] = useState<"block" | "doc">("block");
  const [mobilePane, setMobilePane] = useState<"left" | "preview" | "right">(
    "preview",
  );
  const [zoom, setZoom] = useState<ZoomMode>("fit");
  const [useSample, setUseSample] = useState(true);
  const [showGuides, setShowGuides] = useState(false);
  const contentAreaRef = useRef<HTMLTextAreaElement>(null);

  const blocks = tpl.blocks ?? [];
  const cfg = tpl.layoutConfig ?? defaultLayout;
  const selectedBlock = blocks.find((b) => b.id === selectedId);
  const dirty = JSON.stringify(tpl) !== savedSnapshot;

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const patchTpl = useCallback((changes: Partial<TemplateInput>) => {
    setTpl((prev) => ({ ...prev, ...changes }));
  }, []);

  const patchConfig = useCallback((changes: Partial<TemplateLayoutConfig>) => {
    setTpl((prev) => {
      const nextCfg: TemplateLayoutConfig = {
        ...defaultLayout,
        ...(prev.layoutConfig ?? {}),
        ...changes,
      };
      const nextBlocks =
        changes.signatureAlign && prev.blocks
          ? prev.blocks.map((b) =>
              b.type === "signature"
                ? { ...b, align: changes.signatureAlign! }
                : b,
            )
          : prev.blocks;
      return {
        ...prev,
        layoutConfig: nextCfg,
        ...(nextBlocks ? { blocks: nextBlocks } : {}),
      };
    });
  }, []);

  const patchBlock = useCallback(
    (blockId: string, changes: Partial<LetterBlock>) => {
      setTpl((prev) => {
        const nextBlocks = (prev.blocks ?? []).map((b) =>
          b.id === blockId ? { ...b, ...changes } : b,
        );
        return {
          ...prev,
          blocks: nextBlocks,
          bodyContent: blockText(nextBlocks),
        };
      });
    },
    [],
  );

  const selectBlock = useCallback((blockId: string) => {
    setSelectedId(blockId);
    setRightTab("block");
  }, []);

  const addParagraph = useCallback(() => {
    setTpl((prev) => {
      const current = prev.blocks ?? [];
      if (current.length >= MAX_BLOCKS) {
        toast.error(`Maksimal ${MAX_BLOCKS} blok per template.`);
        return prev;
      }
      const newId = "paragraph-" + Math.random().toString(36).slice(2, 7);
      const added = block(
        "paragraph",
        "Paragraf Tambahan",
        "Tulis paragraf tambahan di sini menggunakan variabel seperti {{position}} atau {{companyName}}.",
        newId,
        "justify",
      );
      const idx = current.findIndex(
        (b) =>
          b.type === "attachments" ||
          b.type === "closing" ||
          b.type === "signature",
      );
      const next = [...current];
      if (idx === -1) next.push(added);
      else next.splice(idx, 0, added);
      setSelectedId(newId);
      setRightTab("block");
      return { ...prev, blocks: next, bodyContent: blockText(next) };
    });
  }, []);

  const duplicateBlock = useCallback((blockId: string) => {
    setTpl((prev) => {
      const current = prev.blocks ?? [];
      if (current.length >= MAX_BLOCKS) {
        toast.error(`Maksimal ${MAX_BLOCKS} blok per template.`);
        return prev;
      }
      const idx = current.findIndex((b) => b.id === blockId);
      if (idx === -1) return prev;
      const source = current[idx];
      const newId = "paragraph-" + Math.random().toString(36).slice(2, 7);
      const copy: LetterBlock = {
        ...source,
        id: newId,
        label: (source.label + " (Salinan)").slice(0, 160),
      };
      const next = [...current];
      next.splice(idx + 1, 0, copy);
      setSelectedId(newId);
      setRightTab("block");
      return { ...prev, blocks: next, bodyContent: blockText(next) };
    });
  }, []);

  const removeBlock = useCallback((blockId: string) => {
    setTpl((prev) => {
      const current = prev.blocks ?? [];
      if (current.length <= 1) {
        toast.error("Minimal harus ada satu blok.");
        return prev;
      }
      const next = current.filter((b) => b.id !== blockId);
      if (!next.some((b) => b.visible)) {
        toast.error("Minimal satu blok harus ditampilkan.");
        return prev;
      }
      setSelectedId((cur) => (cur === blockId ? next[0]?.id ?? "" : cur));
      return { ...prev, blocks: next, bodyContent: blockText(next) };
    });
  }, []);

  const moveBlock = useCallback(
    (fromId: string, toId: string, pos: "before" | "after") => {
      if (fromId === toId) return;
      setTpl((prev) => {
        const current = [...(prev.blocks ?? [])];
        const fromIdx = current.findIndex((b) => b.id === fromId);
        if (fromIdx === -1) return prev;
        const [item] = current.splice(fromIdx, 1);
        const adjustedTo = current.findIndex((b) => b.id === toId);
        if (adjustedTo === -1) return prev;
        current.splice(pos === "before" ? adjustedTo : adjustedTo + 1, 0, item);
        return { ...prev, blocks: current, bodyContent: blockText(current) };
      });
    },
    [],
  );

  const nudgeBlock = useCallback((idx: number, delta: number) => {
    setTpl((prev) => {
      const current = [...(prev.blocks ?? [])];
      const targetIdx = idx + delta;
      if (targetIdx < 0 || targetIdx >= current.length) return prev;
      const [item] = current.splice(idx, 1);
      current.splice(targetIdx, 0, item);
      return { ...prev, blocks: current, bodyContent: blockText(current) };
    });
  }, []);

  const handleSave = useCallback(async () => {
    if (saving) return;
    const candidate: TemplateInput = {
      ...tpl,
      slug: tpl.slug.trim() || slugify(tpl.title),
      title: tpl.title.trim(),
      category: tpl.category.trim(),
      bodyContent: blockText(tpl.blocks ?? []),
    };
    const parsed = templateSchema.safeParse(candidate);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const fieldPath = issue.path.join(".");
      toast.error(
        `Periksa data template${fieldPath ? ` (${fieldPath})` : ""}: ${issue.message}`,
      );
      if (
        ["title", "slug", "category", "description"].includes(
          String(issue.path[0]),
        )
      ) {
        setLeftTab("info");
        setMobilePane("left");
      }
      return;
    }
    setSaving(true);
    try {
      const dataToSave = parsed.data;
      if (id) {
        await updateTemplate(id, dataToSave);
        setTpl(dataToSave);
        setSavedSnapshot(JSON.stringify(dataToSave));
        toast.success("Template berhasil disimpan.");
      } else {
        const newId = await createTemplate(dataToSave);
        setTpl(dataToSave);
        setSavedSnapshot(JSON.stringify(dataToSave));
        toast.success("Template baru berhasil dibuat.");
        router.replace("/admin/templates/" + newId);
      }
    } catch (e) {
      notifyError(e);
    } finally {
      setSaving(false);
    }
  }, [saving, tpl, id, router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleSave]);

  const previewDraft = useMemo(() => sample(tpl), [tpl]);

  return (
    <StudioShell
      draft={previewDraft}
      example={useSample}
      raw={!useSample}
      selectedBlockId={selectedId}
      onSelectBlock={selectBlock}
      showGuides={showGuides}
      zoom={zoom}
      layoutConfig={cfg}
      mobilePane={mobilePane}
      onMobilePane={setMobilePane}
      toolbar={
        <>
          <div className="builder-toolbar-left">
            <Link
              href="/admin"
              className="icon"
              title="Kembali ke Admin"
              aria-label="Kembali ke Admin"
              onClick={(e) => {
                if (
                  dirty &&
                  !window.confirm(
                    "Perubahan belum disimpan. Tinggalkan Template Builder?",
                  )
                ) {
                  e.preventDefault();
                }
              }}
            >
              <ArrowLeft />
            </Link>
            <input
              aria-label="Judul template"
              className="builder-title-input"
              maxLength={160}
              value={tpl.title}
              placeholder="Judul template..."
              onChange={(e) => patchTpl({ title: e.target.value })}
            />
            <span className={"builder-status " + (dirty ? "dirty" : "saved")}>
              {dirty ? (
                "Belum disimpan"
              ) : (
                <>
                  <Check size={13} /> Tersimpan
                </>
              )}
            </span>
          </div>

          <div className="builder-toolbar-center">
            <ZoomControls zoom={zoom} onChange={setZoom} />
            <button
              type="button"
              className="builder-toggle"
              aria-pressed={useSample}
              onClick={() => setUseSample((s) => !s)}
              title="Tampilkan data contoh atau variabel mentah"
            >
              <Eye size={14} /> Data Contoh
            </button>
            <button
              type="button"
              className="builder-toggle"
              aria-pressed={showGuides}
              onClick={() => setShowGuides((s) => !s)}
              title="Tampilkan garis bantu margin A4"
            >
              <Grid size={14} /> Margin
            </button>
          </div>

          <div className="builder-toolbar-right">
            <button
              type="button"
              className="btn primary"
              style={{ minHeight: 36, paddingInline: 16 }}
              disabled={saving}
              onClick={() => void handleSave()}
            >
              {saving ? <Spinner /> : <Save size={16} />}
              Simpan Template
            </button>
          </div>
        </>
      }
      leftTabs={
        <>
          <button
            type="button"
            aria-pressed={leftTab === "blocks"}
            onClick={() => setLeftTab("blocks")}
          >
            <Layers size={14} /> Blok ({blocks.length}/{MAX_BLOCKS})
          </button>
          <button
            type="button"
            aria-pressed={leftTab === "info"}
            onClick={() => setLeftTab("info")}
          >
            <Info size={14} /> Info Template
          </button>
        </>
      }
      leftContent={
        leftTab === "blocks" ? (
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
        ) : (
          <div className="space-y-4">
            <label>
              Judul template
              <input
                maxLength={160}
                value={tpl.title}
                onChange={(e) => patchTpl({ title: e.target.value })}
              />
            </label>
            <label>
              <span className="row" style={{ marginBottom: 4 }}>
                <span>Slug URL</span>
                <button
                  type="button"
                  className="text-btn text-xs"
                  onClick={() => patchTpl({ slug: slugify(tpl.title) })}
                >
                  Buat otomatis
                </button>
              </span>
              <input
                placeholder="formal-id"
                value={tpl.slug}
                onChange={(e) =>
                  patchTpl({ slug: e.target.value.toLowerCase() })
                }
              />
              <small>Huruf kecil, angka, dan tanda hubung (-).</small>
            </label>
            <label>
              Kategori
              <input
                maxLength={2000}
                value={tpl.category}
                onChange={(e) => patchTpl({ category: e.target.value })}
              />
            </label>
            <label>
              Bahasa
              <select
                value={tpl.language}
                onChange={(e) =>
                  patchTpl({
                    language: e.target.value as TemplateInput["language"],
                  })
                }
              >
                <option value="id">Indonesia</option>
                <option value="en">English</option>
              </select>
            </label>
            <LayoutField
              value={tpl.layoutStyle}
              change={(layoutStyle) => patchTpl({ layoutStyle })}
            />
            <label>
              Deskripsi singkat
              <textarea
                rows={3}
                maxLength={2000}
                value={tpl.description}
                onChange={(e) => patchTpl({ description: e.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={tpl.isActive}
                onChange={(e) => patchTpl({ isActive: e.target.checked })}
              />
              Template aktif di galeri publik
            </label>
            <div className="pt-2 border-t border-[var(--line)]">
              <Attachments
                value={tpl.defaultAttachments}
                change={(defaultAttachments) =>
                  patchTpl({ defaultAttachments })
                }
              />
            </div>
          </div>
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
            areaRef={contentAreaRef}
          />
        ) : (
          <DocSettingsInspector config={cfg} onChange={patchConfig} />
        )
      }
    />
  );
}
