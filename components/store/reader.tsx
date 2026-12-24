"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bookmark, ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useStore } from "./provider";
import { Button, Input, Go, PageHead, Blank, Cover, Pick, Crumbs } from "./shared";
import { cleanReaderText } from "@/lib/store/reader-text";
import { isPaid } from "@/lib/store/logic";
import { estimateReadingMinutes } from "@/lib/store/admin-analytics";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const FREE = "pride-and-prejudice";

export function DigitalShelf() {
  const { state, books, isAdmin } = useStore();
  const [q, setQ] = useState("");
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

  return (
    <div className="wrap">
      <Crumbs items={[["Rak digital", ""]]} />
      <PageHead
        title="Rak digital"
        description="Koleksi pembelian e-book tersinkron di akun Anda serta bacaan klasik gratis."
      />
      <section className="free-reader-banner">
        <div>
          <h2>Pride and Prejudice</h2>
          <p>Jane Austen · Bahasa Inggris · 61 bab lengkap, gratis dibaca di browser</p>
        </div>
        <Go href={`/baca/${FREE}`}>Baca sekarang</Go>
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
          text="Masuk agar koleksi e-book, progres baca, dan bookmark tersinkron lintas perangkat. Bacaan klasik gratis tetap bisa dibaca tanpa masuk."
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
              .map((b) => (
                <article className="panel" key={b!.slug}>
                  <Cover book={b!} />
                  <h3>{b!.title}</h3>
                  <p className="muted">{b!.author}</p>
                  <span className="small-tag">
                    {owned.includes(b!.slug)
                      ? "Koleksi terverifikasi"
                      : "Pratinjau admin"}
                  </span>
                  <Go href={`/baca/${b!.slug}`}>Buka reader</Go>
                </article>
              ))}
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
  const [theme, setTheme] = useState("light");
  const [q, setQ] = useState("");
  const [jumpValue, setJumpValue] = useState("");

  const page = state.progress[key] || 0;
  const bookmarks = useMemo(
    () => state.bookmarks[key] || [],
    [state.bookmarks, key],
  );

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

  const goto = useCallback(
    (n: number) => {
      if (!pages.length) return;
      const clamped = Math.max(0, Math.min(pages.length - 1, n));
      saveReaderProgress(slug, clamped, bookmarks);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [pages.length, saveReaderProgress, slug, bookmarks],
  );

  const current = pages.length ? Math.min(page, pages.length - 1) : 0;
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
      if (e.key === "ArrowLeft" && current > 0) {
        e.preventDefault();
        goto(current - 1);
      } else if (e.key === "ArrowRight" && current < pages.length - 1) {
        e.preventDefault();
        goto(current + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pages.length, current, goto]);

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

  const chapters = pages
    .map((p, i) => ({ title: p.chapter, index: i }))
    .filter((p, i) => i === 0 || pages[i - 1].chapter !== p.title);
  const matches =
    q.trim().length >= 3
      ? pages
          .map((p, i) => ({ p, i }))
          .filter(({ p }) => p.text.toLowerCase().includes(q.toLowerCase()))
      : [];

  return (
    <div className={`reader reader-${theme}`}>
      <div className="reader-top wrap">
        <Link href="/rak-digital" className="text-link">
          <ArrowLeft size={17} /> Rak digital
        </Link>
        <div>
          <strong>{slug === FREE ? "Pride and Prejudice" : book?.title}</strong>
          <small>{slug === FREE ? "Jane Austen" : book?.author}</small>
        </div>
        <button
          className="icon-button"
          aria-label="Simpan bookmark"
          aria-pressed={bookmarks.includes(current)}
          onClick={() => {
            const nextBookmarks = bookmarks.includes(current)
              ? bookmarks.filter((n) => n !== current)
              : [...bookmarks, current];
            saveReaderProgress(slug, current, nextBookmarks);
          }}
        >
          <Bookmark
            fill={bookmarks.includes(current) ? "currentColor" : "none"}
          />
        </button>
      </div>
      <div className="reader-layout wrap">
        <aside>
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
            Tema baca
            <Pick
              value={theme}
              onChange={setTheme}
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
              if (Number.isInteger(target) && target >= 1 && target <= pages.length) {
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
                <button key={i} onClick={() => goto(i)}>
                  {p.chapter} · Hal. {i + 1}
                </button>
              ))}
            </div>
          )}
          <h3>Bookmark ({bookmarks.length})</h3>
          {bookmarks.length ? (
            [...bookmarks]
              .sort((a, b) => a - b)
              .map((n) => (
                <button
                  className="bookmark-link"
                  onClick={() => goto(n)}
                  key={n}
                >
                  Halaman {n + 1}
                  <Bookmark size={14} />
                </button>
              ))
          ) : (
            <p className="muted small">
              Tekan ikon bookmark untuk menyimpan halaman.
            </p>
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
            Sumber bacaan ↗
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
        </aside>
        <article className="reading-page" style={{ fontSize: size }}>
          <p className="eyebrow">
            {slug === FREE ? "JANE AUSTEN" : book?.author}
          </p>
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
              <ArrowLeft size={16} /> Sebelumnya
            </Button>
            <span>
              {current + 1} / {pages.length}
            </span>
            <Button
              disabled={current === pages.length - 1}
              onClick={() => goto(current + 1)}
            >
              Berikutnya <ArrowRight size={16} />
            </Button>
          </div>
          <Progress
            value={Math.round(((current + 1) / pages.length) * 100)}
            aria-label="Progres membaca"
          />
          <p className="muted small center">
            {Math.round(((current + 1) / pages.length) * 100)}% dibaca ·{" "}
            <Clock size={12} style={{ display: "inline", verticalAlign: "-1px" }} />{" "}
            ±{minutesLeft} menit tersisa ·{" "}
            {state.session
              ? "Tersinkron ke akun Anda"
              : "Tersimpan di perangkat ini"}{" "}
            · Gunakan tombol ← / → di keyboard
          </p>
        </article>
      </div>
    </div>
  );
}
