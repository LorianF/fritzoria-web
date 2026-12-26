"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pause,
  Play,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import type { Book } from "@/lib/store/types";
import type { HeroShowcaseData } from "@/lib/store/reading-meta";
import { money } from "@/lib/store/logic";
import { Cover } from "./shared";
import { TiltBook } from "./tilt-book";

const SLIDE_INTERVAL_MS = 6000;
const SLIDE_LABELS = [
  "01 Sorotan",
  "02 Pilihan",
  "03 Reader Gratis",
  "04 Promo",
] as const;

export function HeroSlideshow({
  banner,
  liveCount,
  showcase,
  onPreview,
}: {
  banner: string;
  liveCount: number;
  showcase: HeroShowcaseData;
  onPreview: (book: Book) => void;
}) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    duration: 28,
  });
  const [activeIndex, setActiveIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focusedWithin, setFocusedWithin] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const syncIndex = useCallback(() => {
    if (!emblaApi) return;
    setActiveIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const init = window.setTimeout(syncIndex, 0);
    emblaApi.on("select", syncIndex);
    emblaApi.on("reInit", syncIndex);
    return () => {
      window.clearTimeout(init);
      emblaApi.off("select", syncIndex);
      emblaApi.off("reInit", syncIndex);
    };
  }, [emblaApi, syncIndex]);

  const isPlaying = !userPaused && !hovered && !focusedWithin && !reducedMotion;

  useEffect(() => {
    if (!emblaApi || !isPlaying) return;
    const timer = window.setInterval(() => {
      emblaApi.scrollNext();
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [emblaApi, isPlaying, activeIndex]);

  const {
    leadBook,
    leadQuote,
    curatedTrio,
    freeClassicExcerpt,
    activeVouchers,
    discountedBooks,
  } = showcase;

  const classicFirstPara =
    freeClassicExcerpt?.pages[0]?.split(/\n\s*\n/)[0] ||
    "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.";

  const leadDiscount =
    leadBook && leadBook.originalPrice > leadBook.price
      ? Math.round((1 - leadBook.price / leadBook.originalPrice) * 100)
      : 0;

  return (
    <section
      className="home-hero hero-slideshow"
      aria-roledescription="carousel"
      aria-label="Sorotan utama Fritzoria"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocusedWithin(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocusedWithin(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          emblaApi?.scrollPrev();
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          emblaApi?.scrollNext();
        }
      }}
    >
      <div className="wrap hero-stage-inner">
        <div className="embla__viewport hero-viewport" ref={emblaRef}>
          <div className="hero-track">
            {/* Slide 1: Sorotan Utama (holds sole <h1> on / and eager LCP local cover) */}
            <div
              className="hero-slide"
              role="group"
              aria-roledescription="slide"
              aria-label="Slide 1 dari 4: Sorotan utama"
            >
              <div className="hero-slide-grid">
                <div className="hero-copy">
                  {leadBook && (
                    <p className="hero-kicker">
                      {leadBook.category} · {leadBook.author}
                    </p>
                  )}
                  <h1>{banner}</h1>
                  <p className="hero-lead">
                    Buku fisik dari penerbit Indonesia dan terjemahan, ditambah
                    e-book yang bisa langsung dibuka di reader Fritzoria.
                  </p>
                  {leadQuote && (
                    <blockquote className="hero-quote">
                      &ldquo;{leadQuote}&rdquo;
                    </blockquote>
                  )}
                  <div className="button-row hero-actions">
                    <Link href="/katalog" className="hero-cta-primary">
                      Lihat katalog
                    </Link>
                    {leadBook && (
                      <button
                        type="button"
                        className="hero-cta-secondary"
                        onClick={() => onPreview(leadBook)}
                      >
                        <BookOpen size={16} aria-hidden="true" /> Intip cuplikan
                      </button>
                    )}
                    <Link
                      href="/baca/pride-and-prejudice"
                      className="hero-cta-link"
                    >
                      Baca klasik gratis
                    </Link>
                  </div>
                </div>
                <div className="hero-visual">
                  {leadBook && (
                    <div className="hero-lead-showcase">
                      <TiltBook className="hero-lead-tilt">
                        <Link
                          href={`/buku/${leadBook.slug}`}
                          className="hero-book-item hero-lead-card"
                          aria-label={`Lihat ${leadBook.title} oleh ${leadBook.author}`}
                        >
                          <div className="hero-book-frame">
                            <Cover book={leadBook} priority />
                          </div>
                        </Link>
                      </TiltBook>
                      <div className="hero-lead-caption">
                        <span className="hero-caption-label">
                          Sorotan edisi
                        </span>
                        <Link
                          href={`/buku/${leadBook.slug}`}
                          className="hero-caption-title"
                        >
                          {leadBook.title}
                        </Link>
                        <span className="hero-caption-author">
                          {leadBook.author}
                        </span>
                        <div className="hero-caption-price">
                          <strong>{money(leadBook.price)}</strong>
                          {leadDiscount > 0 && (
                            <span className="hero-discount-pill">
                              Hemat {leadDiscount}%
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Slide 2: Kurasi Pilihan Minggu Ini */}
            <div
              className="hero-slide"
              role="group"
              aria-roledescription="slide"
              aria-label="Slide 2 dari 4: Pilihan minggu ini"
            >
              <div className="hero-slide-grid">
                <div className="hero-copy">
                  <p className="hero-kicker">
                    Kurasi redaksi · {liveCount} judul di katalog
                  </p>
                  <h2 className="hero-slide-heading">
                    Pilihan rak minggu ini untuk berbagai suasana baca.
                  </h2>
                  <p className="hero-lead">
                    Tiga judul pilihan lintas genre dengan stok siap kirim dari
                    katalog aktif Fritzoria. Klik sampul untuk melihat sinopsis
                    dan estimasi waktu baca.
                  </p>
                  <div className="button-row hero-actions">
                    <Link
                      href="/katalog?koleksi=pilihan"
                      className="hero-cta-primary"
                    >
                      Jelajahi pilihan
                    </Link>
                    <Link href="/katalog?urut=baru" className="hero-cta-secondary">
                      Lihat buku terbaru
                    </Link>
                  </div>
                </div>
                <div className="hero-visual">
                  <div className="hero-shelf" aria-label="Tiga buku pilihan">
                    {curatedTrio.map((book) => (
                      <Link
                        href={`/buku/${book.slug}`}
                        key={book.slug}
                        className="hero-book-item"
                      >
                        <div className="hero-book-frame">
                          <Cover book={book} />
                        </div>
                        <strong className="hero-book-title">{book.title}</strong>
                        <span className="hero-book-author">{book.author}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Slide 3: Ruang Baca Klasik Gratis */}
            <div
              className="hero-slide"
              role="group"
              aria-roledescription="slide"
              aria-label="Slide 3 dari 4: Ruang baca klasik gratis"
            >
              <div className="hero-slide-grid">
                <div className="hero-copy">
                  <p className="hero-kicker">
                    Ruang baca digital · 61 bab lengkap gratis
                  </p>
                  <h2 className="hero-slide-heading">
                    Baca Pride and Prejudice langsung di browser.
                  </h2>
                  <p className="hero-lead">
                    Teks penuh karya Jane Austen tersedia tanpa perlu mendaftar.
                    Tersedia tema Putih, Kertas hangat, dan Gelap lengkap dengan
                    bookmark dan catatan margin.
                  </p>
                  <div className="button-row hero-actions">
                    <Link
                      href="/baca/pride-and-prejudice"
                      className="hero-cta-primary"
                    >
                      Mulai baca gratis
                    </Link>
                    <Link href="/rak-digital" className="hero-cta-secondary">
                      Buka rak digital
                    </Link>
                  </div>
                </div>
                <div className="hero-visual">
                  <div
                    className="hero-paper-preview"
                    aria-label="Pratinjau halaman pertama Pride and Prejudice"
                  >
                    <div className="hero-paper-head">
                      <span>Pride and Prejudice · Chapter 1</span>
                      <span>Jane Austen</span>
                    </div>
                    <p className="hero-paper-prose">{classicFirstPara}</p>
                    <div className="hero-paper-foot">
                      <span>Halaman 1 / 321</span>
                      <span>Mode Kertas</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Slide 4: Promo & Gratis Ongkir */}
            <div
              className="hero-slide"
              role="group"
              aria-roledescription="slide"
              aria-label="Slide 4 dari 4: Promo dan gratis ongkir"
            >
              <div className="hero-slide-grid">
                <div className="hero-copy">
                  <p className="hero-kicker">
                    Penawaran aktif · Gratis ongkir mulai Rp250.000
                  </p>
                  <h2 className="hero-slide-heading">
                    Voucher toko aktif dan judul harga hemat.
                  </h2>
                  <p className="hero-lead">
                    Terapkan kode voucher resmi saat checkout COD maupun
                    pembayaran online Xendit. Semua potongan diverifikasi
                    langsung di server.
                  </p>
                  {activeVouchers.length > 0 && (
                    <div className="hero-voucher-row" aria-label="Voucher aktif">
                      {activeVouchers.slice(0, 2).map((v) => (
                        <button
                          key={v.code}
                          type="button"
                          className="hero-voucher-btn"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(v.code);
                              toast.success(`Kode voucher ${v.code} disalin.`);
                            } catch {
                              toast.info(`Gunakan kode ${v.code} saat checkout.`);
                            }
                          }}
                        >
                          <Tag size={14} aria-hidden="true" />
                          <span>
                            <strong>{v.code}</strong> · Hemat {v.percent}%
                          </span>
                          <Copy size={13} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="button-row hero-actions">
                    <Link href="/promo" className="hero-cta-primary">
                      Lihat semua promo
                    </Link>
                    <Link href="/katalog" className="hero-cta-secondary">
                      Belanja katalog
                    </Link>
                  </div>
                </div>
                <div className="hero-visual">
                  <div
                    className="hero-shelf"
                    aria-label="Buku dengan harga promo"
                  >
                    {(discountedBooks.length ? discountedBooks : curatedTrio).map(
                      (book) => {
                        const pct =
                          book.originalPrice > book.price
                            ? Math.round(
                                (1 - book.price / book.originalPrice) * 100,
                              )
                            : 0;
                        return (
                          <Link
                            href={`/buku/${book.slug}`}
                            key={book.slug}
                            className="hero-book-item"
                          >
                            <div className="hero-book-frame">
                              <Cover book={book} />
                              {pct > 0 && (
                                <span className="discount">-{pct}%</span>
                              )}
                            </div>
                            <strong className="hero-book-title">
                              {book.title}
                            </strong>
                            <span className="hero-book-author">
                              {money(book.price)}
                            </span>
                          </Link>
                        );
                      },
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Accessible Slide Progress Tabs + Play/Pause + Prev/Next */}
        <div className="hero-controls">
          <div className="hero-tabs" role="tablist" aria-label="Pilih slide sorotan">
            {SLIDE_LABELS.map((label, idx) => {
              const active = activeIndex === idx;
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`hero-tab${active ? " active" : ""}`}
                  onClick={() => emblaApi?.scrollTo(idx)}
                >
                  <span className="hero-tab-label">{label}</span>
                  <span className="hero-tab-track" aria-hidden="true">
                    {active && (
                      <span
                        key={`${activeIndex}-${isPlaying ? "play" : "hold"}`}
                        className={`hero-tab-fill${isPlaying ? " running" : ""}`}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="hero-nav-actions">
            <button
              type="button"
              className="hero-icon-btn"
              aria-pressed={userPaused}
              aria-label={
                userPaused ? "Putar slideshow otomatis" : "Jeda slideshow otomatis"
              }
              title={userPaused ? "Putar slideshow" : "Jeda slideshow"}
              onClick={() => setUserPaused((p) => !p)}
            >
              {userPaused ? (
                <Play size={16} aria-hidden="true" />
              ) : (
                <Pause size={16} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="hero-icon-btn"
              aria-label="Slide sebelumnya"
              onClick={() => emblaApi?.scrollPrev()}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="hero-icon-btn"
              aria-label="Slide berikutnya"
              onClick={() => emblaApi?.scrollNext()}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
