import Link from "next/link";
import {
  Sparkles,
  LayoutGrid,
  ShieldCheck,
  Printer,
  Plus,
  UserRoundPen,
  PanelsTopLeft,
} from "lucide-react";
import { GoogleButton } from "@/components/auth";
import { Showcase } from "@/components/catalog";
import { Brand } from "@/components/nav";
import { Paper } from "@/components/paper";
import { sample, seeds } from "@/lib/templates";
const features = [
  [PanelsTopLeft, "Template profesional", "Desain rapi untuk berbagai bidang."],
  [UserRoundPen, "Mudah disesuaikan", "Edit isi surat dan tanda tangan."],
  [Printer, "Siap cetak & PDF", "Format A4, tajam dan bebas watermark."],
] as const;
const steps = [
  [
    "Isi profil sekali",
    "Simpan data diri dan tanda tangan untuk digunakan kembali di setiap lamaran.",
  ],
  [
    "Pilih & sesuaikan",
    "Pilih template, isi tujuan lamaran, lalu periksa perubahan di pratinjau langsung.",
  ],
  [
    "Cetak PDF",
    "Cetak langsung atau pilih Simpan sebagai PDF di dialog cetak browser.",
  ],
];
const faq = [
  [
    "Apakah Suratku gratis?",
    "Ya. Anda dapat membuat, menyimpan, dan mencetak surat tanpa biaya atau watermark.",
  ],
  [
    "Bagaimana cara menyimpan surat menjadi PDF?",
    "Buka surat di editor, pilih Simpan ke PDF, lalu pilih Simpan sebagai PDF sebagai tujuan cetak. Gunakan ukuran A4 dan nonaktifkan header serta footer browser.",
  ],
  [
    "Apakah saya bisa menambahkan tanda tangan?",
    "Bisa. Unggah PNG transparan, JPG, atau WEBP hingga 2 MB di Profil. Tanda tangan akan disalin ke lamaran baru.",
  ],
  [
    "Bisakah surat yang sudah disimpan diedit lagi?",
    "Bisa. Buka Dashboard, cari judul atau perusahaan, kemudian pilih Edit. Anda juga bisa membuat salinannya untuk lamaran lain.",
  ],
];
export default function Home() {
  return (
    <main className="landing">
      <section className="hero">
        <div className="shell hero-inner">
          <div className="hero-copy">
            <span className="eyebrow">
              <Sparkles size={16} /> Gratis tanpa watermark
            </span>
            <h1>
              Surat lamaran kerja
              <br />
              profesional dalam
              <br />
              <em>hitungan menit.</em>
            </h1>
            <p>
              Buat surat lamaran kerja yang rapi dan siap kirim. Pilih template,
              isi data diri, lalu cetak atau simpan sebagai PDF.
            </p>
            <div className="actions">
              <GoogleButton />
              <Link href="/templates" className="btn large">
                <LayoutGrid size={19} />
                Lihat Template
              </Link>
            </div>
            <div className="assurance">
              <ShieldCheck size={17} /> Data pribadi Anda tersimpan aman
            </div>
          </div>
          <Showcase />
        </div>
      </section>
      <section className="benefits">
        <div className="shell">
          {features.map(([Icon, title, text]) => (
            <div className="feature" key={title}>
              <span>
                <Icon />
              </span>
              <div>
                <h2>{title}</h2>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="shell section center">
        <h2 className="headline">Pilihan template surat</h2>
        <p className="muted">
          Temukan gaya yang sesuai dengan tujuan lamaran Anda.
        </p>
        <div className="cards">
          {seeds.slice(0, 3).map((t) => (
            <Link
              key={t.slug}
              href="/templates"
              className="panel template-card"
            >
              <div className={"thumbnail " + t.layoutStyle}>
                <Paper draft={sample(t)} example />
              </div>
              <h3 className="p-5">{t.title}</h3>
            </Link>
          ))}
        </div>
      </section>
      <section className="how" id="cara-kerja">
        <div className="shell section center">
          <h2 className="headline">Cara kerja Suratku</h2>
          <ol className="cards">
            {steps.map(([title, text], i) => (
              <li key={title}>
                <span>{i + 1}</span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </li>
            ))}
          </ol>
          <GoogleButton />
        </div>
      </section>
      <section className="shell section faq" id="faq">
        <h2 className="headline">Pertanyaan umum</h2>
        {faq.map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus size={20} />
            </summary>
            <p className="muted pb-6">{a}</p>
          </details>
        ))}
      </section>
      <footer className="shell row">
        <Brand />
        <Link href="/templates">Lihat Template</Link>
      </footer>
    </main>
  );
}
