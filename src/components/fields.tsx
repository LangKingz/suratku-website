"use client";
import { useEffect, useState, useRef } from "react";
import { ArrowUp, ArrowDown, Plus, X } from "lucide-react";
import { readSignature } from "@/lib/services";
import type { Sender, LayoutStyle } from "@/lib/types";
import { layoutLabels } from "@/lib/types";

export const TEMPLATE_VARIABLE_CHIPS = [
  "fullName",
  "birthInfo",
  "gender",
  "education",
  "address",
  "jobSource",
  "companyName",
  "recipientName",
  "recipientBranch",
  "companyAddress",
  "position",
  "placement",
  "subject",
  "attachmentLabel",
  "city",
  "date",
  "phone",
  "emailContact",
  "attachments",
] as const;

export function useSignature(path: string, file?: File) {
  const isDataUrl = path.startsWith("data:image/");
  const [url, setUrl] = useState(isDataUrl ? path : ""),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false,
      objectUrl = "";
    setFailed(false);
    if (!file && path.startsWith("data:image/")) {
      setUrl(path);
      return;
    }
    setUrl("");
    if (file || path) {
      (file ? Promise.resolve(file) : readSignature(path))
        .then((blob) => {
          if (disposed) return;
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
        })
        .catch(() => {
          if (!disposed) setFailed(true);
        });
    }
    return () => {
      disposed = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, file]);
  return {
    url: !file && path.startsWith("data:image/") ? path : url,
    failed,
    loading: !!(path || file) && !path.startsWith("data:image/") && !url && !failed,
  };
}

const fields = [
  ["fullName", "Nama lengkap"],
  ["birthInfo", "Tempat, tanggal lahir"],
  ["gender", "Jenis kelamin"],
  ["phone", "Nomor HP"],
  ["emailContact", "Email kontak"],
  ["education", "Pendidikan terakhir"],
  ["city", "Kota domisili"],
  ["address", "Alamat lengkap"],
] as const;

export function SenderFields({
  value,
  change,
  editor = false,
}: {
  value: Sender;
  change: (s: Sender) => void;
  editor?: boolean;
}) {
  return (
    <div className="form-grid">
      {fields.map(([key, label]) =>
        editor && key === "city" ? null : (
          <label key={key} className={key === "address" ? "full" : ""}>
            {label}
            {key === "gender" ? (
              <select
                value={value.gender ?? ""}
                onChange={(e) => change({ ...value, gender: e.target.value })}
              >
                <option value="">— Pilih (opsional) —</option>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            ) : (
              <input
                maxLength={2000}
                type={
                  key === "emailContact"
                    ? "email"
                    : key === "phone"
                      ? "tel"
                      : "text"
                }
                required={key === "fullName"}
                value={value[key] ?? ""}
                onChange={(e) => change({ ...value, [key]: e.target.value })}
              />
            )}
          </label>
        ),
      )}
    </div>
  );
}

export function Attachments({
  value,
  change,
}: {
  value: string[];
  change: (s: string[]) => void;
}) {
  function move(i: number, d: number) {
    const result = value.slice();
    result.splice(i + d, 0, ...result.splice(i, 1));
    change(result);
  }
  return (
    <div className="space-y-2">
      <div className="row">
        <span className="label">Lampiran ({value.length}/12)</span>
        {value.length < 12 && (
          <button
            className="text-btn"
            type="button"
            onClick={() => change([...value, ""])}
          >
            <Plus size={16} />
            Tambah
          </button>
        )}
      </div>
      {value.map((file, i) => (
        <div className="attachment" key={i}>
          <input
            aria-label={"Lampiran " + (i + 1)}
            maxLength={2000}
            value={file}
            onChange={(e) =>
              change(value.map((v, j) => (i === j ? e.target.value : v)))
            }
          />
          <button
            disabled={i === 0}
            className="icon"
            aria-label="Naikkan"
            type="button"
            onClick={() => move(i, -1)}
          >
            <ArrowUp />
          </button>
          <button
            disabled={i === value.length - 1}
            className="icon"
            aria-label="Turunkan"
            type="button"
            onClick={() => move(i, 1)}
          >
            <ArrowDown />
          </button>
          <button
            className="icon error"
            type="button"
            aria-label="Hapus lampiran"
            onClick={() => change(value.filter((_, j) => i !== j))}
          >
            <X />
          </button>
        </div>
      ))}
    </div>
  );
}

export function LayoutField({
  value,
  change,
}: {
  value: LayoutStyle;
  change: (v: LayoutStyle) => void;
}) {
  return (
    <label>
      Gaya tata letak
      <select
        value={value}
        onChange={(e) => change(e.target.value as LayoutStyle)}
      >
        {Object.entries(layoutLabels).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

export function VariableChips({
  onInsert,
}: {
  onInsert: (key: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {TEMPLATE_VARIABLE_CHIPS.map((key) => (
        <button
          className="chip var-chip"
          key={key}
          type="button"
          onClick={() => onInsert(key)}
        >
          {"{{" + key + "}}"}
        </button>
      ))}
    </div>
  );
}

export function BodyField({
  value,
  change,
  label = "Isi surat",
  rows = 13,
  required = true,
  extraAction,
  areaRef,
}: {
  value: string;
  change: (v: string) => void;
  label?: string;
  rows?: number;
  required?: boolean;
  extraAction?: React.ReactNode;
  areaRef?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const ref = areaRef ?? internalRef;
  function insert(key: string) {
    const area = ref.current;
    const placeholder = "{{" + key + "}}";
    if (!area) {
      if ((value + placeholder).length <= 20000) change(value + placeholder);
      return;
    }
    const start = area.selectionStart ?? value.length;
    const end = area.selectionEnd ?? value.length;
    const result = value.slice(0, start) + placeholder + value.slice(end);
    if (result.length > 20000) return;
    change(result);
    area.focus();
    requestAnimationFrame(() =>
      area.setSelectionRange(
        start + placeholder.length,
        start + placeholder.length,
      ),
    );
  }
  return (
    <div>
      <div className="row mb-1.5">
        <span className="label">{label}</span>
        {extraAction}
      </div>
      <textarea
        aria-label={label}
        maxLength={20000}
        ref={ref}
        rows={rows}
        required={required}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      <details className="variables">
        <summary>
          Sisipkan variabel <Plus size={17} />
        </summary>
        <div className="pb-4">
          <VariableChips onInsert={insert} />
        </div>
      </details>
    </div>
  );
}
