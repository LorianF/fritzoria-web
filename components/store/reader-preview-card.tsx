"use client";
import { useState } from "react";
import Link from "next/link";
import { Go } from "./shared";

type PreviewTheme = "light" | "paper" | "dark";

const THEME_LABELS: Record<PreviewTheme, string> = {
  light: "Putih",
  paper: "Kertas",
  dark: "Malam",
};

export function ReaderPreviewSection({
  excerpt,
}: {
  excerpt?: string;
}) {
  const [theme, setTheme] = useState<PreviewTheme>("paper");
  const sample =
    excerpt ||
    "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered the rightful property of some one or other of their daughters.";

  return (
    <section className="reader-feature" aria-label="Bacaan digital interaktif">
      <div className="reader-feature-main">
        <h2>Baca langsung di browser</h2>
        <p>
          Edisi lengkap <em>Pride and Prejudice</em> karya Jane Austen (61 bab)
          tersedia gratis tanpa perlu mendaftar. Progres halaman, ukuran huruf,
          tema Putih, Kertas hangat, atau Gelap, bookmark, dan catatan margin
          tersimpan otomatis.
        </p>
        <div className="button-row">
          <Go href="/baca/pride-and-prejudice">Baca Pride and Prejudice</Go>
          <Link href="/rak-digital" className="text-link">
            Buka rak digital
          </Link>
        </div>
        <dl className="reader-feature-specs">
          <div>
            <dt>Gratis dibaca</dt>
            <dd>Pride and Prejudice, 61 bab penuh</dd>
          </div>
          <div>
            <dt>Mode baca</dt>
            <dd>Putih, kertas hangat, atau gelap</dd>
          </div>
          <div>
            <dt>Sinkron akun</dt>
            <dd>Halaman terakhir, bookmark & catatan</dd>
          </div>
        </dl>
      </div>

      <div className="reader-preview-col">
        <div
          className="reader-preview-switch"
          role="group"
          aria-label="Coba tema ruang baca"
        >
          {(["light", "paper", "dark"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`reader-preview-btn${theme === mode ? " active" : ""}`}
              aria-pressed={theme === mode}
              onClick={() => setTheme(mode)}
            >
              {THEME_LABELS[mode]}
            </button>
          ))}
        </div>
        <div className={`reader-preview-sheet theme-${theme}`}>
          <div className="reader-preview-meta">
            <span>Chapter 1</span>
            <span>Jane Austen</span>
          </div>
          <p className="reader-preview-prose">{sample}</p>
          <div className="reader-preview-foot">
            <span>Halaman 1 / 321</span>
            <span>Tema {THEME_LABELS[theme]}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
