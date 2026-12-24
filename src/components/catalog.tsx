"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { toast } from "sonner";
import { configured } from "@/lib/firebase";
import { sample, seeds } from "@/lib/templates";
import type { TemplateInput } from "@/lib/types";
import {
  createApplicationFromTemplate,
  getActiveTemplates,
} from "@/lib/services";
import { useAuth } from "./auth";
import { usePreferences } from "./preferences";
import { Empty, Modal, notifyError, Spinner, useLoad } from "./ui";
import { Paper } from "./paper";

export function Showcase() {
  const slides = [seeds[1], seeds[0], seeds[2]];
  const [index, setIndex] = useState(0);
  return (
    <div className="showcase" aria-label="Contoh surat lamaran">
      <div className="stack">
        <div className="sheet-back" />
        <div className="sheet-front" key={index}>
          <Paper draft={sample(slides[index])} example />
        </div>
      </div>
      <div className="pager">
        <button
          aria-label="Template sebelumnya"
          onClick={() => setIndex((index + 2) % 3)}
        >
          <ChevronLeft />
        </button>
        {slides.map((s, i) => (
          <button
            key={s.slug}
            aria-label={s.title}
            aria-pressed={index === i}
            onClick={() => setIndex(i)}
          >
            <i />
          </button>
        ))}
        <button
          aria-label="Template berikutnya"
          onClick={() => setIndex((index + 1) % 3)}
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}
const examples = seeds.map((t) => ({ ...t, id: t.slug }));
type Item = TemplateInput & { id: string };
async function loadCatalogue(): Promise<Item[]> {
  return configured ? getActiveTemplates() : examples;
}
export function Gallery({ useId }: { useId?: string }) {
  const { preferences } = usePreferences();
  const { profile, loading, templateIntent } = useAuth(),
    router = useRouter();
  const { data, fallback, error } = useLoad(loadCatalogue);
  const [category, filter] = useState(""),
    [languageOverride, choose] = useState<string>(),
    [busy, setBusy] = useState(""),
    [preview, setPreview] = useState<Item>();
  const started = useRef(false);
  async function selectTemplate(id: string) {
    if (!profile) {
      templateIntent.current = id;
      router.push("/login?next=" + encodeURIComponent("/templates?use=" + id));
      return;
    }
    if (busy) return;
    setBusy(id);
    try {
      const draftId = await createApplicationFromTemplate(id);
      toast.success("Draf berhasil dibuat.");
      router.replace("/editor/" + draftId);
    } catch (e) {
      notifyError(e);
      setBusy("");
    }
  }
  useEffect(() => {
    if (!profile || !useId || !data || started.current) return;
    // A shared URL alone must never create a draft in someone else's account.
    if (templateIntent.current !== useId) return;
    templateIntent.current = null;
    started.current = true;
    if (data.some((t) => t.id === useId)) void selectTemplate(useId);
    else toast.error("Template sudah tidak tersedia.");
  }, [data, profile, useId]);
  if (!data || error) return fallback;
  const language =
    languageOverride ??
    (profile && data.some((t) => t.language === preferences.defaultLanguage)
      ? preferences.defaultLanguage
      : "");
  const results = data.filter(
    (t) =>
      (!category || category === t.category) &&
      (!language || language === t.language),
  );
  const button = (id: string) => (
    <button
      className="btn primary"
      disabled={loading || !!busy}
      onClick={() => selectTemplate(id)}
    >
      {id === busy ? <Spinner /> : "Gunakan Template"}
    </button>
  );
  return (
    <>
      <div className="filters">
        <select
          aria-label="Kategori"
          value={category}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Semua kategori</option>
          {Array.from(new Set(data.map((t) => t.category))).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Bahasa"
          value={language}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Semua bahasa</option>
          <option value="id">Indonesia</option>
          <option value="en">English</option>
        </select>
      </div>
      {!results.length ? (
        <Empty
          title={
            data.length
              ? "Tidak ada template yang cocok"
              : "Belum ada template aktif"
          }
        >
          {data.length ? (
            <button
              className="btn"
              onClick={() => {
                filter("");
                choose("");
              }}
            >
              Atur ulang filter
            </button>
          ) : profile?.role === "admin" ? (
            <Link className="btn" href="/admin">
              Kelola template
            </Link>
          ) : (
            <p>Silakan kembali lagi nanti.</p>
          )}
        </Empty>
      ) : (
        <div className="cards">
          {results.map((t) => (
            <article className="panel template-card" key={t.id}>
              <button
                className={"thumbnail " + t.layoutStyle}
                aria-label={"Pratinjau " + t.title}
                onClick={() => setPreview(t)}
              >
                <Paper
                  draft={sample(t)}
                  example
                  format={profile ? preferences : undefined}
                />
              </button>
              <div className="p-5 flex flex-col gap-3 grow">
                <small>
                  {t.category} · {t.language === "id" ? "Indonesia" : "English"}
                </small>
                <h2>{t.title}</h2>
                <p className="muted grow">{t.description}</p>
                <div className="flex gap-2">
                  {button(t.id)}
                  <button
                    aria-label="Lihat contoh"
                    className="btn"
                    onClick={() => setPreview(t)}
                  >
                    <Eye />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {preview && (
        <Modal title={preview.title} close={() => setPreview(undefined)}>
          <div className="border border-slate-200 mb-4">
            <Paper
              draft={sample(preview)}
              example
              format={profile ? preferences : undefined}
            />
          </div>
          {button(preview.id)}
        </Modal>
      )}
    </>
  );
}
