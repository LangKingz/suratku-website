"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast, Toaster } from "sonner";
import {
  DEFAULT_PREFERENCES,
  isTheme,
  normalizePreferences,
  THEME_KEY,
  type Theme,
} from "@/lib/preferences";
import { initializePreferences, updatePreferences } from "@/lib/services";
import type { UserPreferences } from "@/lib/types";
import { useAuth } from "./auth";
import { notifyError } from "./ui";

interface PreferencesState {
  preferences: UserPreferences;
  theme: Theme;
  dark: boolean;
  saving: boolean;
  previewTheme: (theme?: Theme) => void;
  save: (next: UserPreferences) => Promise<boolean>;
  toggleTheme: () => void;
}
const Context = createContext<PreferencesState | null>(null);
export function usePreferences() {
  const state = useContext(Context);
  if (!state) throw new Error("PreferencesProvider tidak ditemukan.");
  return state;
}

export function PreferencesProvider({
  children,
  initialTheme,
}: {
  children: ReactNode;
  initialTheme: Theme;
}) {
  const { profile, loading } = useAuth();
  const [deviceTheme, setDeviceTheme] = useState<Theme>(initialTheme);
  const [preview, previewTheme] = useState<Theme>();
  const [systemDark, setSystemDark] = useState(false);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const initialized = useRef<string | null>(null);
  const guestSelection = useRef<Theme | null>(null);
  const preferences = profile
    ? normalizePreferences(
        profile.preferences ?? {
          theme: guestSelection.current ?? DEFAULT_PREFERENCES.theme,
        },
      )
    : { ...DEFAULT_PREFERENCES, theme: deviceTheme };
  const theme = preview ?? preferences.theme;
  const dark = theme === "dark" || (theme === "system" && systemDark);

  useEffect(() => {
    try {
      const cached = window.localStorage.getItem(THEME_KEY);
      if (isTheme(cached)) setDeviceTheme(cached);
      const guest = window.localStorage.getItem(THEME_KEY + "-guest");
      if (isTheme(guest)) guestSelection.current = guest;
    } catch {
      /* Private browsing may disable storage. */
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(media.matches);
    sync();
    media.addEventListener("change", sync);
    setReady(true);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!ready || loading) return;
    if (!profile) {
      initialized.current = null;
      return;
    }
    if (initialized.current === profile.uid) return;
    initialized.current = profile.uid;
    if (!profile.preferences) {
      void initializePreferences(profile.uid, {
        ...DEFAULT_PREFERENCES,
        theme: guestSelection.current ?? DEFAULT_PREFERENCES.theme,
      }).catch(notifyError);
    }
  }, [profile, ready, loading]);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = theme;
  }, [theme, ready]);

  useEffect(() => {
    if (!ready || loading) return;
    const value = preferences.theme;
    if (profile) setDeviceTheme(value);
    // Mirror only the theme so the server can paint the right UI before hydration.
    try {
      document.cookie =
        THEME_KEY + "=" + value + "; Path=/; Max-Age=31536000; SameSite=Lax";
      window.localStorage.setItem(THEME_KEY, value);
      if (!profile && guestSelection.current)
        window.localStorage.setItem(
          THEME_KEY + "-guest",
          guestSelection.current,
        );
    } catch {
      /* Firestore remains the source of truth when storage is blocked. */
    }
  }, [ready, loading, profile, preferences.theme]);

  async function save(next: UserPreferences) {
    if (saving || !profile) return false;
    setSaving(true);
    try {
      await updatePreferences(normalizePreferences(next));
      previewTheme(undefined);
      toast.success("Preferensi berhasil disimpan.");
      return true;
    } catch (e) {
      notifyError(e);
      return false;
    } finally {
      setSaving(false);
    }
  }

  function toggleTheme() {
    const next = dark ? "light" : "dark";
    if (profile) void save({ ...preferences, theme: next });
    else {
      guestSelection.current = next;
      setDeviceTheme(next);
    }
  }

  return (
    <Context.Provider
      value={{
        preferences,
        theme,
        dark,
        saving,
        previewTheme,
        save,
        toggleTheme,
      }}
    >
      {children}
      <Toaster
        richColors
        theme={dark ? "dark" : "light"}
        position="bottom-center"
      />
    </Context.Provider>
  );
}
