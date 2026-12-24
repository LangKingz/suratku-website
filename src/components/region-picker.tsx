"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, MapPin, Search, X } from "lucide-react";
import {
  formatCityName,
  formatProvinceName,
  getProvinces,
  getRegencies,
  type RegionItem,
} from "@/lib/regions";
import { Spinner } from "./ui";

export interface RegionSelection {
  provinceId: string;
  provinceName: string;
  cityId: string;
  cityName: string;
}

export function RegionPicker({
  label,
  provinceId = "",
  provinceName = "",
  cityId = "",
  cityName = "",
  placeholder = "Pilih provinsi lalu kota/kabupaten",
  disabled = false,
  onChange,
}: {
  label: string;
  provinceId?: string;
  provinceName?: string;
  cityId?: string;
  cityName?: string;
  placeholder?: string;
  disabled?: boolean;
  onChange: (next: RegionSelection) => void;
}) {
  const [openStep, setOpenStep] = useState<"province" | "city" | null>(null);
  const [provinces, setProvinces] = useState<RegionItem[]>([]);
  const [regencies, setRegencies] = useState<RegionItem[]>([]);
  const [loadingProv, setLoadingProv] = useState(false);
  const [loadingCity, setLoadingCity] = useState(false);
  const [apiFailed, setApiFailed] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Close on outside click or Escape
  useEffect(() => {
    function onPointer(e: Event) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpenStep(null);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenStep(null);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // Load provinces once when dropdown is opened (or if provinceId is already set)
  useEffect(() => {
    if ((openStep !== "province" && !provinceId) || provinces.length > 0 || apiFailed) {
      return;
    }
    let active = true;
    setLoadingProv(true);
    getProvinces()
      .then((list) => {
        if (active) setProvinces(list);
      })
      .catch(() => {
        if (active) setApiFailed(true);
      })
      .finally(() => {
        if (active) setLoadingProv(false);
      });
    return () => {
      active = false;
    };
  }, [openStep, provinceId, provinces.length, apiFailed]);

  // Load regencies whenever provinceId changes
  useEffect(() => {
    if (!provinceId || apiFailed) {
      setRegencies([]);
      return;
    }
    let active = true;
    setLoadingCity(true);
    getRegencies(provinceId)
      .then((list) => {
        if (active) setRegencies(list);
      })
      .catch(() => {
        if (active) setApiFailed(true);
      })
      .finally(() => {
        if (active) setLoadingCity(false);
      });
    return () => {
      active = false;
    };
  }, [provinceId, apiFailed]);

  // Autofocus search box when opening a step
  useEffect(() => {
    if (openStep) {
      setQuery("");
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [openStep]);

  const filteredProvinces = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return provinces;
    return provinces.filter((p) => p.name.toLowerCase().includes(q));
  }, [provinces, query]);

  const filteredRegencies = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return regencies;
    return regencies.filter((r) => r.name.toLowerCase().includes(q));
  }, [regencies, query]);

  function selectProvince(p: RegionItem) {
    onChange({
      provinceId: p.id,
      provinceName: formatProvinceName(p.name),
      cityId: "",
      cityName: "",
    });
    setOpenStep("city");
  }

  function selectCity(r: RegionItem) {
    onChange({
      provinceId,
      provinceName,
      cityId: r.id,
      cityName: formatCityName(r.name),
    });
    setOpenStep(null);
  }

  function clearAll() {
    onChange({ provinceId: "", provinceName: "", cityId: "", cityName: "" });
    setOpenStep(null);
  }

  // Fallback plain text input when API is unreachable
  if (apiFailed) {
    return (
      <div className="space-y-1.5">
        <label>
          {label}
          <input
            type="text"
            maxLength={2000}
            disabled={disabled}
            placeholder="Ketik nama kota (mis. Pontianak)"
            value={cityName}
            onChange={(e) =>
              onChange({
                provinceId: "",
                provinceName: "",
                cityId: "",
                cityName: e.target.value,
              })
            }
          />
        </label>
        <small className="text-xs muted">
          API wilayah sedang tidak tersedia — Anda dapat mengetik kota manual.{" "}
          <button
            type="button"
            className="text-btn text-xs inline"
            onClick={() => setApiFailed(false)}
          >
            Coba muat lagi
          </button>
        </small>
      </div>
    );
  }

  const displayProv = provinceName || "";
  const displayCity = cityName || "";
  const hasValue = !!(displayProv || displayCity);

  return (
    <div className="region-picker" ref={rootRef}>
      <div className="row mb-1.5">
        <span className="label">{label}</span>
        {hasValue && !disabled && (
          <button
            type="button"
            className="text-btn text-xs"
            onClick={clearAll}
            aria-label={"Kosongkan " + label}
          >
            <X size={13} /> Kosongkan
          </button>
        )}
      </div>

      <div className="region-picker-grid">
        {/* Step 1: Provinsi */}
        <div className="region-field">
          <button
            type="button"
            disabled={disabled}
            aria-expanded={openStep === "province"}
            className={
              "region-trigger" + (openStep === "province" ? " is-open" : "")
            }
            onClick={() =>
              setOpenStep((cur) => (cur === "province" ? null : "province"))
            }
          >
            <span className={displayProv ? "truncate" : "muted truncate"}>
              {displayProv || "1. Pilih Provinsi"}
            </span>
            {loadingProv ? <Spinner /> : <ChevronDown size={15} />}
          </button>

          {openStep === "province" && (
            <div className="region-popover" role="listbox" aria-label="Daftar provinsi">
              <div className="region-search">
                <Search size={14} />
                <input
                  ref={searchRef}
                  type="search"
                  placeholder="Cari provinsi..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="region-options">
                {loadingProv ? (
                  <div className="region-empty">
                    <Spinner /> Memuat 38 provinsi…
                  </div>
                ) : filteredProvinces.length ? (
                  filteredProvinces.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      role="option"
                      aria-selected={p.id === provinceId}
                      className={
                        "region-option" +
                        (p.id === provinceId ? " is-active" : "")
                      }
                      onClick={() => selectProvince(p)}
                    >
                      {formatProvinceName(p.name)}
                    </button>
                  ))
                ) : (
                  <div className="region-empty">Provinsi tidak ditemukan</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Step 2: Kota / Kabupaten */}
        <div className="region-field">
          <button
            type="button"
            disabled={disabled || !provinceId}
            aria-expanded={openStep === "city"}
            className={
              "region-trigger" + (openStep === "city" ? " is-open" : "")
            }
            onClick={() =>
              setOpenStep((cur) => (cur === "city" ? null : "city"))
            }
          >
            <span className={displayCity ? "truncate" : "muted truncate"}>
              {displayCity
                ? displayCity
                : provinceId
                  ? "2. Pilih Kota / Kab."
                  : placeholder}
            </span>
            {loadingCity ? <Spinner /> : <ChevronDown size={15} />}
          </button>

          {openStep === "city" && (
            <div
              className="region-popover"
              role="listbox"
              aria-label="Daftar kota dan kabupaten"
            >
              <div className="region-search">
                <Search size={14} />
                <input
                  ref={searchRef}
                  type="search"
                  placeholder="Cari kota / kabupaten..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="region-options">
                {loadingCity ? (
                  <div className="region-empty">
                    <Spinner /> Memuat kota/kabupaten…
                  </div>
                ) : filteredRegencies.length ? (
                  filteredRegencies.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      role="option"
                      aria-selected={r.id === cityId}
                      className={
                        "region-option" + (r.id === cityId ? " is-active" : "")
                      }
                      onClick={() => selectCity(r)}
                    >
                      <span>{formatCityName(r.name)}</span>
                      <small>{r.name}</small>
                    </button>
                  ))
                ) : (
                  <div className="region-empty">
                    Kota/kabupaten tidak ditemukan
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {displayCity && !provinceId && (
        <small className="text-xs muted mt-1.5 inline-flex items-center gap-1">
          <MapPin size={12} /> Tersimpan sebelumnya: <b>{displayCity}</b> — pilih
          provinsi untuk memperbarui dari daftar wilayah.
        </small>
      )}
    </div>
  );
}
