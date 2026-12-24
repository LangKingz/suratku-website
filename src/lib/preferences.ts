import type { UserPreferences } from "./types";

export type Theme = UserPreferences["theme"];
export const DEFAULT_PREFERENCES: Readonly<UserPreferences> = {
  theme: "system",
  defaultFont: "serif",
  defaultFontSize: "md",
  defaultMargin: "normal",
  defaultLanguage: "id",
  autoSave: true,
};

export const THEME_KEY = "suratku-theme";
export const FONT_SIZES = { sm: 10.5, md: 12, lg: 13.5 } as const;
export const MARGINS = { compact: 12, normal: 18.9, wide: 25.2 } as const;

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system";
}

export function normalizePreferences(
  p?: Partial<UserPreferences> | null,
): UserPreferences {
  const defaults = DEFAULT_PREFERENCES;
  return {
    theme: isTheme(p?.theme) ? p.theme : defaults.theme,
    defaultFont: p?.defaultFont === "sans" ? "sans" : defaults.defaultFont,
    defaultFontSize:
      p?.defaultFontSize === "sm" || p?.defaultFontSize === "lg"
        ? p.defaultFontSize
        : defaults.defaultFontSize,
    defaultMargin:
      p?.defaultMargin === "compact" || p?.defaultMargin === "wide"
        ? p.defaultMargin
        : defaults.defaultMargin,
    defaultLanguage:
      p?.defaultLanguage === "en" ? "en" : defaults.defaultLanguage,
    autoSave: typeof p?.autoSave === "boolean" ? p.autoSave : defaults.autoSave,
  };
}
