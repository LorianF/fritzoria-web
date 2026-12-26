"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import type { Book, ReadingMoodId } from "@/lib/store/types";
import {
  READING_MOODS,
  getBookMoods,
  recommendBooksByMood,
} from "@/lib/store/reading-meta";
import { money } from "@/lib/store/logic";
import { Cover } from "./shared";
import { ReadingBadge } from "./reading-badge";

export function MoodCurator({
  books,
  onPreview,
}: {
  books: Book[];
  onPreview?: (book: Book) => void;
}) {
  const [mood, setMood] = useState<ReadingMoodId | "all">("akhir-pekan");
  const [duration, setDuration] = useState<"all" | "quick" | "deep">("all");
  const [remoteBooks, setRemoteBooks] = useState<Book[] | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(
      `/api/books/recommendations?mood=${encodeURIComponent(mood)}&duration=${encodeURIComponent(duration)}&limit=4`,
      { signal: ctrl.signal },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { books?: Book[] } | null) => {
        if (Array.isArray(data?.books)) setRemoteBooks(data.books);
      })
      .catch(() => {
        /* fallback client-side curation remains active */
      });
    return () => ctrl.abort();
  }, [mood, duration]);

  const fallbackPicks = recommendBooksByMood(books, mood, duration, 4);
  const picks = remoteBooks && remoteBooks.length > 0 ? remoteBooks : fallbackPicks;
  const activeMoodMeta = READING_MOODS.find((item) => item.id === mood);
  const catalogParams = new URLSearchParams();
  if (mood !== "all") catalogParams.set("mood", mood);
  if (duration !== "all") catalogParams.set("durasi", duration);
  const catalogHref = catalogParams.toString()
    ? `/katalog?${catalogParams.toString()}`
    : "/katalog";

  return (
    <section className="mood-curator" aria-labelledby="mood-curator-title">
      <div className="mood-curator-head">
        <div>
          <h2 id="mood-curator-title">Rekomendasi Mood Bacaan</h2>
        </div>
        <Link href={catalogHref} className="text-link">
          {mood === "all" && duration === "all"
            ? "Lihat semua di katalog"
            : "Jelajahi pilihan ini di katalog"}
        </Link>
      </div>

      <div className="mood-tabs" role="tablist" aria-label="Pilih mood bacaan">
        {READING_MOODS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={mood === item.id}
            className={`mood-tab${mood === item.id ? " active" : ""}`}
            onClick={() => {
              setRemoteBooks(null);
              setMood(item.id);
            }}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={mood === "all"}
          className={`mood-tab${mood === "all" ? " active" : ""}`}
          onClick={() => {
            setRemoteBooks(null);
            setMood("all");
          }}
        >
          Semua Mood
        </button>
      </div>

      <div className="mood-controls">
        <p className="mood-tagline">
          {activeMoodMeta
            ? `${activeMoodMeta.tagline}. ${activeMoodMeta.description}`
            : "Gabungan pilihan buku dari seluruh suasana baca di katalog Fritzoria."}
        </p>
        <div className="mood-durations" aria-label="Filter durasi baca">
          {(
            [
              ["all", "Semua Durasi"],
              ["quick", "Bacaan Cepat (≤ 3,5 jam)"],
              ["deep", "Bacaan Mendalam (> 3,5 jam)"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={`mood-duration-pill${duration === val ? " active" : ""}`}
              aria-pressed={duration === val}
              onClick={() => {
                setRemoteBooks(null);
                setDuration(val);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {picks.length > 0 ? (
        <div className="mood-grid mood-grid-enter" key={`${mood}-${duration}`}>
          {picks.map((book) => {
            const firstMood = getBookMoods(book)[0];
            const moodLabel =
              READING_MOODS.find((m) => m.id === firstMood)?.label ||
              book.category;
            return (
              <article className="mood-card" key={book.slug}>
                <div className="cover-surface">
                  <Link href={`/buku/${book.slug}`} className="cover-link">
                    <Cover book={book} />
                  </Link>
                </div>
                <span className="mood-card-meta">{moodLabel}</span>
                <Link href={`/buku/${book.slug}`} className="book-title">
                  {book.title}
                </Link>
                <span className="book-author">{book.author}</span>
                <ReadingBadge book={book} compact />
                <div className="mood-card-actions">
                  <span className="price">{money(book.price)}</span>
                  {onPreview && (
                    <button
                      type="button"
                      className="text-link small"
                      onClick={() => onPreview(book)}
                    >
                      <BookOpen size={13} aria-hidden="true" /> Cuplikan
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="notice">
          Belum ada buku yang cocok dengan kombinasi mood dan durasi ini. Coba
          pilih &ldquo;Semua Durasi&rdquo;.
        </p>
      )}
    </section>
  );
}
