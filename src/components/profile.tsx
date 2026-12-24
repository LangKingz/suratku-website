"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  MapPin,
  PenTool,
  Save,
  Shield,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "./auth";
import { notifyError, Spinner } from "./ui";
import { useSignature } from "./fields";
import { RegionPicker } from "./region-picker";
import { SignatureStudio } from "./signature-studio";
import { formatBirthInfo, todayIsoDate } from "@/lib/regions";
import { deleteSignature, updateUserProfile } from "@/lib/services";
import { normalizeSender } from "@/lib/templates";
import type { Sender, UserProfile } from "@/lib/types";

export function Profile() {
  const { profile } = useAuth();
  return profile ? <ProfileForm key={profile.uid} profile={profile} /> : null;
}

const completenessChecks: {
  key: keyof Sender;
  label: string;
}[] = [
  { key: "fullName", label: "Nama Lengkap" },
  { key: "birthInfo", label: "TTL" },
  { key: "gender", label: "Jenis Kelamin" },
  { key: "phone", label: "Nomor HP" },
  { key: "emailContact", label: "Email Kontak" },
  { key: "city", label: "Kota" },
  { key: "address", label: "Alamat" },
  { key: "education", label: "Pendidikan" },
  { key: "signatureUrl", label: "Tanda Tangan" },
];

