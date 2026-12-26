"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Bookmark,
  Copy,
  Heart,
  Share2,
  Truck,
  Star,
  Minus,
  Plus,
  SlidersHorizontal,
  Grid2X2,
  List,
  ShoppingBag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
} from "@/components/ui/pagination";
import { useStore } from "./provider";
import {
  Grid,
  Cover,
  Collection,
  Go,
  Button,
  Input,
  Blank,
  LoadingState,
  PageHead,
  Crumbs,
  Pick,
} from "./shared";
import {
  money,
  ratingFor,
  unit,
  isPaid,
  isEbookPurchasable,
  isEbookComingSoon,
  estimateBookWeightGrams,
  estimateCartWeightGrams,
  estimateShippingZone,
  formatWeight,
  totals,
} from "@/lib/store/logic";
import type { Format, ReadingMoodId } from "@/lib/store/types";
import {
  READING_MOODS,
  buildHeroShowcaseData,
  filterCatalogByDuration,
  getBookMoods,
  getCategorySummaries,
  getCuratedBundleOffer,
  getPairedBooks,
  getReadingEstimate,
} from "@/lib/store/reading-meta";
import { ReadingBadge } from "./reading-badge";
import { MoodCurator } from "./mood-curator";
import { Reveal } from "./reveal";
import { HeroSlideshow } from "./hero-slideshow";
import { BookCarousel } from "./book-carousel";
import { TiltBook } from "./tilt-book";
import { ReaderPreviewSection } from "./reader-preview-card";
import { WhatsAppIcon } from "./social-links";
import {
  buildBookWhatsAppUrl,
  buildGeneralWhatsAppUrl,
  buildWishlistWhatsAppUrl,
  formatWhatsAppDisplay,
  formatWishlistShareText,
} from "@/lib/store/contact";
import {
  submitRemoteReview,
  subscribeRemoteNewsletter,
} from "@/lib/supabase/store-features";

const HOME_CATEGORIES = [
  "Novel Indonesia",
  "Sastra",
  "Pengembangan Diri",
  "Komik & Manga",
  "Anak",
  "Bisnis",
  "Teknologi",
  "Agama",
];

