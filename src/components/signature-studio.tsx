"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Eraser,
  PenTool,
  Trash2,
  Type,
  Undo2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

const INK_COLORS = [
  { id: "black", label: "Hitam", value: "#111827" },
  { id: "blue", label: "Biru Tinta", value: "#1d4ed8" },
  { id: "gray", label: "Abu Gelap", value: "#374151" },
] as const;

const CALLIGRAPHY_FONTS = [
  { id: "dancing", label: "Dancing Script", family: "'Dancing Script', cursive" },
  { id: "vibes", label: "Great Vibes", family: "'Great Vibes', cursive" },
  { id: "caveat", label: "Caveat", family: "'Caveat', cursive" },
  { id: "satisfy", label: "Satisfy", family: "'Satisfy', cursive" },
] as const;

const MAX_DATA_URL_BYTES = 150 * 1024;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const MAX_EXPORT_WIDTH = 400;

interface Point {
  x: number;
  y: number;
}
interface Stroke {
  points: Point[];
  color: string;
  width: number;
}

function estimateDataUrlBytes(dataUrl: string) {
  const base64 = dataUrl.split(",")[1] ?? "";
  return Math.round((base64.length * 3) / 4);
}

/** Auto-crops transparent empty margins and scales down to maxWidth. */
function cropAndExportCanvas(
  source: HTMLCanvasElement,
  maxWidth = MAX_EXPORT_WIDTH,
): string | null {
  const ctx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const { width, height } = source;
  const data = ctx.getImageData(0, 0, width, height).data;

  let minX = width,
    minY = height,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 12) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;

  const pad = 10;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

  const scale = sw > maxWidth ? maxWidth / sw : 1;
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  const out = document.createElement("canvas");
  out.width = dw;
  out.height = dh;
  const octx = out.getContext("2d");
  if (!octx) return null;
  octx.clearRect(0, 0, dw, dh);
  octx.drawImage(source, sx, sy, sw, sh, 0, 0, dw, dh);

  const png = out.toDataURL("image/png");
  if (estimateDataUrlBytes(png) <= MAX_DATA_URL_BYTES) return png;
  // Fallback to transparent WebP compression if PNG exceeds 150 KB
  for (const q of [0.85, 0.72, 0.58]) {
    const webp = out.toDataURL("image/webp", q);
    if (
      webp.startsWith("data:image/webp") &&
      estimateDataUrlBytes(webp) <= MAX_DATA_URL_BYTES
    ) {
      return webp;
    }
  }
  return png;
}

async function compressUploadedFile(file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    throw new Error("Gunakan berkas PNG, JPG, atau WEBP.");
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Ukuran berkas maksimal 2 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale =
      bitmap.width > MAX_EXPORT_WIDTH ? MAX_EXPORT_WIDTH / bitmap.width : 1;
    const dw = Math.max(1, Math.round(bitmap.width * scale));
    const dh = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak tersedia di browser ini.");
    ctx.clearRect(0, 0, dw, dh);
    ctx.drawImage(bitmap, 0, 0, dw, dh);

    // Preserve transparency for PNG/WEBP
    const isPngOrWebp = file.type === "image/png" || file.type === "image/webp";
    if (isPngOrWebp) {
      const png = canvas.toDataURL("image/png");
      if (estimateDataUrlBytes(png) <= MAX_DATA_URL_BYTES) return png;
      for (const q of [0.82, 0.65, 0.5]) {
        const webp = canvas.toDataURL("image/webp", q);
        if (
          webp.startsWith("data:image/webp") &&
          estimateDataUrlBytes(webp) <= MAX_DATA_URL_BYTES
        ) {
          return webp;
        }
      }
      throw new Error(
        "Gambar terlalu kompleks (>150 KB). Gunakan PNG tanda tangan yang lebih sederhana.",
      );
    }
    for (const q of [0.85, 0.72, 0.55]) {
      const jpg = canvas.toDataURL("image/jpeg", q);
      if (estimateDataUrlBytes(jpg) <= MAX_DATA_URL_BYTES) return jpg;
    }
    throw new Error("Ukuran gambar setelah kompresi masih melebihi 150 KB.");
  } finally {
    bitmap.close();
  }
}

