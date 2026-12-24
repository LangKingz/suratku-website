"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Monitor,
  Moon,
  Sun,
  RotateCcw,
  Save,
  Eye,
  FileText,
  SlidersHorizontal,
  Palette,
} from "lucide-react";
import { DEFAULT_PREFERENCES, MARGINS, FONT_SIZES } from "@/lib/preferences";
import { sample, seeds } from "@/lib/templates";
import type { UserPreferences } from "@/lib/types";
import { usePreferences } from "./preferences";
import { Paper } from "./paper";
import { Spinner } from "./ui";

const themes = [
  ["light", "Terang", Sun],
  ["dark", "Gelap", Moon],
  ["system", "Sistem", Monitor],
] as const;

const options = [
  [
    "defaultFont",
    "Jenis font",
    [
      ["serif", "Serif (Times New Roman)"],
      ["sans", "Sans serif (Arial)"],
    ],
  ],
  [
    "defaultFontSize",
    "Ukuran teks",
    [
      ["sm", "Kecil · " + FONT_SIZES.sm + " pt"],
      ["md", "Sedang · " + FONT_SIZES.md + " pt"],
      ["lg", "Besar · " + FONT_SIZES.lg + " pt"],
    ],
  ],
  [
    "defaultMargin",
    "Margin A4",
    [
      ["compact", "Rapat · " + MARGINS.compact + " mm"],
      ["normal", "Normal · " + MARGINS.normal + " mm"],
      ["wide", "Lebar · " + MARGINS.wide + " mm"],
    ],
  ],
  [
    "defaultLanguage",
    "Bahasa template",
    [
      ["id", "Bahasa Indonesia"],
      ["en", "English"],
    ],
  ],
] as const;

export function Settings() {
  const { preferences, theme, previewTheme, save, saving } = usePreferences();
  const [changes, setChanges] = useState<Partial<UserPreferences>>({});
  const value = { ...preferences, ...changes, theme };
  useEffect(() => () => previewTheme(undefined), [previewTheme]);
  async function commit(next: UserPreferences) {
    if (await save(next)) setChanges({});
  }
  return (
    <main className="shell section settings">
      <h1>Pengaturan</h1>
      <p className="muted">
        Sesuaikan tampilan aplikasi dan format surat Anda.
      </p>
      <form
        className="settings-grid"
        onSubmit={(e) => {
          e.preventDefault();
          void commit(value);
        }}
      >
        <fieldset disabled={saving} className="panel settings-panel min-w-0">
          <section>
            <h2>
              <Palette />
              Tampilan
            </h2>
            <div
              className="theme-options"
              role="group"
              aria-label="Tema aplikasi"
            >
              {themes.map(([key, label, Icon]) => (
                <button
                  type="button"
                  key={key}
                  onClick={() => previewTheme(key)}
                  aria-pressed={theme === key}
                >
                  <span aria-hidden="true" className={"theme-sample " + key}>
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>
                    <Icon />
                    {label}
                    {theme === key && <Check className="selected-check" />}
                  </span>
                </button>
              ))}
            </div>
          </section>
          <section>
            <h2>
              <FileText />
              Default Surat &amp; Cetak
            </h2>
            <div className="form-grid">
              {options.map(([field, label, items]) => (
                <label key={field}>
                  {label}
                  <select
                    value={value[field]}
                    onChange={(e) =>
                      setChanges({ ...changes, [field]: e.target.value })
                    }
                  >
                    {items.map(([key, text]) => (
                      <option key={key} value={key}>
                        {text}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p className="muted text-sm mt-4">
              Bahasa menentukan filter awal galeri. Isi surat tetap mengikuti
              template yang dipilih.
            </p>
          </section>
          <section>
            <h2>
              <SlidersHorizontal />
              Editor
            </h2>
            <div className="row">
              <div>
                <strong id="auto-label">Simpan otomatis</strong>
                <p className="muted text-sm mt-1" id="auto-info">
                  {value.autoSave
                    ? "Simpan draf 1,5 detik setelah Anda berhenti mengetik."
                    : "Gunakan tombol Simpan draf atau Ctrl+S di editor."}
                </p>
              </div>
              <button
                className="save-switch"
                type="button"
                role="switch"
                aria-labelledby="auto-label"
                aria-describedby="auto-info"
                aria-checked={value.autoSave}
                onClick={() =>
                  setChanges({ ...changes, autoSave: !value.autoSave })
                }
              >
                <span />
              </button>
            </div>
          </section>
          <div className="settings-actions row">
            <button
              type="button"
              className="text-btn"
              onClick={() => commit(DEFAULT_PREFERENCES)}
            >
              <RotateCcw size={16} />
              Reset ke Default
            </button>
            <button className="btn primary" type="submit">
              {saving ? <Spinner /> : <Save />}Simpan preferensi
            </button>
          </div>
        </fieldset>
        <aside className="panel settings-example">
          <div className="row">
            <h2>
              <Eye />
              Pratinjau A4
            </h2>
            <small>210 × 297 mm</small>
          </div>
          <div className="sample-stage">
            <Paper
              draft={sample(
                value.defaultLanguage === "en" ? seeds[2] : seeds[1],
              )}
              format={value}
              example
            />
          </div>
          <p className="muted text-sm">
            Font, ukuran teks, dan margin berlaku saat membuka atau mencetak
            surat. Kertas tetap putih di semua tema.
          </p>
        </aside>
      </form>
    </main>
  );
}
