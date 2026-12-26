"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Clock,
  Copy,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";
import { useStore } from "./provider";
import {
  Blank,
  Button,
  Cover,
  Crumbs,
  Go,
  Input,
  PageHead,
  Pick,
} from "./shared";
import { cleanReaderText } from "@/lib/store/reader-text";
import { isPaid, uid } from "@/lib/store/logic";
import {
  clampReadingGoal,
  computeReadingStats,
  DEFAULT_READING_GOAL,
  READING_GOAL_STORAGE_KEY,
} from "@/lib/store/reading-goal";
import { estimateReadingMinutes } from "@/lib/store/admin-analytics";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ReaderNote } from "@/lib/store/types";

const FREE = "pride-and-prejudice";
const READER_PREFS_KEY = "fritzoria-reader-prefs-v1";

type ReaderTheme = "light" | "paper" | "dark";
type ReaderSpacing = "compact" | "normal" | "relaxed";
type SidebarTab = "navigasi" | "bookmark" | "catatan";

function loadReaderPrefs(): {
  size: number;
  theme: ReaderTheme;
  lineSpacing: ReaderSpacing;
} {
  const defaults = {
    size: 19,
    theme: "light" as ReaderTheme,
    lineSpacing: "normal" as ReaderSpacing,
  };
  if (typeof window === "undefined") return defaults;
  try {
    const raw = localStorage.getItem(READER_PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const size =
      typeof parsed.size === "number" && parsed.size >= 16 && parsed.size <= 28
        ? Math.round(parsed.size)
        : 19;
    const theme =
      parsed.theme === "paper" || parsed.theme === "dark" || parsed.theme === "light"
        ? parsed.theme
        : "light";
    const lineSpacing =
      parsed.lineSpacing === "compact" ||
      parsed.lineSpacing === "relaxed" ||
      parsed.lineSpacing === "normal"
        ? parsed.lineSpacing
        : "normal";
    return { size, theme, lineSpacing };
  } catch {
    return defaults;
  }
}

function saveReaderPrefs(prefs: {
  size: number;
  theme: ReaderTheme;
  lineSpacing: ReaderSpacing;
}) {
  try {
    localStorage.setItem(READER_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore storage quota error */
  }
}

function loadReadingGoal(): number {
  if (typeof window === "undefined") return DEFAULT_READING_GOAL;
  try {
    const raw = localStorage.getItem(READING_GOAL_STORAGE_KEY);
    return raw ? clampReadingGoal(Number(raw)) : DEFAULT_READING_GOAL;
  } catch {
    return DEFAULT_READING_GOAL;
  }
}

export function DigitalShelf() {
  const { state, books, isAdmin } = useStore();
  const [q, setQ] = useState("");
  const [goalTarget, setGoalTarget] = useState<number>(DEFAULT_READING_GOAL);
  useEffect(() => {
    const saved = loadReadingGoal();
    if (saved !== DEFAULT_READING_GOAL) {
      queueMicrotask(() => setGoalTarget(saved));
    }
  }, []);
  const updateGoal = (nextValue: number) => {
    const clamped = clampReadingGoal(nextValue);
    setGoalTarget(clamped);
    try {
      localStorage.setItem(READING_GOAL_STORAGE_KEY, String(clamped));
    } catch {
      /* ignore storage quota error */
    }
  };
  const owned = [
    ...new Set(
      state.orders
        .filter((o) => o.email === state.session && isPaid(o))
        .flatMap((o) =>
          o.lines.filter((l) => l.format === "ebook").map((l) => l.slug),
        ),
    ),
  ];
  const adminReadable = isAdmin
    ? books.filter((b) => b.readable && !owned.includes(b.slug)).map((b) => b.slug)
    : [];
  const shelfSlugs = [...owned, ...adminReadable];
  const readingStats = computeReadingStats(books, state, shelfSlugs, goalTarget);

  const getStats = (slug: string) => {
    const key = `${state.session || "guest"}:${slug}`;
    const page = state.progress[key] || 0;
    const total = state.totalPages[key];
    const percent =
      typeof total === "number" && total >= 1
        ? Math.min(100, Math.round(((page + 1) / total) * 100))
        : null;
    const bookmarkCount = (state.bookmarks[key] || []).length;
    const noteCount = (state.notes[key] || []).length;
    return {
      page,
      total,
      percent,
      bookmarkCount,
      noteCount,
      started: page > 0 || bookmarkCount > 0 || noteCount > 0 || percent !== null,
    };
  };

  const freeStats = getStats(FREE);

  return (
    <div className="wrap">
      <Crumbs items={[["Rak digital", ""]]} />
      <PageHead
        title="Rak digital"
        description="Koleksi pembelian e-book tersinkron di akun Anda serta bacaan klasik gratis."
      />
      <section className="reading-goal-card" aria-labelledby="reading-goal-title">
        <div className="reading-goal-head">
          <div>
            <h2 id="reading-goal-title">Target baca {readingStats.year}</h2>
            <p>
              {readingStats.completedCount} dari {readingStats.target} buku
              selesai dibaca di reader Fritzoria.
            </p>
          </div>
          <div className="reading-goal-controls" aria-label="Atur target buku per tahun">
            {[6, 12, 24].map((preset) => (
              <button
                type="button"
                key={preset}
                className={`reading-goal-chip${goalTarget === preset ? " active" : ""}`}
                aria-pressed={goalTarget === preset}
                onClick={() => updateGoal(preset)}
              >
                {preset} buku
              </button>
            ))}
            <span className="reading-goal-stepper">
              <button
                type="button"
                className="reading-goal-step"
                aria-label="Kurangi target baca"
                disabled={goalTarget <= 1}
                onClick={() => updateGoal(goalTarget - 1)}
              >
                <Minus size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="reading-goal-step"
                aria-label="Tambah target baca"
                disabled={goalTarget >= 200}
                onClick={() => updateGoal(goalTarget + 1)}
              >
                <Plus size={15} aria-hidden="true" />
              </button>
            </span>
          </div>
        </div>
        <div className="reading-goal-progress">
          <Progress
            value={readingStats.percentOfGoal}
            aria-label="Progres target baca tahunan"
          />
          <div className="reading-goal-progress-meta">
            <span>{readingStats.percentOfGoal}% dari target tercapai</span>
            <span>
              {readingStats.inProgressCount > 0
                ? `${readingStats.inProgressCount} buku sedang dibaca`
                : "Mulai baca untuk mencatat progres nyata"}
            </span>
          </div>
        </div>
        <div className="reading-goal-stats">
          <div>
            <strong>{readingStats.completedCount}</strong>
            <span>Selesai dibaca</span>
          </div>
          <div>
            <strong>{readingStats.inProgressCount}</strong>
            <span>Sedang dibaca</span>
          </div>
          <div>
            <strong>{readingStats.totalBookmarks + readingStats.totalNotes}</strong>
            <span>Bookmark & catatan</span>
          </div>
          <div>
            <strong>
              {readingStats.estimatedMinutesRead > 0
                ? `${readingStats.estimatedMinutesRead} mnt`
                : "0 mnt"}
            </strong>
            <span>Estimasi waktu baca</span>
          </div>
        </div>
      </section>
      <section className="free-reader-banner">
        <div>
          <h2>Pride and Prejudice</h2>
          <p>Jane Austen · Bahasa Inggris · 61 bab lengkap, gratis dibaca di browser</p>
          {freeStats.started && (
            <div className="shelf-progress free-reader-progress">
              {freeStats.percent !== null && (
                <Progress
                  value={freeStats.percent}
                  aria-label="Progres membaca Pride and Prejudice"
                />
              )}
              <div className="shelf-progress-meta">
                <span>
                  {freeStats.percent !== null
                    ? `${freeStats.percent}% dibaca (Hal. ${freeStats.page + 1} / ${freeStats.total})`
                    : `Halaman ${freeStats.page + 1}`}
                </span>
                <span>
                  {freeStats.bookmarkCount} bookmark · {freeStats.noteCount} catatan
                </span>
              </div>
            </div>
          )}
        </div>
        <Go href={`/baca/${FREE}`}>
          {freeStats.page > 0
            ? `Lanjutkan membaca (Hal. ${freeStats.page + 1})`
            : "Baca sekarang"}
        </Go>
      </section>
      <div className="section-head">
        <h2>E-book milikmu</h2>
        <Input
          className="shelf-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Cari di rak digital"
          placeholder="Cari judul di rak"
        />
      </div>
      {!state.session ? (
        <Blank
          title="Masuk untuk membuka koleksimu"
          text="Masuk agar koleksi e-book, progres baca, bookmark, dan catatan tersinkron lintas perangkat. Bacaan klasik gratis tetap bisa dibaca tanpa masuk."
          href="/masuk?next=/rak-digital"
          cta="Masuk"
        />
      ) : shelfSlugs.length ? (
        <>
          <div className="shelf-grid">
            {shelfSlugs
              .map((slug) => books.find((b) => b.slug === slug))
              .filter(
                (b) => b && b.title.toLowerCase().includes(q.toLowerCase()),
              )
              .map((b) => {
                const stats = getStats(b!.slug);
                return (
                  <article className="panel" key={b!.slug}>
                    <Cover book={b!} />
                    <h3>{b!.title}</h3>
                    <p className="muted">{b!.author}</p>
                    <span className="small-tag">
                      {owned.includes(b!.slug)
                        ? "Koleksi terverifikasi"
                        : "Pratinjau admin"}
                    </span>
                    {stats.started && (
                      <div className="shelf-progress">
                        {stats.percent !== null && (
                          <Progress
                            value={stats.percent}
                            aria-label={`Progres membaca ${b!.title}`}
                          />
                        )}
                        <div className="shelf-progress-meta">
                          <span>
                            {stats.percent !== null
                              ? `${stats.percent}% · Hal. ${stats.page + 1}`
                              : `Halaman ${stats.page + 1}`}
                          </span>
                          <span>
                            {stats.bookmarkCount} bm · {stats.noteCount} cat.
                          </span>
                        </div>
                      </div>
                    )}
                    <Go href={`/baca/${b!.slug}`}>
                      {stats.page > 0
                        ? `Lanjutkan membaca (Hal. ${stats.page + 1})`
                        : "Mulai membaca"}
                    </Go>
                  </article>
                );
              })}
          </div>
          {!shelfSlugs.some((slug) =>
            books
              .find((b) => b.slug === slug)
              ?.title.toLowerCase()
              .includes(q.toLowerCase()),
          ) && (
            <p className="notice">
              Tidak ada judul yang cocok. Coba kata pencarian lain.
            </p>
          )}
        </>
      ) : (
        <Blank
          title="Belum ada e-book di rakmu"
          text="E-book yang tersedia dengan naskah digital dapat dibeli melalui pembayaran online Xendit. Sementara itu, nikmati Pride and Prejudice gratis."
          href="/katalog?format=ebook"
          cta="Jelajahi e-book"
        />
      )}
    </div>
  );
}

export function Reader({ slug }: { slug: string }) {
  const { state, saveReaderProgress, books, isAdmin } = useStore();
  const book = books.find((b) => b.slug === slug);
  const owns = state.orders.some(
    (o) =>
      o.email === state.session &&
      isPaid(o) &&
      o.lines.some((l) => l.slug === slug && l.format === "ebook"),
  );
  const canAccessPrivate = Boolean(
    slug !== FREE && book?.readable && (owns || isAdmin),
  );
  const key = `${state.session || "guest"}:${slug}`;
  const [pages, setPages] = useState<{ chapter: string; text: string }[]>([]);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [size, setSize] = useState(19);
  const [theme, setTheme] = useState<ReaderTheme>("light");
  const [lineSpacing, setLineSpacing] = useState<ReaderSpacing>("normal");
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("navigasi");
  const [q, setQ] = useState("");
  const [jumpValue, setJumpValue] = useState("");
  const [noteQuote, setNoteQuote] = useState("");
  const [noteBody, setNoteBody] = useState("");

  const page = state.progress[key] || 0;
  const bookmarks = useMemo(
    () => state.bookmarks[key] || [],
    [state.bookmarks, key],
  );
  const notes = useMemo(() => state.notes[key] || [], [state.notes, key]);

  useEffect(() => {
    const saved = loadReaderPrefs();
    queueMicrotask(() => {
      setSize(saved.size);
      setTheme(saved.theme);
      setLineSpacing(saved.lineSpacing);
      setPrefsLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!prefsLoaded) return;
    saveReaderPrefs({ size, theme, lineSpacing });
  }, [prefsLoaded, size, theme, lineSpacing]);

  useEffect(() => {
    const ctrl = new AbortController();
    if (slug === FREE) {
      fetch("/reader/pride-and-prejudice.json", { signal: ctrl.signal })
        .then((r) => {
          if (!r.ok) throw Error("Bacaan tidak dapat dimuat.");
          return r.json();
        })
        .then((data) =>
          setPages(
            data.map((p: { chapter: string; text: string }) => ({
              ...p,
              text: cleanReaderText(p.text),
            })),
          ),
        )
        .catch((e) => {
          if (e.name !== "AbortError")
            setError("Bacaan tidak dapat dimuat. Coba lagi.");
        });
      return () => ctrl.abort();
    }
    if (!canAccessPrivate) return;
    getSupabaseBrowserClient()
      .auth.getSession()
      .then(({ data }) => {
        if (!data.session) throw Error("Silakan masuk untuk membaca e-book ini.");
        return fetch(`/api/reader/${encodeURIComponent(slug)}`, {
          signal: ctrl.signal,
          headers: { Authorization: `Bearer ${data.session.access_token}` },
        });
      })
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw Error(body.error || "Naskah tidak dapat dimuat.");
        setPages(body.pages || []);
      })
      .catch((e) => {
        if (e.name !== "AbortError")
          setError(e instanceof Error ? e.message : "Naskah tidak dapat dimuat.");
      });
    return () => ctrl.abort();
  }, [slug, retry, canAccessPrivate]);

  const current = pages.length ? Math.min(page, pages.length - 1) : 0;

  useEffect(() => {
    if (!pages.length) return;
    if (state.totalPages[key] !== pages.length) {
      saveReaderProgress(slug, current, bookmarks, notes, pages.length);
    }
  }, [pages.length, state.totalPages, key, slug, current, bookmarks, notes, saveReaderProgress]);

  const goto = useCallback(
    (n: number) => {
      if (!pages.length) return;
      const clamped = Math.max(0, Math.min(pages.length - 1, n));
      saveReaderProgress(slug, clamped, bookmarks, notes, pages.length);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [pages.length, saveReaderProgress, slug, bookmarks, notes],
  );

  const toggleBookmark = useCallback(() => {
    if (!pages.length) return;
    const nextBookmarks = bookmarks.includes(current)
      ? bookmarks.filter((n) => n !== current)
      : [...bookmarks, current];
    saveReaderProgress(slug, current, nextBookmarks, notes, pages.length);
  }, [pages.length, bookmarks, current, saveReaderProgress, slug, notes]);

  const minutesLeft = useMemo(
    () => (pages.length ? estimateReadingMinutes(pages, current) : 0),
    [pages, current],
  );

  useEffect(() => {
    if (!pages.length) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft" && current > 0) {
        e.preventDefault();
        goto(current - 1);
      } else if (e.key === "ArrowRight" && current < pages.length - 1) {
        e.preventDefault();
        goto(current + 1);
      } else if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        toggleBookmark();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        setFocusMode((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pages.length, current, goto, toggleBookmark]);

  if (slug !== FREE && !canAccessPrivate) {
    return (
      <div className="wrap">
        <Crumbs
          items={[
            ["Rak digital", "/rak-digital"],
            [book?.title || "Akses buku", ""],
          ]}
        />
        <Blank
          title={
            owns
              ? `${book?.title || "Buku"}: naskah belum tersedia`
              : "E-book belum ada di rakmu"
          }
          text={
            owns
              ? "Pembelian digital tercatat, namun naskah teks belum diunggah oleh pengelola. Hubungi CS atau coba reader gratis Pride and Prejudice."
              : "Beli e-book yang tersedia di katalog atau nikmati Pride and Prejudice gratis melalui reader."
          }
          href={owns ? `/baca/${FREE}` : "/katalog?format=ebook"}
          cta={owns ? "Coba reader klasik" : "Jelajahi e-book"}
        />
      </div>
    );
  }

  if (error)
    return (
      <div className="wrap panel">
        <p role="alert">{error}</p>
        <Button
          onClick={() => {
            setError("");
            setRetry((v) => v + 1);
          }}
        >
          Coba lagi
        </Button>
      </div>
    );
  if (!pages.length)
    return (
      <div className="wrap loading-state" role="status">
        Membuka bacaan…
      </div>
    );

  const bookTitle = slug === FREE ? "Pride and Prejudice" : book?.title || slug;
  const bookAuthor = slug === FREE ? "Jane Austen" : book?.author || "";

  const chapters = pages
    .map((p, i) => ({ title: p.chapter, index: i }))
    .filter((p, i) => i === 0 || pages[i - 1].chapter !== p.title);
  const matches =
    q.trim().length >= 3
      ? pages
          .map((p, i) => ({ p, i }))
          .filter(({ p }) => p.text.toLowerCase().includes(q.toLowerCase()))
      : [];

  const addNote = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanedBody = noteBody.trim().replace(/\s*\u2014\s*/g, ", ");
    const cleanedQuote = noteQuote.trim().replace(/\s*\u2014\s*/g, ", ");
    if (!cleanedBody) return;
    const entry: ReaderNote = {
      id: uid(),
      page: current,
      chapter: pages[current].chapter,
      ...(cleanedQuote ? { quote: cleanedQuote.slice(0, 300) } : {}),
      body: cleanedBody.slice(0, 600),
      createdAt: new Date().toISOString(),
    };
    const nextNotes = [entry, ...notes].slice(0, 200);
    saveReaderProgress(slug, current, bookmarks, nextNotes, pages.length);
    setNoteBody("");
    setNoteQuote("");
    toast.success(`Catatan disimpan pada halaman ${current + 1}.`);
  };

  const deleteNote = (id: string) => {
    const nextNotes = notes.filter((item) => item.id !== id);
    saveReaderProgress(slug, current, bookmarks, nextNotes, pages.length);
    toast.success("Catatan dihapus.");
  };

  const copyNote = async (item: ReaderNote) => {
    const excerptPart = item.quote ? `"${item.quote}" ` : "";
    const text = `${excerptPart}${item.body} (${bookTitle}, ${bookAuthor}, Hal. ${item.page + 1})`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Catatan disalin ke clipboard.");
    } catch {
      toast.info("Tidak dapat menyalin otomatis. Pilih teks catatan secara manual.");
    }
  };

  return (
    <div
      className={`reader reader-${theme} reader-lh-${lineSpacing}${focusMode ? " reader-focus" : ""}`}
    >
      <div className="reader-top wrap">
        <Link href="/rak-digital" className="text-link">
          <ArrowLeft size={17} aria-hidden="true" /> Rak digital
        </Link>
        <div>
          <strong>{bookTitle}</strong>
          <small>{bookAuthor}</small>
        </div>
        <div className="reader-top-actions">
          <button
            type="button"
            className={`reader-focus-btn${focusMode ? " active" : ""}`}
            aria-pressed={focusMode}
            onClick={() => setFocusMode((v) => !v)}
          >
            {focusMode ? (
              <>
                <Minimize2 size={15} aria-hidden="true" /> Keluar mode fokus
              </>
            ) : (
              <>
                <Maximize2 size={15} aria-hidden="true" /> Mode fokus
              </>
            )}
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Simpan bookmark"
            aria-pressed={bookmarks.includes(current)}
            onClick={toggleBookmark}
          >
            <Bookmark
              aria-hidden="true"
              fill={bookmarks.includes(current) ? "currentColor" : "none"}
            />
          </button>
        </div>
      </div>
      <div className="reader-layout wrap">
        <aside>
          <div className="reader-tabs" role="tablist" aria-label="Panel alat baca">
            {(
              [
                ["navigasi", "Navigasi"],
                ["bookmark", `Bookmark (${bookmarks.length})`],
                ["catatan", `Catatan (${notes.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`reader-tab-${id}`}
                aria-selected={sidebarTab === id}
                aria-controls={`reader-panel-${id}`}
                className="reader-tab"
                onClick={() => setSidebarTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {sidebarTab === "navigasi" && (
            <div
              id="reader-panel-navigasi"
              role="tabpanel"
              aria-labelledby="reader-tab-navigasi"
              className="reader-tab-panel"
            >
              <label>
                Daftar isi
                <Pick
                  label="Daftar isi"
                  value={String(
                    chapters.filter((c) => c.index <= current).at(-1)?.index || 0,
                  )}
                  onChange={(v) => goto(Number(v))}
                  options={chapters.map((c) => [String(c.index), c.title])}
                />
              </label>
              <label>
                Ukuran huruf
                <div className="button-row">
                  <Button
                    variant="outline"
                    aria-label="Perkecil huruf"
                    disabled={size <= 16}
                    onClick={() => setSize((s) => s - 1)}
                  >
                    A−
                  </Button>
                  <span>{size}px</span>
                  <Button
                    variant="outline"
                    aria-label="Perbesar huruf"
                    disabled={size >= 28}
                    onClick={() => setSize((s) => s + 1)}
                  >
                    A+
                  </Button>
                </div>
              </label>
              <label>
                Spasi baris
                <div
                  className="reader-spacing-group"
                  role="group"
                  aria-label="Pilih spasi baris"
                >
                  {(
                    [
                      ["compact", "Rapat"],
                      ["normal", "Nyaman"],
                      ["relaxed", "Lega"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`reader-spacing-btn${lineSpacing === val ? " active" : ""}`}
                      aria-pressed={lineSpacing === val}
                      onClick={() => setLineSpacing(val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </label>
              <label>
                Tema baca
                <Pick
                  value={theme}
                  onChange={(v) => setTheme(v as ReaderTheme)}
                  label="Tema baca"
                  options={[
                    ["light", "Putih"],
                    ["paper", "Kertas"],
                    ["dark", "Malam"],
                  ]}
                />
              </label>
              <label>
                Cari dalam buku
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Minimal 3 karakter"
                />
              </label>
              <form
                className="reader-jump"
                onSubmit={(e) => {
                  e.preventDefault();
                  const target = Number(jumpValue);
                  if (
                    Number.isInteger(target) &&
                    target >= 1 &&
                    target <= pages.length
                  ) {
                    goto(target - 1);
                    setJumpValue("");
                  }
                }}
              >
                <label>
                  Lompat ke halaman (1–{pages.length})
                  <div className="button-row" style={{ marginTop: 6 }}>
                    <Input
                      type="number"
                      min={1}
                      max={pages.length}
                      value={jumpValue}
                      onChange={(e) => setJumpValue(e.target.value)}
                      placeholder={`Hal. ${current + 1}`}
                      aria-label="Lompat ke halaman"
                    />
                    <Button type="submit" variant="outline" size="sm">
                      Buka
                    </Button>
                  </div>
                </label>
              </form>
              {q.length >= 3 && (
                <div className="reader-results">
                  <p>{matches.length} halaman cocok</p>
                  {matches.slice(0, 20).map(({ p, i }) => (
                    <button type="button" key={i} onClick={() => goto(i)}>
                      {p.chapter} · Hal. {i + 1}
                    </button>
                  ))}
                </div>
              )}
              <a
                className="source-link"
                href={
                  slug === FREE
                    ? "https://www.gutenberg.org/ebooks/1342"
                    : book?.source
                }
                target="_blank"
                rel="noreferrer"
              >
                Sumber bacaan
              </a>
              {slug === FREE && (
                <a
                  className="source-link"
                  href="/reader/pride-and-prejudice.txt"
                  download
                >
                  Unduh teks & lisensi
                </a>
              )}
            </div>
          )}

          {sidebarTab === "bookmark" && (
            <div
              id="reader-panel-bookmark"
              role="tabpanel"
              aria-labelledby="reader-tab-bookmark"
              className="reader-tab-panel"
            >
              <h3>Bookmark ({bookmarks.length})</h3>
              {bookmarks.length ? (
                [...bookmarks]
                  .sort((a, b) => a - b)
                  .map((n) => (
                    <button
                      type="button"
                      className="bookmark-link"
                      onClick={() => goto(n)}
                      key={n}
                    >
                      Halaman {n + 1}
                      <Bookmark size={14} aria-hidden="true" />
                    </button>
                  ))
              ) : (
                <p className="muted small">
                  Tekan ikon bookmark atau tombol B untuk menyimpan halaman ini.
                </p>
              )}
            </div>
          )}

          {sidebarTab === "catatan" && (
            <div
              id="reader-panel-catatan"
              role="tabpanel"
              aria-labelledby="reader-tab-catatan"
              className="reader-tab-panel"
            >
              <form className="reader-notes-form" onSubmit={addNote}>
                <label>
                  Kutipan singkat (opsional)
                  <Input
                    value={noteQuote}
                    maxLength={300}
                    placeholder="Salin kalimat favorit dari halaman ini"
                    onChange={(e) => setNoteQuote(e.target.value)}
                  />
                </label>
                <label>
                  Catatan untuk Hal. {current + 1}
                  <textarea
                    required
                    minLength={1}
                    maxLength={600}
                    value={noteBody}
                    placeholder="Tulis catatan atau refleksi singkat Anda"
                    onChange={(e) => setNoteBody(e.target.value)}
                  />
                </label>
                <Button
                  type="submit"
                  size="sm"
                  disabled={!noteBody.trim()}
                >
                  Simpan catatan
                </Button>
              </form>
              {notes.length > 0 ? (
                <div className="reader-note-list">
                  {notes.map((item) => (
                    <article className="reader-note-card" key={item.id}>
                      <p className="muted small" style={{ marginBottom: 6 }}>
                        {item.chapter} · Hal. {item.page + 1}
                      </p>
                      {item.quote && (
                        <blockquote className="reader-note-quote">
                          &ldquo;{item.quote}&rdquo;
                        </blockquote>
                      )}
                      <p className="reader-note-body">{item.body}</p>
                      <div className="reader-note-actions">
                        <button
                          type="button"
                          className="text-link small"
                          onClick={() => goto(item.page)}
                        >
                          Buka Hal. {item.page + 1}
                        </button>
                        <button
                          type="button"
                          className="text-link small"
                          onClick={() => void copyNote(item)}
                        >
                          <Copy size={12} aria-hidden="true" /> Salin
                        </button>
                        <button
                          type="button"
                          className="text-link small"
                          onClick={() => deleteNote(item.id)}
                        >
                          <Trash2 size={12} aria-hidden="true" /> Hapus
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="muted small">
                  Belum ada catatan. Tambahkan catatan pada halaman yang sedang
                  Anda baca.
                </p>
              )}
            </div>
          )}
        </aside>
        <article className="reading-page" style={{ fontSize: size }}>
          <p className="reader-author">{bookAuthor}</p>
          <h1>{pages[current].chapter}</h1>
          {pages[current].text.split("\n\n").map((p, i) => (
            <p key={i}>
              {q.length >= 3
                ? p
                    .split(
                      new RegExp(
                        `(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
                        "ig",
                      ),
                    )
                    .map((part, j) =>
                      part.toLowerCase() === q.toLowerCase() ? (
                        <mark key={j}>{part}</mark>
                      ) : (
                        part
                      ),
                    )
                : p.split(/(_[^_\n]+_)/g).map((seg, j) =>
                    seg.length > 2 && seg.startsWith("_") && seg.endsWith("_") ? (
                      <em key={j}>{seg.slice(1, -1)}</em>
                    ) : (
                      seg
                    ),
                  )}
            </p>
          ))}
          <div className="reader-pager">
            <Button
              variant="outline"
              disabled={current === 0}
              onClick={() => goto(current - 1)}
            >
              <ArrowLeft size={16} aria-hidden="true" /> Sebelumnya
            </Button>
            <span>
              {current + 1} / {pages.length}
            </span>
            <Button
              disabled={current === pages.length - 1}
              onClick={() => goto(current + 1)}
            >
              Berikutnya <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
          <Progress
            value={Math.round(((current + 1) / pages.length) * 100)}
            aria-label="Progres membaca"
          />
          <p className="muted small center">
            {Math.round(((current + 1) / pages.length) * 100)}% dibaca ·{" "}
            <Clock
              size={12}
              aria-hidden="true"
              style={{ display: "inline", verticalAlign: "-1px" }}
            />{" "}
            ±{minutesLeft} menit tersisa ·{" "}
            {state.session
              ? "Tersinkron ke akun Anda"
              : "Tersimpan di perangkat ini"}{" "}
            · Pintasan: ← / → halaman, B bookmark, F fokus
          </p>
        </article>
      </div>
    </div>
  );
}
