"use client";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Search,
  Heart,
  ShoppingBag,
  UserRound,
  Menu,
  ChevronRight,
  BookOpen,
  Star,
  ShieldCheck,
  Check,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
  SheetHeader,
  SheetDescription,
  SheetClose,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Empty } from "@/components/ui/empty";
import { useStore } from "./provider";
import { ReadingBadge } from "./reading-badge";
import { CartDrawer } from "./cart-drawer";
import { BackToTop } from "./back-to-top";
import { ScrollProgress } from "./scroll-progress";
import { SocialLinks, WhatsAppIcon } from "./social-links";
import { money, ratingFor, isEbookPurchasable } from "@/lib/store/logic";
import {
  buildGeneralWhatsAppUrl,
  formatWhatsAppDisplay,
} from "@/lib/store/contact";
import { getReadingEstimate } from "@/lib/store/reading-meta";
import type { Book, Format } from "@/lib/store/types";
export { Button, Input };
export const nav = [
  ["Katalog", "/katalog"],
  ["Pilihan", "/katalog?koleksi=pilihan"],
  ["Baru", "/katalog?urut=baru"],
  ["E-book", "/katalog?format=ebook"],
  ["Preorder", "/katalog?koleksi=preorder"],
  ["Promo", "/promo"],
  ["Rak digital", "/rak-digital"],
];
export function Pick({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  label: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="pick">
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, t]) => (
          <SelectItem key={v} value={v}>
            {t}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function Go({
  href,
  children,
  outline = false,
  className = "",
}: {
  href: string;
  children: ReactNode;
  outline?: boolean;
  className?: string;
}) {
  return (
    <Button
      asChild
      variant={outline ? "outline" : "default"}
      className={className}
    >
      <Link href={href}>{children}</Link>
    </Button>
  );
}
export function Blank({
  title,
  text,
  href = "/katalog",
  cta = "Lihat katalog",
  pageTitle = false,
}: {
  title: string;
  text: string;
  href?: string;
  cta?: string;
  pageTitle?: boolean;
}) {
  const Heading = pageTitle ? "h1" : "h2";
  return (
    <Empty className="blank">
      <Heading>{title}</Heading>
      <p>{text}</p>
      <Go href={href}>{cta}</Go>
    </Empty>
  );
}
export function LoadingState({ title = "Menyiapkan halaman", rows = 3 }: { title?: string; rows?: number }) {
  return (
    <div className="wrap loading-shell" role="status" aria-live="polite">
      <div className="loading-shell-head"><span /><div><i /><i /></div></div>
      <div className="loading-shell-grid">
        {Array.from({ length: rows }, (_, index) => <span key={index} />)}
      </div>
      <p>{title}…</p>
    </div>
  );
}
export function PageHead({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}
export function CheckoutProgress({ current }: { current: number }) {
  const steps = ["Keranjang", "Pengiriman", "Pembayaran", "Selesai"];
  return (
    <ol className="checkout-progress" aria-label="Tahapan checkout">
      {steps.map((label, index) => {
        const step = index + 1;
        const complete = step < current;
        const active = step === current;
        return (
          <li
            key={label}
            className={complete ? "complete" : active ? "current" : ""}
            aria-current={active ? "step" : undefined}
          >
            <span aria-hidden="true">
              {complete ? <Check size={14} strokeWidth={2.5} /> : step}
            </span>
            <strong>{label}</strong>
          </li>
        );
      })}
    </ol>
  );
}
export function Crumbs({ items }: { items: [string, string][] }) {
  return (
    <nav aria-label="Breadcrumb" className="crumbs">
      <Link href="/">Beranda</Link>
      {items.map(([label, href], i) => (
        <span key={i}>
          <ChevronRight size={13} />
          {href ? <Link href={href}>{label}</Link> : <span>{label}</span>}
        </span>
      ))}
    </nav>
  );
}
export function Cover({
  book,
  className = "",
  priority = false,
}: {
  book: { title: string; cover: string };
  className?: string;
  priority?: boolean;
}) {
  const [fail, setFail] = useState(false);
  return fail ? (
    <div className={`cover-fallback ${className}`}>
      <BookOpen aria-hidden="true" />
      <span>Sampul {book.title} tidak dapat dimuat</span>
      <button type="button" onClick={() => setFail(false)}>Coba lagi</button>
    </div>
  ) : (
    <Image
      loading={priority ? "eager" : "lazy"}
      decoding={priority ? "sync" : "async"}
      fetchPriority={priority ? "high" : undefined}
      src={book.cover}
      alt={`Sampul ${book.title}`}
      width={300}
      height={450}
      unoptimized={!book.cover.startsWith("/") || book.cover.startsWith("//")}
      className={className}
      style={{ aspectRatio: "2 / 3", objectFit: "cover", objectPosition: "center" }}
      onError={() => setFail(true)}
    />
  );
}
export function Card({
  book,
  format = "fisik",
}: {
  book: Book;
  format?: Format;
}) {
  const { state, wish, add, openPreview } = useStore();
  const r = ratingFor(book.slug, state.reviews);
  const ebook = format === "ebook";
  const price = ebook ? (book.ebookPrice ?? book.price) : book.price;
  const discount =
    !ebook && book.originalPrice > book.price
      ? Math.round((1 - book.price / book.originalPrice) * 100)
      : 0;
  const saved = state.wish.includes(book.slug);
  return (
    <article className="book-card">
      <div className="cover-surface">
        <Link href={`/buku/${book.slug}`} className="cover-link">
          <Cover book={book} />
        </Link>
        {discount > 0 && <span className="discount">-{discount}%</span>}
        <button
          type="button"
          className={`save-book ${saved ? "saved" : ""}`}
          aria-label={`${saved ? "Hapus" : "Simpan"} ${book.title} ${saved ? "dari" : "ke"} wishlist`}
          aria-pressed={saved}
          onClick={() => wish(book.slug)}
        >
          <Heart
            size={16}
            aria-hidden="true"
            fill={saved ? "currentColor" : "none"}
          />
        </button>
      </div>
      <Link className="book-title" href={`/buku/${book.slug}`}>
        {book.title}
      </Link>
      <Link
        className="book-author"
        href={`/penulis/${encodeURIComponent(book.author)}`}
      >
        {book.author}
      </Link>
      {r.count > 0 && (
        <div className="book-rating">
          <Star size={13} aria-hidden="true" fill="currentColor" />
          <span>{r.rating.toFixed(1)} ({r.count})</span>
        </div>
      )}
      <ReadingBadge book={book} compact />
      <div className="price-row">
        {ebook && !isEbookPurchasable(book) ? (
          <span className="price">
            {!book.preorder && book.stock > 0
              ? `Fisik ${money(book.price)}`
              : "E-book belum tersedia"}
          </span>
        ) : (
          <>
            <span className="price">{money(price)}</span>
            {discount > 0 && (
              <s className="old-price">{money(book.originalPrice)}</s>
            )}
          </>
        )}
      </div>
      {!ebook && book.stock === 0 && (
        <p className="card-state">Stok habis</p>
      )}
      {ebook && !isEbookPurchasable(book) && (
        <p className="card-state">Naskah e-book belum tersedia</p>
      )}
      {book.preorder && (
        <p className="card-state">Preorder</p>
      )}
      <div className="card-actions">
        {ebook && !isEbookPurchasable(book) && !book.preorder && book.stock > 0 ? (
          <Button asChild variant="outline" className="card-add">
            <Link href={`/buku/${book.slug}`}>Lihat edisi fisik</Link>
          </Button>
        ) : (
          <Button
            variant="outline"
            className="card-add"
            disabled={
              (ebook && !isEbookPurchasable(book)) ||
              book.preorder ||
              (!ebook && !book.stock)
            }
            onClick={() => add(book.slug, format)}
          >
            {ebook
              ? isEbookPurchasable(book)
                ? "Tambah e-book"
                : "E-book belum tersedia"
              : book.preorder
                ? "Preorder belum dibuka"
                : book.stock === 0
                  ? "Stok habis"
                  : "Tambah ke keranjang"}
          </Button>
        )}
        <button
          type="button"
          className="card-preview-btn"
          aria-label={`Intip cuplikan ${book.title}`}
          title="Baca cuplikan halaman pertama"
          onClick={() => openPreview(book)}
        >
          <BookOpen size={15} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
export function Grid({ books, format }: { books: Book[]; format?: Format }) {
  return (
    <div className="books-grid">
      {books.map((b) => (
        <Card key={b.slug} book={b} format={format} />
      ))}
    </div>
  );
}
export function Collection({
  title,
  subtitle,
  books,
  href,
}: {
  title: string;
  subtitle?: string;
  books: Book[];
  href: string;
}) {
  if (!books.length) return null;
  return (
    <section className="collection">
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="section-sub">{subtitle}</p>}
        </div>
        <Link href={href} className="text-link">
          Lihat semua
        </Link>
      </div>
      <Grid books={books.slice(0, 6)} />
    </section>
  );
}
const RECENT_SEARCH_KEY = "fritzoria-recent-searches";

function DesktopNavLinks({ path }: { path: string }) {
  const params = useSearchParams();
  const koleksi = params.get("koleksi") || "";
  const urut = params.get("urut") || "";
  const format = params.get("format") || "";
  const hasPreset =
    path === "/katalog" &&
    (koleksi === "pilihan" ||
      koleksi === "preorder" ||
      urut === "baru" ||
      format === "ebook");

  const isNavActive = (href: string) => {
    if (href === "/katalog") return path === "/katalog" && !hasPreset;
    if (!href.includes("?")) return path === href;
    const [base, query] = href.split("?");
    if (path !== base) return false;
    const expected = new URLSearchParams(query);
    for (const [key, val] of expected.entries()) {
      if (params.get(key) !== val) return false;
    }
    return true;
  };

  return (
    <nav className="desktop-nav wrap" aria-label="Navigasi utama">
      {nav.map(([label, href]) => (
        <Link
          className={isNavActive(href) ? "active" : ""}
          key={href}
          href={href}
        >
          {label}
        </Link>
      ))}
      <Link className={path === "/lacak" ? "track active" : "track"} href="/lacak">
        Lacak pesanan
      </Link>
      <Link className={path === "/bantuan" ? "active" : ""} href="/bantuan">
        Bantuan
      </Link>
    </nav>
  );
}

function DesktopNavFallback({ path }: { path: string }) {
  return (
    <nav className="desktop-nav wrap" aria-label="Navigasi utama">
      {nav.map(([label, href]) => (
        <Link
          className={path === href ? "active" : ""}
          key={href}
          href={href}
        >
          {label}
        </Link>
      ))}
      <Link className={path === "/lacak" ? "track active" : "track"} href="/lacak">
        Lacak pesanan
      </Link>
      <Link href="/bantuan">Bantuan</Link>
    </nav>
  );
}

function readRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

function writeRecentSearches(list: string[]) {
  try {
    localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(list.slice(0, 5)));
  } catch {
    /* ignore storage quota error */
  }
}

export function Shell({ children }: { children: ReactNode }) {
  const { state, books, ready, isAdmin } = useStore();
  const router = useRouter();
  const path = usePathname();
  const isCheckout = path === "/checkout";
  const isCartOrCheckout = path === "/keranjang" || path === "/checkout";
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [scrolled, setScrolled] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const initialRecent = readRecentSearches();
    if (initialRecent.length) {
      queueMicrotask(() => setRecentSearches(initialRecent));
    }
  }, []);

  const saveRecentSearch = (term: string) => {
    const cleaned = term.trim();
    if (cleaned.length < 2) return;
    setRecentSearches((prev) => {
      const next = [
        cleaned,
        ...prev.filter((item) => item.toLowerCase() !== cleaned.toLowerCase()),
      ].slice(0, 5);
      writeRecentSearches(next);
      return next;
    });
  };

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      writeRecentSearches(next);
      return next;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    writeRecentSearches([]);
  };

  useEffect(() => {
    if (isCheckout) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.isContentEditable);
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setFocused(true);
      } else if (e.key === "Escape" && focused) {
        searchInputRef.current?.blur();
        setFocused(false);
        setActiveIndex(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isCheckout, focused]);
  const profile = state.profiles.find((p) => p.email === state.session);
  const recentViewed = state.seen
    .map((slug) => books.find((b) => b.slug === slug && !b.hidden))
    .filter((b): b is Book => Boolean(b))
    .slice(0, 4);
  const matches =
    q.trim().length > 1
      ? books
          .filter(
            (b) =>
              !b.hidden &&
              `${b.title} ${b.author} ${b.isbn || ""}`
                .toLowerCase()
                .includes(q.toLowerCase()),
          )
          .slice(0, 5)
      : [];
  const bookOptions = matches.length > 0 ? matches : q.trim().length === 0 ? recentViewed : [];
  const hasAllLink = matches.length > 0;
  const totalOptions = bookOptions.length + (hasAllLink ? 1 : 0);
  const showDropdown =
    focused &&
    (bookOptions.length > 0 || (q.trim().length === 0 && recentSearches.length > 0));
  const safeActiveIndex = activeIndex >= 0 && activeIndex < totalOptions ? activeIndex : -1;
  const activeOptionId =
    showDropdown && safeActiveIndex >= 0
      ? `header-search-opt-${safeActiveIndex}`
      : undefined;
  return (
    <>
      <a href="#main" className="skip-link">
        Langsung ke konten
      </a>
      <header
        className={`site-header${isCheckout ? " checkout-header" : ""}`}
        data-scrolled={scrolled ? "true" : undefined}
      >
        <div className="wrap main-header">
          {!isCheckout && <Sheet>
            <SheetTrigger asChild>
              <button
                type="button"
                className="mobile-menu"
                aria-label="Buka menu navigasi"
              >
                <Menu size={18} aria-hidden="true" />
                <span>Menu</span>
              </button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader>
                <SheetTitle>Fritzoria</SheetTitle>
                <SheetDescription>
                  Navigasi rak buku dan akun.
                </SheetDescription>
              </SheetHeader>
              <div className="mobile-links">
                {[
                  ...nav,
                  ["Lacak pesanan", "/lacak"],
                  ["Pesanan saya", "/pesanan"],
                  ["Wishlist", "/wishlist"],
                  ["Akun saya", "/akun"],
                  ["Bantuan", "/bantuan"],
                  ["Chat CS", "/kontak"],
                ].map(([label, href]) => (
                  <SheetClose asChild key={href}>
                    <Link href={href}>
                      {label}
                      <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                  </SheetClose>
                ))}
                {isAdmin && (
                  <SheetClose asChild>
                    <Link href="/admin">
                      Studio admin
                      <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                  </SheetClose>
                )}
                <a
                  href={buildGeneralWhatsAppUrl(state.settings.whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mobile-wa-link"
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <WhatsAppIcon size={16} /> Chat WhatsApp (
                    {formatWhatsAppDisplay(state.settings.whatsapp)})
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </a>
              </div>
            </SheetContent>
          </Sheet>}
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden="true">f.</span>
            <span>Fritzoria</span>
          </Link>
          {!isCheckout && <div className="search-wrap">
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = q.trim();
                saveRecentSearch(trimmed);
                setFocused(false);
                setActiveIndex(-1);
                router.push(`/katalog?q=${encodeURIComponent(trimmed)}`);
              }}
            >
              <Search size={17} aria-hidden="true" className="search-icon" />
              <input
                ref={searchInputRef}
                role="combobox"
                aria-expanded={showDropdown}
                aria-controls="header-search-listbox"
                aria-autocomplete="list"
                aria-activedescendant={activeOptionId}
                aria-label="Cari judul, penulis, atau ISBN"
                placeholder="Cari judul, penulis, atau ISBN"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActiveIndex(-1);
                }}
                onFocus={() => setFocused(true)}
                onBlur={() => setTimeout(() => {
                  setFocused(false);
                  setActiveIndex(-1);
                }, 150)}
                onKeyDown={(e) => {
                  if (!showDropdown || totalOptions === 0) return;
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIndex((prev) => (prev + 1) % totalOptions);
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIndex((prev) => (prev <= 0 ? totalOptions - 1 : prev - 1));
                  } else if (e.key === "Enter" && safeActiveIndex >= 0) {
                    e.preventDefault();
                    const trimmed = q.trim();
                    if (safeActiveIndex < bookOptions.length) {
                      const picked = bookOptions[safeActiveIndex];
                      if (trimmed) saveRecentSearch(trimmed);
                      setFocused(false);
                      setActiveIndex(-1);
                      router.push(`/buku/${picked.slug}`);
                    } else if (hasAllLink) {
                      saveRecentSearch(trimmed);
                      setFocused(false);
                      setActiveIndex(-1);
                      router.push(`/katalog?q=${encodeURIComponent(trimmed)}`);
                    }
                  } else if (e.key === "Escape") {
                    setFocused(false);
                    setActiveIndex(-1);
                  }
                }}
              />
              {q.length > 0 && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Hapus pencarian"
                  onClick={() => {
                    setQ("");
                    setActiveIndex(-1);
                    searchInputRef.current?.focus();
                  }}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
              <button type="submit" className="search-submit">
                Cari
              </button>
            </form>
            {showDropdown && (
              <div
                id="header-search-listbox"
                role="listbox"
                aria-label="Saran pencarian buku"
                className="search-results"
                onMouseDown={(e) => e.preventDefault()}
              >
                {q.trim().length === 0 && recentSearches.length > 0 && (
                  <div className="search-recent">
                    <div className="search-recent-head">
                      <p className="search-results-label">Pencarian terakhir</p>
                      <button
                        type="button"
                        className="text-link small"
                        onClick={clearRecentSearches}
                      >
                        Hapus riwayat
                      </button>
                    </div>
                    <div className="search-recent-chips">
                      {recentSearches.map((term) => (
                        <span className="search-recent-chip" key={term}>
                          <button
                            type="button"
                            className="search-recent-term"
                            onClick={() => {
                              setQ(term);
                              saveRecentSearch(term);
                              setFocused(false);
                              setActiveIndex(-1);
                              router.push(`/katalog?q=${encodeURIComponent(term)}`);
                            }}
                          >
                            {term}
                          </button>
                          <button
                            type="button"
                            className="search-recent-remove"
                            aria-label={`Hapus riwayat ${term}`}
                            onClick={() => removeRecentSearch(term)}
                          >
                            <X size={12} aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {q.trim().length === 0 && recentViewed.length > 0 && (
                  <p className="search-results-label">Baru dilihat</p>
                )}
                {bookOptions.map((b, idx) => {
                  const est = getReadingEstimate(b);
                  return (
                    <Link
                      key={b.slug}
                      id={`header-search-opt-${idx}`}
                      role="option"
                      aria-selected={safeActiveIndex === idx}
                      className="search-result-option"
                      href={`/buku/${b.slug}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        if (q.trim()) saveRecentSearch(q.trim());
                        setFocused(false);
                        setActiveIndex(-1);
                      }}
                    >
                      <Cover book={b} />
                      <span className="search-result-info">
                        <strong>{b.title}</strong>
                        <small>{b.author}</small>
                      </span>
                      <span className="search-result-meta">
                        <strong>{money(b.price)}</strong>
                        <small>{est.shortDuration}</small>
                      </span>
                    </Link>
                  );
                })}
                {hasAllLink && (
                  <Link
                    id={`header-search-opt-${bookOptions.length}`}
                    role="option"
                    aria-selected={safeActiveIndex === bookOptions.length}
                    href={`/katalog?q=${encodeURIComponent(q.trim())}`}
                    onMouseEnter={() => setActiveIndex(bookOptions.length)}
                    onClick={() => {
                      saveRecentSearch(q.trim());
                      setFocused(false);
                      setActiveIndex(-1);
                    }}
                    className="search-all-link search-result-option"
                  >
                    Lihat semua hasil untuk &ldquo;{q.trim()}&rdquo;
                  </Link>
                )}
              </div>
            )}
          </div>}
          {isCheckout && (
            <div className="checkout-header-note">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>
                Checkout aman
                <small>COD dan pembayaran online Xendit</small>
              </span>
            </div>
          )}
          <div className="header-actions">
            <Link
              href="/wishlist"
              className="icon-button"
              aria-label="Wishlist"
            >
              <Heart aria-hidden="true" />
              <span className="count">{state.wish.length || ""}</span>
            </Link>
            <Link href={profile ? "/akun" : "/masuk?next=/akun"} className="account-button" aria-label={profile ? "Akun saya" : "Masuk atau daftar"}>
              <UserRound aria-hidden="true" />
              <span>
                {profile ? profile.name.split(" ")[0] : "Masuk"}
              </span>
            </Link>
            {isAdmin && (
              <Link href="/admin" className="account-button admin-header-link" aria-label="Studio admin">
                <ShieldCheck aria-hidden="true" />
                <span>Studio</span>
              </Link>
            )}
            {isCartOrCheckout ? (
              <Link
                href="/keranjang"
                className="icon-button"
                aria-label="Keranjang"
              >
                <ShoppingBag aria-hidden="true" />
                <span className="count">
                  {state.cart.reduce((n, l) => n + l.qty, 0) || ""}
                </span>
              </Link>
            ) : (
              <CartDrawer />
            )}
          </div>
        </div>
        {!isCheckout && (
          <Suspense fallback={<DesktopNavFallback path={path} />}>
            <DesktopNavLinks path={path} />
          </Suspense>
        )}
        <ScrollProgress />
      </header>
      <main id="main" tabIndex={-1}>
        {ready ? (
          children
        ) : (
          <LoadingState title="Memuat rak buku Fritzoria" rows={4} />
        )}
      </main>
      <footer>
        <div className="wrap footer-top">
          <div className="footer-brand">
            <Link href="/" className="brand">
              <span className="brand-mark" aria-hidden="true">f.</span>
              <span>Fritzoria</span>
            </Link>
            <p>Toko buku fisik dan bacaan digital dengan pengiriman ke seluruh Indonesia.</p>
            <SocialLinks variant="footer" />
            <div className="footer-contact-meta">
              <a
                href={buildGeneralWhatsAppUrl(state.settings.whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp CS: {formatWhatsAppDisplay(state.settings.whatsapp)}
              </a>
              {state.settings.hours && <span>{state.settings.hours}</span>}
            </div>
          </div>
          {[
            [
              "Belanja",
              ["Semua buku", "/katalog"],
              ["E-book", "/katalog?format=ebook"],
              ["Penulis", "/penulis"],
              ["Promo & voucher", "/promo"],
              ["Rak digital", "/rak-digital"],
            ],
            [
              "Layanan",
              ["Lacak pesanan", "/lacak"],
              ["Pesanan saya", "/pesanan"],
              ["Pengiriman", "/pengiriman"],
              ["Pembayaran", "/pembayaran"],
              ["Pengembalian", "/pengembalian"],
              ["Pusat bantuan", "/bantuan"],
              ["Chat CS", "/kontak"],
            ],
          ].map((col, i) => (
            <div key={i}>
              <h3>{col[0] as string}</h3>
              {(col.slice(1) as string[][]).map(([t, h]) => (
                <Link key={h} href={h}>
                  {t}
                </Link>
              ))}
            </div>
          ))}
        </div>
        <div className="wrap footer-bottom">
          <span>© {new Date().getFullYear()} Fritzoria</span>
          <div>
            <Link href="/tentang">Tentang</Link>
            <Link href="/sumber">Sumber katalog</Link>
            <Link href="/privasi">Privasi</Link>
            <Link href="/syarat">Syarat</Link>
          </div>
        </div>
      </footer>
      <BackToTop />
    </>
  );
}