function ProfileForm({ profile }: { profile: UserProfile }) {
  const saved = normalizeSender(profile.defaultData, profile);
  const [data, setData] = useState<Sender>(saved);
  const [busy, setBusy] = useState(false);

  // Dirty check against last saved profile
  const dirty = JSON.stringify(data) !== JSON.stringify(saved);

  // Keep synced if profile updates remotely while form is clean
  useEffect(() => {
    if (!dirty) {
      setData(normalizeSender(profile.defaultData, profile));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.updatedAt]);

  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [dirty]);

  const { url: previewSigUrl, loading: sigLoading } = useSignature(
    data.signatureUrl,
  );

  const missing = completenessChecks.filter(
    (c) => !String(data[c.key] ?? "").trim(),
  );
  const completedCount = completenessChecks.length - missing.length;
  const pct = Math.round((completedCount / completenessChecks.length) * 100);

  function patch(changes: Partial<Sender>) {
    setData((prev) => ({ ...prev, ...changes }));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!data.fullName.trim()) {
      toast.error("Nama lengkap wajib diisi.");
      return;
    }
    setBusy(true);
    try {
      const oldSig = saved.signatureUrl;
      await updateUserProfile(profile.uid, data);
      // Best-effort cleanup only for legacy Firebase Storage paths
      if (
        oldSig &&
        oldSig.startsWith("signatures/") &&
        oldSig !== data.signatureUrl
      ) {
        await deleteSignature(oldSig).catch(() => undefined);
      }
      toast.success("Profil berhasil disimpan.");
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="profile-page section">
      <form onSubmit={save} className="space-y-6">
        {/* Header Card with Avatar, Role Badge & Completion Progress */}
        <section className="panel profile-header">
          <div className="flex flex-wrap items-center gap-4">
            <div className="profile-avatar">
              {profile.photoURL.startsWith("https://") ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  width={68}
                  height={68}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserRound size={30} />
              )}
            </div>
            <div className="grow min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 style={{ fontSize: "1.55rem", margin: 0 }}>
                  {profile.displayName || "Profil saya"}
                </h1>
                <span
                  className={
                    "chip " + (profile.role === "admin" ? "interview" : "")
                  }
                  style={{ padding: "3px 10px", fontSize: "0.75rem" }}
                >
                  {profile.role === "admin" ? (
                    <span className="inline-flex items-center gap-1">
                      <Shield size={12} /> Admin
                    </span>
                  ) : (
                    "User"
                  )}
                </span>
              </div>
              <p className="muted text-sm mt-1">{profile.email}</p>
            </div>
          </div>

          <div className="profile-progress">
            <div className="row text-xs font-semibold mb-1.5">
              <span>
                {pct === 100 ? (
                  <span className="inline-flex items-center gap-1.5 text-teal-700">
                    <CheckCircle2 size={14} /> 100% lengkap — profil siap dipakai
                    otomatis
                  </span>
                ) : (
                  <>
                    {pct}% lengkap — lengkapi{" "}
                    {missing
                      .slice(0, 3)
                      .map((m) => m.label)
                      .join(", ")}
                    {missing.length > 3 ? `, +${missing.length - 3} lainnya` : ""}
                  </>
                )}
              </span>
              <span className="muted">
                {completedCount}/{completenessChecks.length}
              </span>
            </div>
            <div className="progress-track" aria-hidden="true">
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </section>

        {/* 2-Column Responsive Layout (7:5 Desktop) */}
        <div className="profile-grid">
          {/* LEFT: Grouped Personal Data Form */}
          <fieldset disabled={busy} className="space-y-5 min-w-0">
            <section className="panel form-panel space-y-5">
              <div className="profile-section-head">
                <span>
                  <UserRound size={18} />
                </span>
                <div>
                  <h2>Identitas Utama</h2>
                  <small>Dipakai pada blok biodata surat lamaran.</small>
                </div>
              </div>
              <div className="space-y-4">
                <div className="form-grid">
                  <label className="full">
                    Nama lengkap
                    <input
                      required
                      maxLength={2000}
                      placeholder="Contoh: Raka Pratama"
                      value={data.fullName}
                      onChange={(e) => patch({ fullName: e.target.value })}
                    />
                  </label>
                  <label>
                    Tanggal lahir
                    <input
                      type="date"
                      max={todayIsoDate()}
                      value={data.birthDate ?? ""}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        const nextInfo = formatBirthInfo(
                          data.birthPlace || "",
                          nextDate,
                        );
                        patch({
                          birthDate: nextDate,
                          birthInfo: nextInfo || data.birthInfo,
                        });
                      }}
                    />
                  </label>
                  <label>
                    Jenis kelamin
                    <select
                      value={data.gender ?? ""}
                      onChange={(e) => patch({ gender: e.target.value })}
                    >
                      <option value="">— Pilih (opsional) —</option>
                      <option value="Laki-laki">Laki-laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  </label>
                </div>

                <RegionPicker
                  label="Tempat Lahir"
                  provinceId={data.birthProvinceId}
                  cityId={data.birthCityId}
                  cityName={data.birthPlace}
                  placeholder="Pilih kota lahir"
                  disabled={busy}
                  onChange={(sel) => {
                    const nextPlace = sel.cityName;
                    const nextInfo = formatBirthInfo(
                      nextPlace,
                      data.birthDate,
                    );
                    patch({
                      birthProvinceId: sel.provinceId,
                      birthCityId: sel.cityId,
                      birthPlace: nextPlace,
                      birthInfo: nextInfo,
                    });
                  }}
                />

                {data.birthInfo && (
                  <p className="hint text-xs" style={{ padding: "8px 12px" }}>
                    Tampil di surat (<code>{"{{birthInfo}}"}</code>):{" "}
                    <b>{data.birthInfo}</b>
                  </p>
                )}
              </div>
            </section>

            <section className="panel form-panel space-y-5">
              <div className="profile-section-head">
                <span>
                  <MapPin size={18} />
                </span>
                <div>
                  <h2>Kontak &amp; Domisili</h2>
                  <small>
                    Otomatis mengisi bagian kota surat &amp; kontak di bawah tanda
                    tangan.
                  </small>
                </div>
              </div>
              <div className="space-y-4">
                <div className="form-grid">
                  <label>
                    Nomor HP / WhatsApp
                    <input
                      type="tel"
                      maxLength={2000}
                      placeholder="0812 3456 7890"
                      value={data.phone}
                      onChange={(e) => patch({ phone: e.target.value })}
                    />
                  </label>
                  <label>
                    Email kontak
                    <input
                      type="email"
                      maxLength={2000}
                      placeholder="nama@email.com"
                      value={data.emailContact}
                      onChange={(e) => patch({ emailContact: e.target.value })}
                    />
                  </label>
                </div>

                <RegionPicker
                  label="Domisili (Provinsi → Kota/Kabupaten)"
                  provinceId={data.provinceId}
                  provinceName={data.provinceName}
                  cityId={data.cityId}
                  cityName={data.city}
                  placeholder="Pilih kota domisili"
                  disabled={busy}
                  onChange={(sel) =>
                    patch({
                      provinceId: sel.provinceId,
                      provinceName: sel.provinceName,
                      cityId: sel.cityId,
                      city: sel.cityName,
                    })
                  }
                />

                <label>
                  Alamat lengkap (nama jalan / gang / RT / RW)
                  <textarea
                    rows={2}
                    maxLength={2000}
                    placeholder="Jl. Merdeka No. 12, RT 01/RW 02"
                    value={data.address}
                    onChange={(e) => patch({ address: e.target.value })}
                  />
                </label>
              </div>
            </section>

            <section className="panel form-panel space-y-5">
              <div className="profile-section-head">
                <span>
                  <GraduationCap size={18} />
                </span>
                <div>
                  <h2>Pendidikan</h2>
                  <small>Pendidikan terakhir yang tercantum di biodata.</small>
                </div>
              </div>
              <label>
                Pendidikan terakhir
                <input
                  maxLength={2000}
                  placeholder="Contoh: S1 Teknik Informatika"
                  value={data.education}
                  onChange={(e) => patch({ education: e.target.value })}
                />
              </label>
            </section>
          </fieldset>

          {/* RIGHT: Signature Studio + Live White Paper Signer Preview */}
          <div className="space-y-5 min-w-0">
            <section className="panel form-panel space-y-4">
              <div className="profile-section-head">
                <span>
                  <PenTool size={18} />
                </span>
                <div>
                  <h2>Studio Tanda Tangan</h2>
                  <small>
                    Tersimpan gratis di profil tanpa Firebase Storage.
                  </small>
                </div>
              </div>
              <SignatureStudio
                fullName={data.fullName}
                value={data.signatureUrl}
                disabled={busy}
                onChange={(signatureUrl) => patch({ signatureUrl })}
              />
            </section>

            <section className="panel form-panel space-y-3">
              <div className="row">
                <h2 className="text-base">Pratinjau Penandatangan</h2>
                <small>Sesuai cetak A4</small>
              </div>
              <div className="signer-paper-preview">
                <p>Hormat Saya,</p>
                <div className="signer-paper-space">
                  {sigLoading ? (
                    <Spinner />
                  ) : previewSigUrl ? (
                    <img src={previewSigUrl} alt="Pratinjau tanda tangan" />
                  ) : (
                    <span className="signer-empty">(Belum ada tanda tangan)</span>
                  )}
                </div>
                <strong>{data.fullName || "Nama Lengkap Anda"}</strong>
                <div className="signer-paper-contact">
                  <div>No Hp: {data.phone || "08xx xxxx xxxx"}</div>
                  <div>Email: {data.emailContact || "email@anda.com"}</div>
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* Sticky Save Bar */}
        <div className={"profile-savebar" + (dirty ? " is-dirty" : "")}>
          <div className="profile-savebar-inner">
            <span className="text-sm font-semibold flex items-center gap-2">
              {dirty ? (
                <>
                  <AlertCircle size={16} className="text-amber-500" />
                  Ada perubahan belum disimpan
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} className="text-teal-700" />
                  Semua perubahan tersimpan
                </>
              )}
            </span>
            <button
              type="submit"
              className="btn primary"
              disabled={busy || !dirty}
            >
              {busy ? <Spinner /> : <Save size={16} />}
              Simpan Profil
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