export function SignatureStudio({
  fullName,
  value,
  onChange,
  disabled = false,
}: {
  fullName: string;
  value: string;
  onChange: (dataUrl: string) => void;
  disabled?: boolean;
}) {
  const [tab, setTab] = useState<"draw" | "type" | "upload">("draw");
  const [inkColor, setInkColor] = useState<string>(INK_COLORS[0].value);
  const [lineWidth, setLineWidth] = useState<number>(2.5);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [typedText, setTypedText] = useState<string>(fullName || "");
  const [fontId, setFontId] = useState<string>(CALLIGRAPHY_FONTS[0].id);
  const [uploading, setUploading] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef<Stroke | null>(null);

  // Sync typedText default once if user hasn't typed anything yet
  useEffect(() => {
    setTypedText((cur) => (cur ? cur : fullName));
  }, [fullName]);

  const redraw = useCallback((list: Stroke[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const st of list) {
      if (!st.points.length) continue;
      ctx.strokeStyle = st.color;
      ctx.fillStyle = st.color;
      ctx.lineWidth = st.width;
      if (st.points.length === 1) {
        ctx.beginPath();
        ctx.arc(st.points[0].x, st.points[0].y, st.width / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(st.points[0].x, st.points[0].y);
      for (let i = 1; i < st.points.length; i++) {
        ctx.lineTo(st.points[i].x, st.points[i].y);
      }
      ctx.stroke();
    }
  }, []);

  useEffect(() => {
    if (tab === "draw") redraw(strokes);
  }, [tab, strokes, redraw]);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>): Point {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPoint(e);
    activeStrokeRef.current = { points: [pt], color: inkColor, width: lineWidth };
    redraw([...strokes, activeStrokeRef.current]);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    activeStrokeRef.current.points.push(getPoint(e));
    redraw([...strokes, activeStrokeRef.current]);
  }

  function finishStroke() {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    drawingRef.current = false;
    const completed = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, completed]);
  }

  function applyDrawn() {
    const canvas = canvasRef.current;
    if (!canvas || !strokes.length) {
      toast.error("Gambar tanda tangan terlebih dahulu.");
      return;
    }
    const exported = cropAndExportCanvas(canvas);
    if (!exported) {
      toast.error("Area tanda tangan masih kosong.");
      return;
    }
    onChange(exported);
    const kb = Math.round(estimateDataUrlBytes(exported) / 1024);
    toast.success(`Tanda tangan diterapkan (${kb} KB).`);
  }

  async function applyTyped() {
    const text = typedText.trim();
    if (!text) {
      toast.error("Ketik nama atau inisial terlebih dahulu.");
      return;
    }
    const font =
      CALLIGRAPHY_FONTS.find((f) => f.id === fontId) ?? CALLIGRAPHY_FONTS[0];
    try {
      if (typeof document !== "undefined" && document.fonts) {
        await document.fonts.load(`68px ${font.family}`);
      }
      const canvas = document.createElement("canvas");
      canvas.width = 760;
      canvas.height = 220;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas tidak tersedia.");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = inkColor;
      ctx.font = `68px ${font.family}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 32);

      const exported = cropAndExportCanvas(canvas);
      if (!exported) throw new Error("Gagal merender tanda tangan digital.");
      onChange(exported);
      const kb = Math.round(estimateDataUrlBytes(exported) / 1024);
      toast.success(`TTD digital diterapkan (${kb} KB).`);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Gagal membuat TTD digital.",
      );
    }
  }

  async function handleFile(file?: File) {
    if (!file || disabled) return;
    setUploading(true);
    try {
      const dataUrl = await compressUploadedFile(file);
      onChange(dataUrl);
      const kb = Math.round(estimateDataUrlBytes(dataUrl) / 1024);
      toast.success(`Gambar tanda tangan dikompres (${kb} KB) & diterapkan.`);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Gambar tidak dapat diproses.",
      );
    } finally {
      setUploading(false);
    }
  }

  const currentFont =
    CALLIGRAPHY_FONTS.find((f) => f.id === fontId) ?? CALLIGRAPHY_FONTS[0];
  const isDataUrl = value.startsWith("data:image/");
  const sizeKb = isDataUrl ? Math.round(estimateDataUrlBytes(value) / 1024) : 0;

  return (
    <div className="sig-studio space-y-4">
      <div className="sig-tabs" role="tablist" aria-label="Mode tanda tangan">
        {(
          [
            ["draw", "Gambar", PenTool],
            ["type", "TTD Digital", Type],
            ["upload", "Unggah PNG", Upload],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            disabled={disabled}
            onClick={() => setTab(key)}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {/* Shared Ink Color Bar for Draw & Type */}
      {tab !== "upload" && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold muted">Warna tinta:</span>
            {INK_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                title={c.label}
                aria-label={"Warna " + c.label}
                aria-pressed={inkColor === c.value}
                className="ink-swatch"
                style={{ backgroundColor: c.value }}
                onClick={() => setInkColor(c.value)}
              />
            ))}
          </div>
          {tab === "draw" && (
            <label className="flex items-center gap-2 text-xs font-semibold muted">
              Tebal: {lineWidth.toFixed(1)}px
              <input
                type="range"
                min={1.5}
                max={4}
                step={0.5}
                value={lineWidth}
                style={{ width: 90, accentColor: "var(--green)" }}
                onChange={(e) => setLineWidth(Number(e.target.value))}
              />
            </label>
          )}
        </div>
      )}

      {/* TAB 1: DRAW CANVAS */}
      {tab === "draw" && (
        <div className="space-y-3">
          <div className="sig-pad checkerboard">
            <canvas
              ref={canvasRef}
              width={640}
              height={220}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              aria-label="Kanvas tanda tangan"
            />
            {!strokes.length && (
              <span className="sig-pad-placeholder">
                Goreskan tanda tangan di sini (mouse atau sentuhan)
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                className="btn"
                style={{ minHeight: 36, paddingInline: 12, fontSize: "0.82rem" }}
                disabled={disabled || !strokes.length}
                onClick={() => setStrokes((prev) => prev.slice(0, -1))}
              >
                <Undo2 size={14} /> Undo
              </button>
              <button
                type="button"
                className="btn"
                style={{ minHeight: 36, paddingInline: 12, fontSize: "0.82rem" }}
                disabled={disabled || !strokes.length}
                onClick={() => setStrokes([])}
              >
                <Eraser size={14} /> Bersihkan
              </button>
            </div>
            <button
              type="button"
              className="btn primary"
              style={{ minHeight: 36, paddingInline: 14, fontSize: "0.82rem" }}
              disabled={disabled || !strokes.length}
              onClick={applyDrawn}
            >
              <Check size={15} /> Terapkan
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: DIGITAL TYPOGRAPHY */}
      {tab === "type" && (
        <div className="space-y-3">
          <input
            type="text"
            maxLength={60}
            disabled={disabled}
            placeholder="Ketik nama lengkap atau inisial..."
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
          />
          <div className="sig-font-grid">
            {CALLIGRAPHY_FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                className="sig-font-card"
                aria-pressed={fontId === f.id}
                onClick={() => setFontId(f.id)}
              >
                <span
                  className="sig-font-sample"
                  style={{ fontFamily: f.family, color: inkColor }}
                >
                  {typedText.trim() || "Tanda Tangan"}
                </span>
                <small>{f.label}</small>
              </button>
            ))}
          </div>
          <div className="sig-type-preview checkerboard">
            <span style={{ fontFamily: currentFont.family, color: inkColor }}>
              {typedText.trim() || "Pratinjau Tanda Tangan"}
            </span>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              className="btn primary"
              style={{ minHeight: 36, paddingInline: 14, fontSize: "0.82rem" }}
              disabled={disabled || !typedText.trim()}
              onClick={() => void applyTyped()}
            >
              <Check size={15} /> Terapkan TTD Digital
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: UPLOAD PNG/JPG/WEBP */}
      {tab === "upload" && (
        <label
          className="upload"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!disabled) void handleFile(e.dataTransfer.files[0]);
          }}
        >
          <input
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={disabled || uploading}
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Upload size={26} />
          <div>
            <strong className="block text-sm">
              {uploading
                ? "Mengompres gambar…"
                : "Tarik PNG/JPG/WEBP ke sini atau klik untuk memilih"}
            </strong>
            <small className="block mt-1">
              Otomatis di-resize (maks 400px) &amp; dikompres &lt;150 KB dengan
              transparansi terjaga. Disimpan gratis langsung di profil.
            </small>
          </div>
        </label>
      )}

      {/* Current Applied Status */}
      {value && (
        <div className="row pt-2 border-t border-[var(--line)]">
          <small>
            {isDataUrl
              ? `Tanda tangan aktif tersimpan inline (${sizeKb} KB)`
              : "Tanda tangan aktif (tautan lama)"}
          </small>
          <button
            type="button"
            className="text-btn error text-xs"
            disabled={disabled}
            onClick={() => onChange("")}
          >
            <Trash2 size={14} /> Hapus tanda tangan
          </button>
        </div>
      )}
    </div>
  );
}
