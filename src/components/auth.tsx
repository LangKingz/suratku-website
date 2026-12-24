"use client";
import {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { auth, required } from "@/lib/firebase";
import { ensureProfile, watchProfile } from "@/lib/services";
import type { UserProfile } from "@/lib/types";
import { message, notifyError, Skeleton, Spinner } from "./ui";

interface AuthState {
  profile: UserProfile | null;
  loading: boolean;
  pending: boolean;
  error: string;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  retry: () => void;
  registerSave: (flush: () => Promise<boolean>) => () => void;
  templateIntent: React.RefObject<string | null>;
}
const Context = createContext<AuthState | null>(null);
export function useAuth() {
  const context = useContext(Context);
  if (!context) throw new Error("AuthProvider tidak ditemukan.");
  return context;
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const templateIntent = useRef<string | null>(null);
  const beforeSignOut = useRef<(() => Promise<boolean>) | null>(null);
  const registerSave = useCallback((flush: () => Promise<boolean>) => {
    beforeSignOut.current = flush;
    return () => {
      if (beforeSignOut.current === flush) beforeSignOut.current = null;
    };
  }, []);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    let token = 0,
      unsubscribe: (() => void) | undefined;
    const stop = onAuthStateChanged(auth, async (user) => {
      const current = ++token;
      unsubscribe?.();
      setProfile(null);
      setError("");
      if (!user) {
        setLoading(false);
        return;
      }
      setLoading(true);
      function fail() {
        if (token === current) {
          setProfile(null);
          setLoading(false);
          setError(
            "Profil gagal dimuat. Periksa koneksi dan aturan akses Firebase.",
          );
        }
      }
      try {
        await ensureProfile(user);
        if (current !== token) return;
        unsubscribe = watchProfile(
          user.uid,
          (p) => {
            if (current === token) {
              setProfile(p);
              setLoading(false);
              setError("");
            }
          },
          fail,
        );
      } catch {
        fail();
      }
    });
    return () => {
      token++;
      stop();
      unsubscribe?.();
    };
  }, [attempt]);
  const signInWithGoogle = useCallback(async () => {
    setPending(true);
    setError("");
    try {
      await signInWithPopup(required(auth), new GoogleAuthProvider());
    } catch (e) {
      const msg = message(e);
      setError(msg);
      throw new Error(msg);
    } finally {
      setPending(false);
    }
  }, []);
  async function signOutUser() {
    try {
      if (beforeSignOut.current && !(await beforeSignOut.current())) {
        toast.error("Perubahan belum tersimpan. Periksa draf sebelum keluar.");
        return;
      }
      templateIntent.current = null;
      await signOut(required(auth));
      toast.success("Berhasil keluar.");
    } catch (e) {
      notifyError(e);
    }
  }
  return (
    <Context.Provider
      value={{
        profile,
        loading,
        pending,
        error,
        signInWithGoogle,
        signOutUser,
        registerSave,
        templateIntent,
        retry: () => setAttempt((n) => n + 1),
      }}
    >
      {children}
    </Context.Provider>
  );
}
function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.6 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.94a5.08 5.08 0 0 1-2.2 3.34v2.76h3.56c2.09-1.92 3.3-4.75 3.3-8.11Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.3-2.64l-3.56-2.76c-.99.66-2.26 1.05-3.74 1.05a6.59 6.59 0 0 1-6.19-4.56H2.14v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.81 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.14a11 11 0 0 0 0 9.86Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.35c1.62 0 3.07.56 4.21 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.86 6.07l3.67 2.84A6.59 6.59 0 0 1 12 5.35Z"
      />
    </svg>
  );
}
export function GoogleButton({ login = false }: { login?: boolean }) {
  const { profile, pending, signInWithGoogle, loading } = useAuth();
  const router = useRouter();
  if (profile)
    return (
      <Link href="/dashboard" className="btn primary large">
        Buka Dashboard
      </Link>
    );
  return (
    <button
      className="btn primary large google"
      disabled={pending || loading}
      onClick={async () => {
        try {
          await signInWithGoogle();
          if (!login) router.push("/dashboard");
        } catch (e) {
          if (!login) notifyError(e);
        }
      }}
    >
      {pending ? (
        <Spinner />
      ) : (
        <span>
          <GoogleLogo />
        </span>
      )}
      {pending
        ? "Menghubungkan…"
        : login
          ? "Lanjutkan dengan Google"
          : "Mulai Gratis dengan Google"}
    </button>
  );
}
export function Login({ next }: { next: string }) {
  const { profile, error, retry, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (profile) router.replace(next);
  }, [profile, next, router]);
  return (
    <main className="login">
      <section className="panel">
        <img src="/mark.svg" width={52} height={52} alt="" />
        <h1>Masuk ke Suratku</h1>
        <p className="muted">
          Gunakan akun Google untuk membuat dan menyimpan surat lamaran Anda.
        </p>
        {loading || profile ? <Spinner /> : <GoogleButton login />}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {error && auth?.currentUser && (
          <button className="btn" onClick={retry}>
            Muat ulang profil
          </button>
        )}
      </section>
    </main>
  );
}
export function Guard({
  children,
  admin = false,
}: {
  children: ReactNode;
  admin?: boolean;
}) {
  const { loading, profile, error, retry } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    if (!profile)
      router.replace(
        "/login?next=" +
          encodeURIComponent(window.location.pathname + window.location.search),
      );
    else if (admin && profile.role !== "admin") router.replace("/dashboard");
  }, [loading, profile, admin, router]);
  if (error && !loading && !profile)
    return (
      <button className="btn" onClick={retry}>
        Coba lagi
      </button>
    );
  return loading || !profile || (admin && profile.role !== "admin") ? (
    <Skeleton />
  ) : (
    <div key={profile.uid}>{children}</div>
  );
}
