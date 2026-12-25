"use client";
import { useEffect, useId, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Quote,
  ShoppingBag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Book, BookExcerpt } from "@/lib/store/types";
import {
  getBookExcerpt,
  getReadingEstimate,
  type ReadingEstimate,
} from "@/lib/store/reading-meta";
import { money } from "@/lib/store/logic";
import { useStore } from "./provider";
import { Button } from "./shared";

type PreviewPayload = {
  slug: string;
  title: string;
  author: string;
  category: string;
  publisher?: string;
  year?: string;
  readingEstimate: ReadingEstimate;
  excerpt: BookExcerpt;
};

function LookInsideDialog({
  book,
  onClose,
}: {
  book: Book;
  onClose: () => void;
}) {
  const { add } = useStore();
  const titleId = useId();
  const [page, setPage] = useState(0);
  const [fontSize, setFontSize] = useState(18);
  const [tint, setTint] = useState<"paper" | "sepia" | "night">("paper");
  const [remote, setRemote] = useState<PreviewPayload | null>(null);

  const bookSlug = book.slug;

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/books/${encodeURIComponent(bookSlug)}/preview`, {
      signal: ctrl.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PreviewPayload | null) => {
        if (data?.excerpt?.pages?.length) setRemote(data);
      })
      .catch(() => {
        /* fallback excerpt remains active */
      });
    return () => ctrl.abort();
  }, [bookSlug]);

  const fallbackExcerpt = getBookExcerpt(book);
  const excerpt =
    remote?.slug === book.slug ? remote.excerpt : fallbackExcerpt;
  const estimate =
    remote?.slug === book.slug
      ? remote.readingEstimate
      : getReadingEstimate(book);
  const pages = excerpt.pages.length ? excerpt.pages : [book.summary];
  const current = Math.min(page, pages.length - 1);
  const paragraphs = pages[current]
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const useDropCap =
    current === 0 && /^[A-Za-zÀ-ÖØ-öø-ÿ]/.test(paragraphs[0] || "");
  const canBuy = !book.preorder && book.stock > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft") {
        setPage((p) => Math.max(0, p - 1));
      } else if (e.key === "ArrowRight") {
        setPage((p) => Math.min(pages.length - 1, p + 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pages.length]);

  const copyExcerptQuote = async () => {
    const firstParagraph = paragraphs[0] || pages[current];
    const citation = `"${firstParagraph}" (${book.title}, ${book.author}, Fritzoria)`;
    try {
      await navigator.clipboard.writeText(citation);
      toast.success("Kutipan halaman disalin ke clipboard.");
    } catch {
      toast.info("Tidak dapat menyalin otomatis. Pilih teks cuplikan secara manual.");
    }
  };

  return (
    <div
      className="look-inside-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`look-inside-modal tint-${tint}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="look-inside-header">
          <div>
            <h2 id={titleId} className="look-inside-title">
              {book.title}
            </h2>
            <p className="muted small">
              {book.author}
              {book.publisher ? ` · ${book.publisher}` : ""}
              {book.year ? ` (${book.year})` : ""}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Tutup cuplikan buku"
            onClick={onClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="look-inside-toolbar">
          <div className="look-inside-controls" aria-label="Pengaturan tampilan cuplikan">
            <button
              type="button"
              className="look-inside-chip"
              aria-label="Perkecil teks cuplikan"
              disabled={fontSize <= 15}
              onClick={() => setFontSize((s) => Math.max(15, s - 1))}
            >
              A−
            </button>
            <span>{fontSize}px</span>
            <button
              type="button"
              className="look-inside-chip"
              aria-label="Perbesar teks cuplikan"
              disabled={fontSize >= 23}
              onClick={() => setFontSize((s) => Math.min(23, s + 1))}
            >
              A+
            </button>
            {(
              [
                ["paper", "Kertas"],
                ["sepia", "Sepia"],
                ["night", "Malam"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`look-inside-chip${tint === value ? " active" : ""}`}
                aria-pressed={tint === value}
                onClick={() => setTint(value)}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="look-inside-chip"
              aria-label="Salin kutipan halaman ini"
              onClick={() => void copyExcerptQuote()}
            >
              <Quote size={12} aria-hidden="true" style={{ display: "inline", marginRight: 4 }} />
              Salin kutipan
            </button>
          </div>
          <span className="small muted look-inside-spec">
            <BookOpen
              size={13}
              aria-hidden="true"
              style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }}
            />
            {estimate.hoursText} · {estimate.pages} hlm ({estimate.thicknessLabel})
          </span>
        </div>

        <div className="look-inside-body">
          <p className="look-inside-chapter">{excerpt.chapterLabel}</p>
          <div
            className={`look-inside-prose${useDropCap ? " has-dropcap" : ""}`}
            style={{ fontSize }}
          >
            {paragraphs.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>
        </div>

        <footer className="look-inside-footer">
          <div className="button-row">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={current === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              <ArrowLeft size={14} aria-hidden="true" /> Sebelumnya
            </Button>
            <span className="small muted look-inside-page-indicator">
              Halaman {current + 1} / {pages.length}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={current >= pages.length - 1}
              onClick={() => setPage((p) => Math.min(pages.length - 1, p + 1))}
            >
              Berikutnya <ArrowRight size={14} aria-hidden="true" />
            </Button>
          </div>
          <div className="button-row">
            <Button
              type="button"
              size="sm"
              disabled={!canBuy}
              onClick={() => {
                if (add(book.slug, "fisik", 1)) onClose();
              }}
            >
              <ShoppingBag size={14} aria-hidden="true" />{" "}
              {canBuy
                ? `Tambah ke keranjang (${money(book.price)})`
                : book.preorder
                  ? "Preorder belum dibuka"
                  : "Stok fisik habis"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
}

export function LookInsideModal({
  book,
  open,
  onClose,
}: {
  book: Book | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!open || !book) return null;
  return <LookInsideDialog key={book.slug} book={book} onClose={onClose} />;
}

export function LookInsideHost() {
  const { previewBook, closePreview } = useStore();
  return (
    <LookInsideModal
      book={previewBook}
      open={Boolean(previewBook)}
      onClose={closePreview}
    />
  );
}
