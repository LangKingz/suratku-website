"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FileText, LoaderCircle, X } from "lucide-react";
import { toast } from "sonner";
import { FirebaseError } from "firebase/app";
export function message(e: unknown) {
  if (e instanceof FirebaseError) {
    switch (e.code) {
      case "auth/popup-closed-by-user":
      case "auth/cancelled-popup-request":
        return "Login dibatalkan. Silakan coba lagi.";
      case "auth/popup-blocked":
        return "Izinkan pop-up untuk membuka halaman Google.";
      case "auth/unauthorized-domain":
        return "Domain belum terdaftar di Firebase Authentication.";
      case "auth/operation-not-allowed":
        return "Login Google belum diaktifkan.";
      case "permission-denied":
      case "storage/unauthorized":
        return "Anda tidak memiliki izin untuk mengakses data ini.";
      case "not-found":
        return "Data tidak ditemukan.";
      case "storage/object-not-found":
        return "Berkas tanda tangan tidak ditemukan.";
      default:
        return "Layanan tidak dapat diakses. Periksa koneksi dan coba lagi.";
    }
  }
  return e instanceof Error ? e.message : "Terjadi kesalahan. Coba lagi.";
}
export function notifyError(e: unknown) {
  toast.error(message(e));
}
export function Spinner() {
  return (
    <LoaderCircle className="animate-spin" size={19} aria-label="Memuat" />
  );
}
export function Skeleton() {
  return (
    <div
      className="shell py-12 space-y-5 animate-pulse"
      aria-label="Memuat data"
      role="status"
    >
      <div className="h-9 w-52 bg-slate-200 rounded-lg" />
      <div className="h-28 bg-slate-100 rounded-2xl" />
      <div className="h-64 bg-slate-100 rounded-2xl" />
    </div>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="panel flex flex-col items-center text-center gap-4 py-14 px-6">
      <FileText size={32} className="text-teal-700" />
      <h2>{title}</h2>
      {children}
    </div>
  );
}
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
      className={wide ? "wide" : ""}
    >
      <div className="row mb-5">
        <h2>{title}</h2>
        <button
          type="button"
          className="icon"
          onClick={close}
          aria-label="Tutup"
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Confirm({
  title,
  detail,
  onConfirm,
  close,
}: {
  title: string;
  detail: string;
  onConfirm: () => Promise<void>;
  close: () => void;
}) {
  const [busy, set] = useState(false);
  return (
    <Modal title={title} close={() => !busy && close()}>
      <p className="muted">{detail}</p>
      <div className="flex gap-3 justify-end mt-6">
        <button className="btn" disabled={busy} onClick={close}>
          Batal
        </button>
        <button
          className="btn danger"
          disabled={busy}
          onClick={async () => {
            set(true);
            try {
              await onConfirm();
              close();
            } catch (e) {
              notifyError(e);
            } finally {
              set(false);
            }
          }}
        >
          {busy ? <Spinner /> : "Hapus"}
        </button>
      </div>
    </Modal>
  );
}
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    load()
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [load, revision]);
  function reload() {
    setRevision((n) => n + 1);
  }
  const fallback = error ? (
    <Empty title={error}>
      <button className="btn" onClick={reload}>
        Coba lagi
      </button>
    </Empty>
  ) : (
    <Skeleton />
  );
  return { data, reload, fallback, error };
}
