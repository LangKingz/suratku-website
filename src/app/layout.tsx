import type { Metadata } from "next";
import { cookies } from "next/headers";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/instrument-serif/latin-italic.css";
import "./globals.css";
import "./workspace.css";
import "./preferences.css";
import "./builder.css";
import "./print.css";
import { AuthProvider } from "@/components/auth";
import { PreferencesProvider } from "@/components/preferences";
import { isTheme, THEME_KEY } from "@/lib/preferences";
import { Navbar } from "@/components/nav";
export const metadata: Metadata = {
  title: "Suratku — Pembuat Surat Lamaran Kerja",
  description:
    "Buat surat lamaran kerja profesional, pilih template, lalu cetak atau simpan sebagai PDF.",
  icons: { icon: "/mark.svg" },
};
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const cached = (await cookies()).get(THEME_KEY)?.value;
  const theme = isTheme(cached) ? cached : "system";
  return (
    <html
      lang="id"
      data-theme={theme}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          crossOrigin="anonymous"
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@600&family=Dancing+Script:wght@600;700&family=Great+Vibes&family=Satisfy&display=swap"
        />
      </head>
      <body>
        <AuthProvider>
          <PreferencesProvider initialTheme={theme}>
            <Navbar />
            {children}
          </PreferencesProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
