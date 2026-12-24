"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import {
  ChevronDown,
  Menu,
  X,
  LogOut,
  UserRound,
  Settings,
  Moon,
  Sun,
} from "lucide-react";
import { useAuth } from "./auth";
import { usePreferences } from "./preferences";
export function Brand() {
  return (
    <Link href="/" className="brand">
      <img src="/mark.svg" width={37} height={37} alt="" />
      Suratku
    </Link>
  );
}
export function Navbar() {
  const { dark, toggleTheme, saving } = usePreferences();
  const { profile, signOutUser, loading } = useAuth(),
    path = usePathname();
  const [open, set] = useState(false),
    [menu, toggle] = useState(false);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    function close() {
      set(false);
      toggle(false);
    }
    function outside(e: Event) {
      if (!header.current?.contains(e.target as Node)) close();
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, []);
  const links = profile
    ? [
        ["Dashboard", "/dashboard"],
        ["Template", "/templates"],
        ["Profil", "/profile"],
        ...(profile.role === "admin" ? [["Admin", "/admin"]] : []),
      ]
    : [
        ["Beranda", "/"],
        ["Template", "/templates"],
        ["Cara Kerja", "/#cara-kerja"],
        ["FAQ", "/#faq"],
      ];
  return (
    <header
      className="topbar"
      ref={header}
      onClick={(e) => {
        if ((e.target as Element).closest("a")) {
          set(false);
          toggle(false);
        }
      }}
    >
      <div className="shell row">
        <Brand />
        <nav className={open ? "open" : ""}>
          {links.map(([title, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
            >
              {title}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3 relative">
          <button
            className="icon theme-toggle"
            disabled={loading || saving}
            aria-label={dark ? "Gunakan tema terang" : "Gunakan tema gelap"}
            title={dark ? "Gunakan tema terang" : "Gunakan tema gelap"}
            onClick={toggleTheme}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          {profile ? (
            <>
              <button
                className="avatar"
                aria-label="Menu akun"
                aria-expanded={menu}
                onClick={() => {
                  toggle(!menu);
                  set(false);
                }}
              >
                {profile.photoURL.startsWith("https://") ? (
                  <img
                    alt=""
                    width={36}
                    height={36}
                    referrerPolicy="no-referrer"
                    src={profile.photoURL}
                  />
                ) : (
                  <UserRound />
                )}
                <ChevronDown size={15} />
              </button>
              {menu && (
                <div className="account panel">
                  <b>{profile.displayName}</b>
                  <small>{profile.email}</small>
                  <Link href="/profile">
                    <UserRound />
                    Profil saya
                  </Link>
                  <Link
                    href="/settings"
                    aria-current={path === "/settings" ? "page" : undefined}
                  >
                    <Settings />
                    Pengaturan
                  </Link>
                  <button
                    onClick={() => {
                      toggle(false);
                      void signOutUser();
                    }}
                  >
                    <LogOut />
                    Keluar
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <Link className="signin" href="/login">
                Masuk
              </Link>
              <Link href="/login" className="btn primary">
                Mulai Gratis
              </Link>
            </>
          )}
          <button
            className="hamburger icon"
            aria-label="Menu navigasi"
            aria-expanded={open}
            onClick={() => {
              set(!open);
              toggle(false);
            }}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