export function Home() {
  const { books, state, update, openPreview } = useStore();
  const [bulletinEmail, setBulletinEmail] = useState("");
  const [bulletinBusy, setBulletinBusy] = useState(false);
  const [bulletinStatus, setBulletinStatus] = useState<"" | "created" | "exists">("");
  const [bulletinError, setBulletinError] = useState("");
  const live = books.filter((b) => !b.hidden);
  const liveCategorySet = new Set(live.map((b) => b.category));
  const homeCategories = [
    ...HOME_CATEGORIES.filter((c) => liveCategorySet.has(c)),
    ...[...liveCategorySet]
      .filter((c) => !HOME_CATEGORIES.includes(c))
      .sort((a, b) => a.localeCompare(b, "id")),
  ];
  const categorySummaries = getCategorySummaries(
    live,
    homeCategories.length ? homeCategories : HOME_CATEGORIES,
  );
  const showcase = buildHeroShowcaseData(live, state.vouchers);
  const spotlight = showcase.spotlightBook;
  const heroSlugs = new Set<string>([
    ...(showcase.leadBook ? [showcase.leadBook.slug] : []),
    ...showcase.curatedTrio.map((b) => b.slug),
    ...(spotlight ? [spotlight.slug] : []),
  ]);
  const featuredPool = live.filter((b) => b.featured && !heroSlugs.has(b.slug));
  const curated = [
    ...featuredPool,
    ...live.filter((b) => !heroSlugs.has(b.slug) && !featuredPool.includes(b)),
  ].slice(0, 10);
  const curatedSlugs = new Set([...heroSlugs, ...curated.map((b) => b.slug)]);
  const newestPool = [...live]
    .sort((a, b) => b.added - a.added)
    .filter((b) => !curatedSlugs.has(b.slug));
  const newest = (
    newestPool.length >= 6 ? newestPool : [...live].sort((a, b) => b.added - a.added)
  ).slice(0, 10);
  const shownSlugs = new Set([...curatedSlugs, ...newest.map((b) => b.slug)]);
  const fictionPool = live.filter(
    (b) => /Novel|Sastra|Fiksi|Manga/.test(b.category) && !shownSlugs.has(b.slug),
  );
  const fiction = (
    fictionPool.length >= 6
      ? fictionPool
      : live.filter((b) => /Novel|Sastra|Fiksi|Manga/.test(b.category))
  ).slice(0, 10);
  const recentlyViewed = state.seen
    .map((slug) => live.find((b) => b.slug === slug))
    .filter((b): b is (typeof live)[number] => Boolean(b))
    .slice(0, 6);
  const authorGroups = [
    ...live.reduce((map, book) => {
      const list = map.get(book.author) || [];
      list.push(book);
      map.set(book.author, list);
      return map;
    }, new Map<string, (typeof live)[number][]>()),
  ]
    .map(([name, authorBooks]) => ({
      name,
      books: authorBooks,
      category: authorBooks[0]?.category || "",
    }))
    .sort(
      (a, b) =>
        b.books.length - a.books.length || a.name.localeCompare(b.name, "id"),
    )
    .slice(0, 4);

  return (
    <div className="home-bands">
      {/* Band 1: Full-bleed Deep Clothbound Navy Hero Slideshow */}
      <HeroSlideshow
        banner={state.banner}
        liveCount={live.length}
        showcase={showcase}
        onPreview={openPreview}
      />

      {/* Band 2 & 3: Crisp White Facts Strip, Visual Category Cards & Embla Curated Carousel */}
      <div className="wrap">
        <div className="home-facts" aria-label="Ringkasan layanan Fritzoria">
          <span>
            <strong>{live.length}</strong> judul terkurasi
          </span>
          <span>
            <strong>{homeCategories.length}</strong> kategori
          </span>
          <span>
            Gratis ongkir mulai <strong>Rp250.000</strong>
          </span>
          <span>COD & pembayaran online Xendit</span>
          <a
            href={buildGeneralWhatsAppUrl(state.settings.whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp CS {formatWhatsAppDisplay(state.settings.whatsapp)}
          </a>
        </div>

        <nav className="category-rail" aria-label="Kategori buku">
          {categorySummaries.map((item) => (
            <Link
              key={item.name}
              href={`/katalog?kategori=${encodeURIComponent(item.name)}`}
              className="category-card"
            >
              <span className="category-card-name">{item.name}</span>
              <span className="category-card-count">{item.count} judul</span>
            </Link>
          ))}
        </nav>

        <Reveal>
          <BookCarousel
            title="Pilihan minggu ini"
            subtitle="Geser untuk menelusuri bacaan pilihan redaksi"
            books={curated}
            href="/katalog?koleksi=pilihan"
          />
        </Reveal>
      </div>

      {/* Band 4: Full-bleed Deep Navy Editorial Spotlight Spread */}
      {spotlight && (
        <Reveal>
          <div className="band-navy">
            <div className="wrap">
              <section
                className="spotlight-spread"
                aria-label={`Sorotan: ${spotlight.title}`}
              >
                <TiltBook className="spotlight-tilt">
                  <Link
                    className="spotlight-cover"
                    href={`/buku/${spotlight.slug}`}
                  >
                    <Cover book={spotlight} />
                  </Link>
                </TiltBook>
                <div className="spotlight-body">
                  <p className="spotlight-meta">
                    Sorotan editor · {spotlight.category} · {spotlight.author}
                  </p>
                  <h2>{spotlight.title}</h2>
                  {showcase.spotlightQuote && (
                    <blockquote className="spotlight-quote">
                      &ldquo;{showcase.spotlightQuote}&rdquo;
                    </blockquote>
                  )}
                  <p className="spotlight-summary">{spotlight.summary}</p>
                  <div className="spotlight-foot">
                    <strong className="spotlight-price">
                      {money(spotlight.price)}
                    </strong>
                    <Link
                      href={`/buku/${spotlight.slug}`}
                      className="spotlight-cta-primary"
                    >
                      Lihat buku
                    </Link>
                    <button
                      type="button"
                      className="spotlight-cta-secondary"
                      onClick={() => openPreview(spotlight)}
                    >
                      <BookOpen size={16} aria-hidden="true" /> Baca Cuplikan
                      Halaman Pertama
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </Reveal>
      )}

      {/* Band 5: Full-bleed Cool Porcelain Mood Curator */}
      <Reveal>
        <div className="band-porcelain">
          <div className="wrap">
            <MoodCurator books={live} onPreview={openPreview} />
          </div>
        </div>
      </Reveal>

      {/* Band 6, 7 & 8: New Arrivals Carousel, Featured Authors, Interactive Reader Preview & Bulletin */}
      <div className="wrap home-lower">
        <Reveal>
          <BookCarousel
            title="Baru masuk katalog"
            subtitle="Judul terbaru yang baru tiba di rak Fritzoria"
            books={newest}
            href="/katalog?urut=baru"
          />
        </Reveal>

        {authorGroups.length > 0 && (
          <Reveal>
            <section className="featured-authors" aria-label="Sorotan penulis">
              <div className="section-head">
                <div>
                  <h2>Sorotan penulis</h2>
                  <p className="section-sub">
                    Telusuri karya pilihan berdasarkan penulis di katalog
                    Fritzoria
                  </p>
                </div>
                <Link href="/penulis" className="text-link">
                  Semua penulis
                </Link>
              </div>
              <div className="featured-authors-grid">
                {authorGroups.map((group) => (
                  <Link
                    key={group.name}
                    href={`/penulis/${encodeURIComponent(group.name)}`}
                    className="featured-author-card"
                  >
                    <div className="author-card-covers author-fanned" aria-hidden="true">
                      {group.books.slice(0, 2).map((book) => (
                        <Cover key={book.slug} book={book} />
                      ))}
                    </div>
                    <div className="featured-author-meta">
                      <h3>{group.name}</h3>
                      <p>{group.books.length} judul di katalog</p>
                      {group.category && (
                        <span className="featured-author-genre">
                          {group.category}
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </Reveal>
        )}

        <Reveal>
          <ReaderPreviewSection
            excerpt={
              showcase.freeClassicExcerpt?.pages[0]?.split(/\n\s*\n/)[0]
            }
          />
        </Reveal>

        <Reveal>
          <BookCarousel
            title="Fiksi dan sastra"
            subtitle="Novel Indonesia, sastra dunia, dan komik pilihan"
            books={fiction}
            href="/katalog?kategori=Sastra"
          />
        </Reveal>

        {recentlyViewed.length > 0 && (
          <Reveal stagger>
            <section className="collection" aria-label="Baru saja kamu lihat">
              <div className="section-head">
                <div>
                  <h2>Baru saja kamu lihat</h2>
                </div>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => update((s) => ({ ...s, seen: [] }))}
                >
                  Hapus riwayat
                </button>
              </div>
              <Grid books={recentlyViewed} />
            </section>
          </Reveal>
        )}

        <Reveal>
          <section
            className="home-bulletin"
            aria-labelledby="home-bulletin-title"
          >
        <div>
          <h2 id="home-bulletin-title">Buletin Rak Baru</h2>
          <p>
            Dapatkan pemberitahuan singkat saat judul baru masuk katalog dan
            edisi bacaan klasik gratis ditambahkan ke rak digital Fritzoria.
          </p>
        </div>
        <form
          className="home-bulletin-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const cleaned = bulletinEmail.trim();
            if (!cleaned || bulletinBusy) return;
            setBulletinBusy(true);
            setBulletinError("");
            setBulletinStatus("");
            try {
              const res = await subscribeRemoteNewsletter(cleaned);
              setBulletinStatus(res);
              if (res === "created") {
                setBulletinEmail("");
                toast.success("Email terdaftar di Buletin Rak Baru.");
              }
            } catch (err) {
              setBulletinError(
                err instanceof Error
                  ? err.message
                  : "Email belum dapat disimpan. Periksa format email dan coba lagi.",
              );
            } finally {
              setBulletinBusy(false);
            }
          }}
        >
          <label htmlFor="home-bulletin-email">Alamat email</label>
          <div className="home-bulletin-row">
            <Input
              id="home-bulletin-email"
              type="email"
              required
              maxLength={160}
              placeholder="nama@email.com"
              value={bulletinEmail}
              disabled={bulletinBusy}
              onChange={(e) => {
                setBulletinEmail(e.target.value);
                setBulletinError("");
              }}
            />
            <Button type="submit" disabled={bulletinBusy}>
              {bulletinBusy ? "Menyimpan…" : "Berlangganan"}
            </Button>
          </div>
          {bulletinStatus === "created" && (
            <p className="home-bulletin-status" role="status">
              Terima kasih. Alamat email Anda sudah tercatat untuk kabar katalog
              baru.
            </p>
          )}
          {bulletinStatus === "exists" && (
            <p className="home-bulletin-status" role="status">
              Alamat email ini sudah terdaftar di Buletin Rak Baru Fritzoria.
            </p>
          )}
          {bulletinError && (
            <p className="form-error" role="alert">
              {bulletinError}
            </p>
          )}
        </form>
      </section>
      </Reveal>
      </div>
    </div>
  );
}

export function Catalog({
  wish = false,
  author,
}: {
  wish?: boolean;
  author?: string;
}) {
  const { books, state, add } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const q = params.get("q") || "";
  const cat = params.get("kategori") || "all";
  const authorFilter = params.get("penulis") || "all";
  const moodFilter = params.get("mood") || "all";
  const rawDurasi = params.get("durasi") || "all";
  const durasi: "all" | "quick" | "deep" =
    rawDurasi === "quick" || rawDurasi === "deep" ? rawDurasi : "all";
  const format = params.get("format") || "all";
  const lang = params.get("bahasa") || "all";
  const sort = params.get("urut") || "pilihan";
  const collection = params.get("koleksi") || "";
  const max = params.get("harga") || "all";
  const stock = params.get("stok") === "1";
  const rated = params.get("rating") === "1";
  const [view, setView] = useState("grid");
  const [showFilters, setShowFilters] = useState(false);
  const page = Math.max(1, Number(params.get("halaman")) || 1);
  const live = books.filter((b) => !b.hidden);
  const cats = [...new Set(live.map((b) => b.category))].sort();
  const authorsList = [...new Set(live.map((b) => b.author))].sort();
  const langs = [...new Set(live.map((b) => b.language))].sort();
  const change = (key: string, value: string) => {
    const p = new URLSearchParams(params.toString());
    if (value === "all" || !value) p.delete(key);
    else p.set(key, value);
    if (key !== "halaman") p.delete("halaman");
    router.push(
      `${wish ? "/wishlist" : author ? "/penulis/" + encodeURIComponent(author) : "/katalog"}?${p}`,
    );
  };
  let list = filterCatalogByDuration(
    live.filter(
      (b) =>
        (!wish || state.wish.includes(b.slug)) &&
        (!author || b.author === author.trim().replace(/\s+/g, " ")) &&
        (authorFilter === "all" || b.author === authorFilter) &&
        (moodFilter === "all" ||
          getBookMoods(b).includes(moodFilter as ReadingMoodId)) &&
        (cat === "all" || b.category === cat) &&
        (format !== "ebook" || b.ebookPrice !== undefined) &&
        (lang === "all" || b.language === lang) &&
        (max === "all" || unit(b, format) <= Number(max)) &&
        (!stock ||
          (format === "ebook" ? isEbookPurchasable(b) : b.stock > 0)) &&
        (!rated || ratingFor(b.slug, state.reviews).rating >= 4) &&
        (collection !== "pilihan" || b.featured) &&
        (collection !== "preorder" || b.preorder) &&
        (!q ||
          `${b.title} ${b.author} ${b.publisher} ${b.isbn}`
            .toLowerCase()
            .includes(q.toLowerCase())),
    ),
    durasi,
  );
  list = [...list].sort((a, b) =>
    sort === "harga-naik"
      ? unit(a, format) - unit(b, format)
      : sort === "harga-turun"
        ? unit(b, format) - unit(a, format)
        : sort === "baru"
          ? b.added - a.added
          : sort === "az"
            ? a.title.localeCompare(b.title)
            : sort === "rating"
              ? ratingFor(b.slug, state.reviews).rating -
                ratingFor(a.slug, state.reviews).rating
              : sort === "singkat"
                ? getReadingEstimate(a).minutes - getReadingEstimate(b).minutes
                : sort === "panjang"
                  ? getReadingEstimate(b).minutes - getReadingEstimate(a).minutes
                  : Number(b.featured) - Number(a.featured),
  );
  const pages = Math.max(1, Math.ceil(list.length / 12));
  const current = Math.min(page, pages);
  const shown = list.slice((current - 1) * 12, current * 12);
  const moodLabel =
    READING_MOODS.find((m) => m.id === moodFilter)?.label || moodFilter;
  const title = wish
    ? "Wishlist"
    : author
      ? author
      : q
        ? `Hasil untuk “${q}”`
        : format === "ebook"
          ? "Koleksi e-book"
          : collection === "preorder"
            ? "Preorder"
            : collection === "pilihan"
              ? "Pilihan Fritzoria"
              : cat !== "all"
                ? cat
                : moodFilter !== "all"
                  ? moodLabel
                  : authorFilter !== "all"
                    ? authorFilter
                    : "Jelajahi semua buku";

  const activeFilters: { key: string; label: string }[] = [];
  if (q) activeFilters.push({ key: "q", label: `Cari: "${q}"` });
  if (cat !== "all") activeFilters.push({ key: "kategori", label: cat });
  if (authorFilter !== "all")
    activeFilters.push({ key: "penulis", label: `Penulis: ${authorFilter}` });
  if (moodFilter !== "all")
    activeFilters.push({ key: "mood", label: `Mood: ${moodLabel}` });
  if (durasi !== "all")
    activeFilters.push({
      key: "durasi",
      label:
        durasi === "quick"
          ? "Durasi: ≤ 3,5 jam"
          : "Durasi: > 3,5 jam",
    });
  if (format !== "all")
    activeFilters.push({
      key: "format",
      label: format === "ebook" ? "E-book" : "Buku fisik",
    });
  if (lang !== "all") activeFilters.push({ key: "bahasa", label: lang });
  if (max !== "all")
    activeFilters.push({ key: "harga", label: `≤ ${money(Number(max))}` });
  if (stock) activeFilters.push({ key: "stok", label: "Stok tersedia" });
  if (rated) activeFilters.push({ key: "rating", label: "Rating ≥ 4★" });
  if (collection)
    activeFilters.push({
      key: "koleksi",
      label: collection === "pilihan" ? "Pilihan Fritzoria" : "Preorder",
    });

  const moveAllWishlistToCart = () => {
    const candidates = list.filter((b) => !b.preorder && b.stock > 0);
    if (!candidates.length) {
      toast.info("Belum ada buku fisik yang tersedia stoknya di wishlist.");
      return;
    }
    let addedCount = 0;
    for (const b of candidates) {
      if (add(b.slug, "fisik", 1)) addedCount++;
    }
    if (addedCount > 0) {
      toast.success(`${addedCount} buku dari wishlist masuk keranjang.`, {
        action: { label: "Keranjang", onClick: () => router.push("/keranjang") },
      });
    }
  };

  return (
    <div className="wrap">
      <Crumbs items={[[wish ? "Wishlist" : "Katalog", ""]]} />
      <PageHead
        title={title}
        description={`${list.length} judul tersedia di katalog`}
      >
        {wish && list.length > 0 && (
          <div className="button-row">
            <Button onClick={moveAllWishlistToCart}>
              <ShoppingBag size={16} aria-hidden="true" /> Pindahkan semua ke keranjang
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                const text = formatWishlistShareText(list);
                try {
                  await navigator.clipboard.writeText(text);
                  toast.success("Daftar wishlist disalin.");
                } catch {
                  toast.error("Tidak dapat menyalin daftar wishlist.");
                }
              }}
            >
              <Copy size={15} aria-hidden="true" /> Salin daftar wishlist
            </Button>
            <Button asChild variant="outline">
              <a
                href={buildWishlistWhatsAppUrl(state.settings.whatsapp, list)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon size={15} /> Tanya wishlist via WhatsApp
              </a>
            </Button>
          </div>
        )}
      </PageHead>
      <div className={`catalog-layout ${wish || author ? "no-sidebar" : ""}`}>
        {!wish && !author && (
          <aside className={`filters ${showFilters ? "open" : ""}`}>
            <div className="section-head">
              <h3>Filter buku</h3>
              <button onClick={() => router.push("/katalog")}>Reset</button>
            </div>
            <label>
              Kategori
              <Pick
                label="Kategori"
                value={cat}
                onChange={(v) => change("kategori", v)}
                options={[
                  ["all", "Semua kategori"],
                  ...cats.map((c) => [c, c] as [string, string]),
                ]}
              />
            </label>
            <label>
              Penulis
              <Pick
                label="Penulis"
                value={authorFilter}
                onChange={(v) => change("penulis", v)}
                options={[
                  ["all", "Semua penulis"],
                  ...authorsList.map((a) => [a, a] as [string, string]),
                ]}
              />
            </label>
            <label>
              Mood bacaan
              <Pick
                label="Mood bacaan"
                value={moodFilter}
                onChange={(v) => change("mood", v)}
                options={[
                  ["all", "Semua mood"],
                  ...READING_MOODS.map(
                    (m) => [m.id, m.label] as [string, string],
                  ),
                ]}
              />
            </label>
            <label>
              Durasi baca
              <Pick
                label="Durasi baca"
                value={durasi}
                onChange={(v) => change("durasi", v)}
                options={[
                  ["all", "Semua durasi"],
                  ["quick", "Bacaan cepat (≤ 3,5 jam)"],
                  ["deep", "Bacaan mendalam (> 3,5 jam)"],
                ]}
              />
            </label>
            <label>
              Format
              <Pick
                label="Format buku"
                value={format}
                onChange={(v) => change("format", v)}
                options={[
                  ["all", "Semua format"],
                  ["fisik", "Buku fisik"],
                  ["ebook", "E-book"],
                ]}
              />
            </label>
            <label>
              Bahasa
              <Pick
                label="Bahasa"
                value={lang}
                onChange={(v) => change("bahasa", v)}
                options={[
                  ["all", "Semua bahasa"],
                  ...langs.map((c) => [c, c] as [string, string]),
                ]}
              />
            </label>
            <label>
              Harga maksimal
              <Pick
                label="Harga maksimal"
                value={max}
                onChange={(v) => change("harga", v)}
                options={[
                  ["all", "Semua harga"],
                  ["50000", "Rp50.000"],
                  ["100000", "Rp100.000"],
                  ["200000", "Rp200.000"],
                ]}
              />
            </label>
            <label className="check-label">
              <Checkbox
                checked={stock}
                onCheckedChange={(v) => change("stok", v ? "1" : "")}
              />{" "}
              Stok tersedia
            </label>
            <label className="check-label">
              <Checkbox
                checked={rated}
                onCheckedChange={(v) => change("rating", v ? "1" : "")}
              />{" "}
              Ulasan pembaca ≥ 4 bintang
            </label>
          </aside>
        )}
        <div>
          <div className="catalog-tools">
            <Button
              variant="outline"
              className="filter-toggle"
              onClick={() => setShowFilters(!showFilters)}
            >
              <SlidersHorizontal size={16} /> Filter
            </Button>
            <span className="muted">
              {list.length
                ? `${(current - 1) * 12 + 1}–${Math.min(current * 12, list.length)} dari ${list.length}`
                : "0 judul"}
            </span>
            <div>
              <Pick
                label="Urutkan buku"
                value={sort}
                onChange={(v) => change("urut", v)}
                options={[
                  ["pilihan", "Pilihan Fritzoria"],
                  ["baru", "Baru di katalog"],
                  ["harga-naik", "Harga terendah"],
                  ["harga-turun", "Harga tertinggi"],
                  ["az", "Judul A–Z"],
                  ["rating", "Rating tertinggi"],
                  ["singkat", "Bacaan tersingkat"],
                  ["panjang", "Bacaan terpanjang"],
                ]}
              />
              <Button
                variant="ghost"
                aria-label="Tampilan grid"
                onClick={() => setView("grid")}
                aria-pressed={view === "grid"}
              >
                <Grid2X2 size={17} aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                aria-label="Tampilan daftar"
                onClick={() => setView("list")}
                aria-pressed={view === "list"}
              >
                <List size={17} aria-hidden="true" />
              </Button>
            </div>
          </div>
          {!wish && !author && activeFilters.length > 0 && (
            <div className="active-filters" aria-label="Filter aktif">
              {activeFilters.map((f) => (
                <button
                  type="button"
                  key={f.key}
                  className="filter-chip"
                  onClick={() => change(f.key, "")}
                >
                  {f.label} <X size={13} aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                className="text-link"
                onClick={() => router.push("/katalog")}
              >
                Reset semua
              </button>
            </div>
          )}
          {!wish &&
            !author &&
            format === "ebook" &&
            !list.some((b) => isEbookPurchasable(b)) && (
              <div className="ebook-catalog-notice" role="status">
                <div>
                  <strong>Edisi e-book berbayar sedang disiapkan</strong>
                  <p>
                    Naskah digital untuk judul berbayar belum tersedia untuk
                    dibeli. Anda tetap dapat membaca edisi penuh{" "}
                    <em>Pride and Prejudice</em> (61 bab) secara gratis di
                    reader Fritzoria atau memesan edisi buku fisiknya.
                  </p>
                </div>
                <div className="button-row">
                  <Go href="/baca/pride-and-prejudice">
                    Baca Pride and Prejudice gratis
                  </Go>
                  <Go href="/katalog?format=fisik" outline>
                    Lihat buku fisik
                  </Go>
                </div>
              </div>
            )}
          {shown.length ? (
            <div className={view === "list" ? "list-view" : ""}>
              <Grid
                books={shown}
                format={format === "ebook" ? "ebook" : "fisik"}
              />
            </div>
          ) : (
            <>
              <Blank
                title={
                  wish
                    ? "Wishlist masih kosong"
                    : "Belum ada buku yang cocok"
                }
                text="Coba kategori lain atau ubah filter pencarian."
              />
              {!wish && cats.length > 0 && (
                <div className="active-filters" aria-label="Kategori populer">
                  <span className="muted small">Coba kategori populer:</span>
                  {cats.slice(0, 6).map((c) => (
                    <Link
                      key={c}
                      href={`/katalog?kategori=${encodeURIComponent(c)}`}
                      className="filter-chip"
                    >
                      {c}
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}
          {pages > 1 && (
            <Pagination className="pagination">
              <PaginationContent>
                {Array.from({ length: pages }, (_, i) => (
                  <PaginationItem key={i}>
                    <PaginationLink
                      href={`?${new URLSearchParams({ ...Object.fromEntries(params.entries()), halaman: String(i + 1) })}`}
                      isActive={current === i + 1}
                      onClick={(e) => {
                        e.preventDefault();
                        change("halaman", String(i + 1));
                      }}
                    >
                      {i + 1}
                    </PaginationLink>
                  </PaginationItem>
                ))}
              </PaginationContent>
            </Pagination>
          )}
        </div>
      </div>
    </div>
  );
}

export function Product({ slug }: { slug: string }) {
  const {
    books,
    state,
    userId,
    accountReady,
    booksReady,
    booksError,
    refreshBooks,
    refreshStoreMeta,
    add,
    wish,
    update,
    openPreview,
  } = useStore();
  const router = useRouter();
  const b = books.find((item) => item.slug === slug && !item.hidden);
  const bookSlug = b?.slug;
  const [format, setFormat] = useState<Format>("fisik");
  const [qty, setQty] = useState(1);
  const [rate, setRate] = useState("5");
  const [review, setReview] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [city, setCity] = useState("");
  const [estimate, setEstimate] = useState(false);
  const [waitlistEmail, setWaitlistEmail] = useState(state.session || "");
  const [waitlistBusy, setWaitlistBusy] = useState(false);
  const [waitlistStatus, setWaitlistStatus] = useState<"" | "created" | "exists">("");
  const [waitlistError, setWaitlistError] = useState("");
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [reviewSort, setReviewSort] = useState<"newest" | "highest" | "lowest">("newest");
  const [showStickyBuy, setShowStickyBuy] = useState(false);
  const purchaseBoxRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!booksReady) return;
    const node = purchaseBoxRef.current;
    if (!node) return;
    const syncSticky = () => {
      const rect = node.getBoundingClientRect();
      setShowStickyBuy(rect.bottom < 120);
    };
    syncSticky();
    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              setShowStickyBuy(entry.boundingClientRect.bottom < 120);
            },
            { threshold: 0, rootMargin: "-120px 0px 0px 0px" },
          )
        : null;
    observer?.observe(node);
    window.addEventListener("scroll", syncSticky, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", syncSticky);
    };
  }, [bookSlug, booksReady]);

  useEffect(() => {
    if (state.session && !waitlistEmail) {
      queueMicrotask(() => setWaitlistEmail(state.session || ""));
    }
  }, [state.session, waitlistEmail]);

  useEffect(() => {
    if (bookSlug)
      update((s) =>
        s.seen[0] === slug
          ? s
          : {
              ...s,
              seen: [slug, ...s.seen.filter((x) => x !== slug)].slice(0, 12),
            },
      );
  }, [slug, bookSlug, update]);

  if (!booksReady) return <LoadingState title="Memuat detail buku" rows={3} />;
  if (booksError)
    return (
      <div className="wrap">
        <h1>Detail buku</h1>
        <p role="alert">{booksError}</p>
        <Button onClick={() => void refreshBooks()}>Coba lagi</Button>
      </div>
    );
  if (!b)
    return (
      <div className="wrap">
        <Blank
          pageTitle
          title="Buku tidak ditemukan"
          text="Buku mungkin telah diarsipkan. Temukan judul lain di katalog."
        />
      </div>
    );

  const rs = state.reviews.filter((r) => r.slug === slug && !r.hidden);
  const r = ratingFor(slug, rs);
  const user = state.profiles.find((p) => p.email === state.session);
  const canReview =
    !!user &&
    state.orders.some(
      (o) =>
        o.email === user.email &&
        isPaid(o) &&
        o.lines.some((l) => l.slug === slug),
    );
  const hasReview = state.reviews.some(
    (item) =>
      item.slug === slug &&
      ((userId && item.userId === userId) ||
        (state.session && item.email === state.session)),
  );
  const ebookAllowed = isEbookPurchasable(b);
  const ebookComingSoon = isEbookComingSoon(b);
  const buyDisabled =
    b.preorder || (format === "ebook" ? !ebookAllowed : !b.stock);
  const price = unit(b, format);
  const existingPhysicalSubtotal = totals(
    state.cart.filter((line) => line.format === "fisik"),
    books,
    undefined,
    "Reguler",
  ).subtotal;
  const bookWeightGrams = estimateBookWeightGrams(b);
  const cartWeightGrams = estimateCartWeightGrams(state.cart, books);
  const estimatedParcelWeight =
    cartWeightGrams > 0
      ? cartWeightGrams + bookWeightGrams * qty
      : bookWeightGrams * qty + 80;
  const shippingEstimate = estimate
    ? estimateShippingZone(
        city,
        existingPhysicalSubtotal + price * qty,
        estimatedParcelWeight,
      )
    : null;
  const filteredReviews = [...rs]
    .filter((item) => starFilter === null || item.rating === starFilter)
    .sort((a, c) =>
      reviewSort === "highest"
        ? c.rating - a.rating || c.date.localeCompare(a.date)
        : reviewSort === "lowest"
          ? a.rating - c.rating || c.date.localeCompare(a.date)
          : c.date.localeCompare(a.date),
    );
  const showWaitlist =
    b.preorder ||
    (format === "fisik" && b.stock === 0) ||
    (format === "ebook" && ebookComingSoon);
  const bundleOffer = getCuratedBundleOffer(b, books);
  const paired = getPairedBooks(b, books, 4);
  const pairedSlugs = new Set(paired.map((x) => x.slug));
  const related = books.filter(
    (x) =>
      x.slug !== slug &&
      !x.hidden &&
      x.category === b.category &&
      !pairedSlugs.has(x.slug),
  );

  return (
    <div className="wrap">
      <Crumbs
        items={[
          ["Katalog", "/katalog"],
          [b.category, `/katalog?kategori=${encodeURIComponent(b.category)}`],
          [b.title, ""],
        ]}
      />
      <div className="product-layout">
        <div className="product-media">
          <div className="product-cover">
            <Cover book={b} priority />
          </div>
          <Button
            type="button"
            variant="outline"
            className="wide product-look-inside-btn"
            onClick={() => openPreview(b)}
          >
            <BookOpen size={16} aria-hidden="true" /> Baca Cuplikan Halaman Pertama
          </Button>
          <Button
            variant="outline"
            className="wide product-share"
            onClick={async () => {
              const shareUrl = window.location.href;
              if (
                typeof navigator !== "undefined" &&
                typeof navigator.share === "function"
              ) {
                try {
                  await navigator.share({
                    title: `${b.title} - ${b.author}`,
                    text: `Lihat ${b.title} karya ${b.author} di Fritzoria`,
                    url: shareUrl,
                  });
                  return;
                } catch (err) {
                  if (err instanceof DOMException && err.name === "AbortError") {
                    return;
                  }
                }
              }
              try {
                await navigator.clipboard.writeText(shareUrl);
                toast.success("Tautan buku disalin.");
              } catch {
                toast.error(
                  "Tidak dapat menyalin. Salin alamat dari bilah browser.",
                );
              }
            }}
          >
            <Share2 size={16} aria-hidden="true" /> Bagikan buku
          </Button>
          <Button asChild variant="outline" className="wide pdp-wa-btn">
            <a
              href={buildBookWhatsAppUrl(state.settings.whatsapp, b, format)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon size={16} /> Tanya via WhatsApp
            </a>
          </Button>
        </div>
        <div className="product-info">
          <Link
            className="product-cat-link"
            href={`/katalog?kategori=${encodeURIComponent(b.category)}`}
          >
            {b.category}
          </Link>
          <h1>{b.title}</h1>
          <Link
            className="author-link"
            href={`/penulis/${encodeURIComponent(b.author)}`}
          >
            {b.author}
          </Link>
          <div className="product-rating">
            <Star size={16} aria-hidden="true" />
            {r.count ? (
              <>
                <strong>{r.rating.toFixed(1)}</strong>
                <span>{r.count} ulasan terverifikasi</span>
              </>
            ) : (
              <span>Belum ada ulasan</span>
            )}
            <span className="dot-sep" aria-hidden="true">·</span>
            <span>{b.language}</span>
          </div>
          <ReadingBadge book={b} interactive />
          <div className="pdp-mood-tags" aria-label="Suasana baca buku ini">
            {getBookMoods(b).map((moodId) => {
              const meta = READING_MOODS.find((m) => m.id === moodId);
              if (!meta) return null;
              return (
                <Link
                  key={moodId}
                  href={`/katalog?mood=${moodId}`}
                  className="pdp-mood-chip"
                >
                  {meta.label}
                </Link>
              );
            })}
          </div>
          <p className="product-summary">{b.summary}</p>
          <p className="field-title">Format edisi</p>
          <RadioGroup
            value={format}
            onValueChange={(v) => {
              setFormat(v as Format);
              setQty(1);
              setWaitlistStatus("");
              setWaitlistError("");
            }}
            className="format-options"
          >
            <label className={format === "fisik" ? "chosen" : ""}>
              <RadioGroupItem value="fisik" />
              <span>
                <strong>Buku fisik</strong>
                <small>{money(b.price)}</small>
              </span>
              <BookOpen size={20} aria-hidden="true" />
            </label>
            {b.ebookPrice !== undefined && (
              <label className={format === "ebook" ? "chosen" : ""}>
                <RadioGroupItem value="ebook" />
                <span>
                  <strong>E-book</strong>
                  <small>
                    {ebookComingSoon
                      ? "Naskah belum tersedia"
                      : money(b.ebookPrice)}
                  </small>
                </span>
                <Bookmark size={20} aria-hidden="true" />
              </label>
            )}
          </RadioGroup>
          {format === "ebook" && !ebookAllowed && (
            <div className="notice">
              <p style={{ margin: 0 }}>
                Naskah digital untuk edisi e-book ini belum tersedia untuk
                dibeli. Anda dapat memesan buku fisik atau membaca edisi klasik
                gratis di reader.
              </p>
              <div className="pdp-notice-actions">
                {!b.preorder && b.stock > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setFormat("fisik");
                      setQty(1);
                      setWaitlistStatus("");
                      setWaitlistError("");
                    }}
                  >
                    Beralih ke Buku fisik
                  </Button>
                )}
                <Link
                  href="/baca/pride-and-prejudice"
                  className="text-link small"
                >
                  Baca klasik gratis
                </Link>
              </div>
            </div>
          )}
          {format === "ebook" && ebookAllowed && (
            <p className="notice">
              E-book tersedia tanpa ongkir melalui pembayaran online Xendit dan
              langsung aktif di Rak digital Anda.
            </p>
          )}
          <dl className="book-meta">
            {b.publisher && (
              <div>
                <dt>Penerbit</dt>
                <dd>{b.publisher}</dd>
              </div>
            )}
            {b.isbn && (
              <div>
                <dt>ISBN</dt>
                <dd>{b.isbn}</dd>
              </div>
            )}
            {b.pages && (
              <div>
                <dt>Halaman</dt>
                <dd>{b.pages}</dd>
              </div>
            )}
            {b.year && (
              <div>
                <dt>Tahun terbit</dt>
                <dd>{b.year}</dd>
              </div>
            )}
            <div>
              <dt>Bahasa</dt>
              <dd>{b.language}</dd>
            </div>
          </dl>
        </div>
        <aside className="purchase-box" ref={purchaseBoxRef}>
          <h3>{format === "fisik" ? "Buku fisik" : "E-book"}</h3>
          <div className="product-price">
            {format === "ebook" && !ebookAllowed
              ? "Belum tersedia"
              : money(price)}
          </div>
          {format === "fisik" && b.originalPrice > b.price && (
            <p className="muted">
              <s>{money(b.originalPrice)}</s>{" "}
              <span className="small-tag">
                Hemat {Math.round((1 - b.price / b.originalPrice) * 100)}%
              </span>
            </p>
          )}
          <p className={`stock-line${format === "fisik" && b.stock > 0 && b.stock < 5 ? " stock-urgent" : ""}`}>
            {format === "ebook"
              ? ebookAllowed
                ? "Tersedia, akses instan setelah pembayaran online"
                : "Pembelian e-book belum tersedia"
              : b.stock > 0 && b.stock < 5
                ? `Tersisa ${b.stock} buku, segera pesan sebelum habis`
                : b.stock
                  ? `${b.stock} buku tersedia`
                  : "Stok habis"}
          </p>
          {format === "fisik" && (
            <p className="weight-estimate-line">
              Gratis ongkir min. Rp250.000 · Estimasi berat: ±
              {formatWeight(bookWeightGrams * qty)}
            </p>
          )}
          {b.preorder && (
            <p className="notice">
              Preorder belum dapat dipesan · estimasi tersedia{" "}
              {b.releaseDate || "menunggu jadwal"}
            </p>
          )}
          {format === "fisik" && (
            <div className="quantity">
              <button
                type="button"
                disabled={qty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Kurangi jumlah"
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <span>{qty}</span>
              <button
                type="button"
                disabled={qty >= b.stock}
                onClick={() => setQty((q) => Math.min(b.stock, q + 1))}
                aria-label="Tambah jumlah"
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
          )}
          {!(format === "ebook" && !ebookAllowed) && (
            <div className="subtotal-line">
              <span>Subtotal</span>
              <strong>{money(price * qty)}</strong>
            </div>
          )}
          <Button
            className="wide"
            disabled={buyDisabled}
            onClick={() => add(slug, format, qty)}
          >
            Tambah ke keranjang
          </Button>
          <Button
            className="wide"
            variant="outline"
            disabled={!accountReady || buyDisabled}
            onClick={() => {
              if (add(slug, format, qty)) router.push("/checkout");
            }}
          >
            Beli sekarang
          </Button>
          <button type="button" className="wishlist-action" onClick={() => wish(slug)}>
            <Heart
              size={17}
              aria-hidden="true"
              fill={state.wish.includes(slug) ? "currentColor" : "none"}
            />
            {state.wish.includes(slug)
              ? "Tersimpan di wishlist"
              : "Simpan ke wishlist"}
          </button>
          {showWaitlist && (
            <div className="pdp-waitlist" aria-label="Pengingat ketersediaan buku">
              <h4>
                {format === "ebook" && ebookComingSoon
                  ? "Ingatkan saat e-book tersedia"
                  : "Ingatkan saat tersedia"}
              </h4>
              <p>
                {format === "ebook" && ebookComingSoon
                  ? "Catat email Anda agar kami kabari segera setelah naskah e-book ini siap dibaca."
                  : b.preorder
                    ? "Catat email Anda agar kami kabari saat edisi preorder ini mulai dibuka."
                    : "Stok fisik sedang habis. Daftarkan email untuk pengingat restok."}
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cleaned = waitlistEmail.trim();
                  if (!cleaned || waitlistBusy) return;
                  setWaitlistBusy(true);
                  setWaitlistError("");
                  setWaitlistStatus("");
                  try {
                    const res = await fetch("/api/books/waitlist", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        email: cleaned,
                        slug: b.slug,
                        format: format === "ebook" ? "ebook" : "fisik",
                      }),
                    });
                    const body = (await res.json().catch(() => ({}))) as {
                      status?: "created" | "exists";
                      error?: string;
                    };
                    if (!res.ok) {
                      throw new Error(
                        body.error || "Pengingat belum dapat disimpan. Coba lagi.",
                      );
                    }
                    setWaitlistStatus(body.status || "created");
                    toast.success(
                      body.status === "exists"
                        ? "Email Anda sudah terdaftar di daftar tunggu."
                        : format === "ebook"
                          ? "Pengingat e-book berhasil didaftarkan."
                          : "Pengingat stok berhasil didaftarkan.",
                    );
                  } catch (err) {
                    setWaitlistError(
                      err instanceof Error
                        ? err.message
                        : "Pengingat belum dapat disimpan.",
                    );
                  } finally {
                    setWaitlistBusy(false);
                  }
                }}
              >
                <label htmlFor="pdp-waitlist-email">
                  Email untuk pengingat
                  <Input
                    id="pdp-waitlist-email"
                    type="email"
                    required
                    maxLength={160}
                    placeholder="nama@email.com"
                    value={waitlistEmail}
                    disabled={waitlistBusy}
                    onChange={(e) => {
                      setWaitlistEmail(e.target.value);
                      setWaitlistError("");
                    }}
                  />
                </label>
                <Button type="submit" className="wide" disabled={waitlistBusy}>
                  {waitlistBusy ? "Mendaftar…" : "Daftar pengingat"}
                </Button>
              </form>
              {waitlistStatus === "created" && (
                <p className="pdp-waitlist-status" role="status">
                  {format === "ebook"
                    ? "Email Anda terdaftar. Kami akan mengirim kabar saat naskah e-book ini tersedia."
                    : "Email Anda terdaftar. Kami akan mengirim kabar saat buku ini tersedia kembali."}
                </p>
              )}
              {waitlistStatus === "exists" && (
                <p className="pdp-waitlist-status" role="status">
                  Email Anda sudah tercatat di daftar tunggu untuk judul ini.
                </p>
              )}
              {waitlistError && (
                <p className="form-error" role="alert" style={{ marginTop: 8 }}>
                  {waitlistError}
                </p>
              )}
            </div>
          )}
          <div className="shipping-check">
            <Truck size={20} aria-hidden="true" />
            <strong>Estimasi pengiriman</strong>
            {format === "fisik" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setEstimate(true);
                }}
              >
                <Input
                  required
                  minLength={2}
                  aria-label="Kota atau kode pos tujuan"
                  placeholder="Kota atau kode pos (cth. Bandung)"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setEstimate(false);
                  }}
                />
                <Button type="submit" variant="outline">
                  Cek
                </Button>
                {shippingEstimate && (
                  <div className="shipping-estimate-box" role="status">
                    <p style={{ margin: 0 }}>
                      <strong>{shippingEstimate.zone}</strong>: Reguler{" "}
                      {shippingEstimate.regulerDays} (
                      {shippingEstimate.freeShipping
                        ? "Gratis"
                        : money(shippingEstimate.regulerCost)}
                      ) · Ekspres {shippingEstimate.ekspresDays} (
                      {shippingEstimate.freeShipping
                        ? "Gratis"
                        : money(shippingEstimate.ekspresCost)}
                      )
                      {shippingEstimate.sameDayAvailable
                        ? " · Same-Day (<14.00)"
                        : ""}
                    </p>
                    <p style={{ margin: "3px 0 0" }}>
                      Estimasi berat paket: ±
                      {formatWeight(shippingEstimate.weightGrams)} (
                      {shippingEstimate.billableKg} kg) ·{" "}
                      {shippingEstimate.freeShipping ? (
                        <strong>Gratis ongkir</strong>
                      ) : (
                        <>
                          Tambah{" "}
                          <strong>{money(shippingEstimate.remainingForFree)}</strong>{" "}
                          gratis ongkir
                        </>
                      )}
                    </p>
                  </div>
                )}
              </form>
            ) : (
              <p className="muted">
                {ebookAllowed
                  ? "Tanpa ongkir, langsung muncul di Rak digital setelah pembayaran terkonfirmasi."
                  : "Pembelian e-book belum tersedia untuk judul ini. Baca klasik gratis di rak digital."}
              </p>
            )}
          </div>
        </aside>
      </div>
      <section className="product-tabs">
        <Tabs defaultValue="sinopsis">
          <TabsList variant="line">
            <TabsTrigger value="sinopsis">Tentang buku</TabsTrigger>
            <TabsTrigger value="ulasan">Ulasan ({rs.length})</TabsTrigger>
            <TabsTrigger value="pengiriman">Pengiriman & akses</TabsTrigger>
          </TabsList>
          <TabsContent value="sinopsis">
            <h2>Tentang {b.title}</h2>
            <p>{b.summary}</p>
            {b.source && (
              <p className="muted small">
                Referensi edisi:{" "}
                <a
                  href={b.source}
                  target="_blank"
                  rel="noreferrer"
                  className="text-link"
                >
                  Halaman penerbit / katalog
                </a>
              </p>
            )}
          </TabsContent>
          <TabsContent value="ulasan">
            <h2>Catatan para pembaca</h2>
            {rs.length > 0 && (
              <>
                <div className="rating-breakdown" aria-label="Distribusi rating">
                  <div className="rating-score">
                    <strong>{r.rating.toFixed(1)}</strong>
                    <span>{"★".repeat(Math.round(r.rating))}</span>
                    <small>{rs.length} ulasan terverifikasi</small>
                  </div>
                  <div className="rating-bars" role="group" aria-label="Filter ulasan berdasarkan bintang">
                    {[5, 4, 3, 2, 1].map((stars) => {
                      const count = rs.filter((item) => item.rating === stars).length;
                      const pct = Math.round((count / rs.length) * 100);
                      const active = starFilter === stars;
                      return (
                        <button
                          type="button"
                          className={`rating-bar-btn${active ? " active" : ""}`}
                          key={stars}
                          aria-pressed={active}
                          onClick={() =>
                            setStarFilter((prev) => (prev === stars ? null : stars))
                          }
                        >
                          <span>{stars}★</span>
                          <span className="rating-bar-track">
                            <i style={{ width: `${pct}%` }} />
                          </span>
                          <small>{count}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="review-toolbar">
                  <div className="review-toolbar-left">
                    <span>
                      Menampilkan {filteredReviews.length} dari {rs.length} ulasan
                    </span>
                    {starFilter !== null && (
                      <button
                        type="button"
                        className="filter-chip"
                        onClick={() => setStarFilter(null)}
                      >
                        {starFilter}★ <X size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <Pick
                    label="Urutkan ulasan"
                    value={reviewSort}
                    onChange={(v) =>
                      setReviewSort(v as "newest" | "highest" | "lowest")
                    }
                    options={[
                      ["newest", "Terbaru"],
                      ["highest", "Rating tertinggi"],
                      ["lowest", "Rating terendah"],
                    ]}
                  />
                </div>
              </>
            )}
            {!rs.length && (
              <p className="muted">
                Belum ada ulasan. Pembeli dengan pesanan terkonfirmasi dapat
                menulis ulasan di sini.
              </p>
            )}
            {rs.length > 0 && !filteredReviews.length && (
              <p className="muted">
                Belum ada ulasan dengan rating {starFilter}★.{" "}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setStarFilter(null)}
                >
                  Tampilkan semua ulasan
                </button>
              </p>
            )}
            {filteredReviews.map((item) => (
              <article className="review" key={item.id}>
                <div>
                  <strong>{item.name}</strong>
                  <span>
                    {"★".repeat(item.rating)} ·{" "}
                    {new Date(item.date).toLocaleDateString("id-ID")}
                  </span>
                </div>
                <p>{item.text}</p>
              </article>
            ))}
            {canReview && !hasReview && (
              <form
                className="review-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (submittingReview) return;
                  if (review.trim().length < 10) {
                    toast.error("Tulis minimal 10 karakter.");
                    return;
                  }
                  setSubmittingReview(true);
                  try {
                    await submitRemoteReview({
                      slug,
                      rating: Number(rate),
                      body: review.trim(),
                      reviewerName: user!.name,
                    });
                    await refreshStoreMeta();
                    setReview("");
                    toast.success("Ulasan terverifikasi tersimpan.");
                  } catch (err) {
                    toast.error(
                      err instanceof Error
                        ? err.message
                        : "Ulasan gagal dikirim.",
                    );
                  } finally {
                    setSubmittingReview(false);
                  }
                }}
              >
                <h3>Tulis ulasanmu</h3>
                <Pick
                  value={rate}
                  onChange={setRate}
                  label="Rating"
                  options={[
                    ["5", "5: Sangat suka"],
                    ["4", "4: Suka"],
                    ["3", "3: Cukup"],
                    ["2", "2: Kurang"],
                    ["1", "1: Tidak suka"],
                  ]}
                />
                <textarea
                  required
                  minLength={10}
                  maxLength={1500}
                  aria-label="Isi ulasan"
                  placeholder="Bagaimana pengalaman membacamu?"
                  value={review}
                  disabled={submittingReview}
                  onChange={(e) => setReview(e.target.value)}
                />
                <Button type="submit" disabled={submittingReview}>
                  {submittingReview ? "Mengirim…" : "Kirim ulasan"}
                </Button>
              </form>
            )}
            {hasReview && (
              <p className="notice">
                Ulasanmu sudah tersimpan untuk buku ini.
              </p>
            )}
          </TabsContent>
          <TabsContent value="pengiriman">
            <h2>Dari rak kami ke rakmu</h2>
            <p>
              Buku fisik menggunakan pengiriman reguler Rp18.000 atau ekspres
              Rp30.000. Ongkir gratis ketika total setelah diskon mencapai
              Rp250.000. Nomor resi ditampilkan pada detail pesanan setelah
              dikirim.
            </p>
            <p>
              E-book yang memiliki naskah digital tersedia tanpa ongkir melalui
              pembayaran online Xendit, sedangkan Pride and Prejudice dapat
              dibaca gratis.
            </p>
            <Go outline href="/pengembalian">
              Kebijakan pengembalian
            </Go>
          </TabsContent>
        </Tabs>
      </section>
      {paired.length > 0 && (
        <Reveal stagger>
          <section className="collection" aria-label="Pasangan baca serasi">
          <div className="section-head">
            <div>
              <h2>Pasangan baca serasi</h2>
              <p className="section-sub">
                Kurasi lintas rak dengan suasana baca yang senada
              </p>
            </div>
            <Link
              href={`/katalog?mood=${getBookMoods(b)[0]}`}
              className="text-link"
            >
              Lihat semua
            </Link>
          </div>
          {bundleOffer && (
            <div className="pair-bundle-bar">
              <div className="pair-bundle-copy">
                <strong>
                  Bawa berpasangan: {b.title} + {bundleOffer.partner.title}
                </strong>
                <p>
                  {bundleOffer.qualifiesFreeShipping
                    ? "Kombinasi dua buku fisik ini sudah memenuhi syarat gratis ongkir."
                    : `Tambah ${money(250000 - bundleOffer.combinedPrice)} lagi untuk gratis ongkir (min. Rp250.000).`}
                </p>
              </div>
              <div className="pair-bundle-meta">
                <span className="pair-bundle-total">
                  {money(bundleOffer.combinedPrice)}
                </span>
                <Button
                  type="button"
                  onClick={() => {
                    const firstOk = add(b.slug, "fisik", 1);
                    const secondOk = add(bundleOffer.partner.slug, "fisik", 1);
                    if (firstOk && secondOk) {
                      toast.success(
                        `Pasangan "${b.title}" dan "${bundleOffer.partner.title}" masuk keranjang.`,
                        {
                          action: {
                            label: "Keranjang",
                            onClick: () => router.push("/keranjang"),
                          },
                        },
                      );
                    }
                  }}
                >
                  Bawa berpasangan
                </Button>
              </div>
            </div>
          )}
          <Grid books={paired.slice(0, 6)} />
        </section>
        </Reveal>
      )}
      {related.length > 0 && (
        <Reveal stagger>
          <Collection
            title="Masih dalam rak yang sama"
            subtitle={b.category}
            books={related}
            href={`/katalog?kategori=${encodeURIComponent(b.category)}`}
          />
        </Reveal>
      )}
      {!buyDisabled && (
        <div
          className={`pdp-sticky-bar${showStickyBuy ? " visible" : ""}`}
          aria-hidden={!showStickyBuy}
        >
          <div className="wrap pdp-sticky-inner">
            <div className="pdp-sticky-book">
              <Cover book={b} />
              <div>
                <strong>{b.title}</strong>
                <small>
                  {format === "ebook"
                    ? "E-book"
                    : `Buku fisik · ±${formatWeight(bookWeightGrams * qty)}`}
                </small>
              </div>
            </div>
            <div className="pdp-sticky-actions">
              <span className="pdp-sticky-price">{money(price * qty)}</span>
              <Button
                tabIndex={showStickyBuy ? 0 : -1}
                onClick={() => add(slug, format, qty)}
              >
                Tambah ke keranjang
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function Authors() {
  const { books } = useStore();
  const [q, setQ] = useState("");
  const [letter, setLetter] = useState("ALL");
  const live = books.filter((b) => !b.hidden);
  const allAuthors = [
    ...live.reduce((map, book) => {
      const list = map.get(book.author) || [];
      list.push(book);
      map.set(book.author, list);
      return map;
    }, new Map<string, (typeof live)[number][]>()),
  ]
    .map(([name, authorBooks]) => ({
      name,
      books: authorBooks,
      genres: [...new Set(authorBooks.map((item) => item.category))],
      initial: (name.trim()[0] || "#").toUpperCase(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "id"));

  const letters = [...new Set(allAuthors.map((a) => a.initial))].sort((a, b) =>
    a.localeCompare(b, "id"),
  );
  const authors = allAuthors.filter(
    (a) =>
      (letter === "ALL" || a.initial === letter) &&
      a.name.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <div className="wrap">
      <Crumbs items={[["Penulis", ""]]} />
      <PageHead
        title="Penulis di katalog"
        description={`${allAuthors.length} penulis tersedia di katalog Fritzoria`}
      />
      <Input
        aria-label="Cari penulis"
        className="author-search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Cari nama penulis"
      />
      {letters.length > 1 && (
        <div className="author-alpha-bar" role="group" aria-label="Filter abjad penulis">
          <button
            type="button"
            className={`author-alpha-btn${letter === "ALL" ? " active" : ""}`}
            aria-pressed={letter === "ALL"}
            onClick={() => setLetter("ALL")}
          >
            Semua
          </button>
          {letters.map((ch) => (
            <button
              type="button"
              key={ch}
              className={`author-alpha-btn${letter === ch ? " active" : ""}`}
              aria-pressed={letter === ch}
              onClick={() => setLetter(ch)}
            >
              {ch}
            </button>
          ))}
        </div>
      )}
      <div className="author-grid">
        {authors.map((a) => (
          <Link
            href={`/penulis/${encodeURIComponent(a.name)}`}
            key={a.name}
            className="author-directory-card"
          >
            <div className="author-directory-covers" aria-hidden="true">
              {a.books.slice(0, 3).map((book) => (
                <Cover key={book.slug} book={book} />
              ))}
            </div>
            <div>
              <h3>{a.name}</h3>
              <p>
                {a.books.length} judul · {a.genres.slice(0, 2).join(", ")}
              </p>
            </div>
          </Link>
        ))}
      </div>
      {!authors.length && (
        <p className="muted">Tidak ada penulis yang cocok dengan filter ini.</p>
      )}
    </div>
  );
}
