"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Heart,
  Share2,
  Truck,
  Star,
  Minus,
  Plus,
  SlidersHorizontal,
  Grid2X2,
  List,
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
} from "@/lib/store/logic";
import type { Format } from "@/lib/store/types";
import {
  submitRemoteReview,
  subscribeRemoteNewsletter,
} from "@/lib/supabase/store-features";

export function Home() {
  const { books, state } = useStore();
  const live = books.filter((b) => !b.hidden);
  const hero = live.find((b) => b.slug === "laut-bercerita") || live[0];
  const featured = live.filter((b) => b.featured);
  return (
    <div className="wrap">
      <section className="home-hero">
        <div className="hero-copy">
          <span className="eyebrow">RAK PILIHAN FRITZORIA</span>
          <h1>{state.banner}</h1>
          <p>
            Dari cerita yang dekat dengan kita,
            <br />
            hingga gagasan yang membuka dunia.
          </p>
          <Go href="/katalog">
            Temukan bacaanmu <ArrowRight size={17} />
          </Go>
          <div className="hero-footnote">Buku Indonesia · Terjemahan · Digital</div>
        </div>
        <div className="hero-books">
          {live.slice(0, 3).map((b, i) => (
            <Link
              href={`/buku/${b.slug}`}
              key={b.slug}
              className={`hero-book hero-book-${i}`}
            >
              <Cover book={b} />
            </Link>
          ))}
        </div>
      </section>
      <div className="category-strip">
        {[
          "Novel Indonesia",
          "Sastra",
          "Pengembangan Diri",
          "Komik & Manga",
          "Anak",
          "Bisnis",
          "Teknologi",
          "Agama",
        ].map((c, i) => (
          <Link key={c} href={`/katalog?kategori=${encodeURIComponent(c)}`}>
            <span className="category-number">0{i + 1}</span>
            {c}
            <ArrowRight size={15} />
          </Link>
        ))}
      </div>
      <Collection
        title="Untuk rak bukumu berikutnya"
        subtitle="KURASI FRITZORIA"
        books={featured.length ? featured : live}
        href="/katalog?koleksi=pilihan"
      />
      <section className="editorial">
        {hero && (
          <Link className="editorial-cover" href={`/buku/${hero.slug}`}>
            <Cover book={hero} />
          </Link>
        )}
        <div>
          <p className="eyebrow">LEBIH DEKAT DENGAN CERITA</p>
          <h2>
            Suara yang tinggal,
            <br />
            bahkan setelah halaman terakhir.
          </h2>
          <p>{hero?.summary}</p>
          {hero && (
            <Go href={`/buku/${hero.slug}`} outline>
              Kenali {hero.title} <ArrowRight size={16} />
            </Go>
          )}
        </div>
        <div className="editorial-note">
          <span>01 /</span>
          <p>Pilihan sastra Indonesia</p>
          <Link href="/katalog?kategori=Novel%20Indonesia">
            Jelajahi koleksi <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      <Collection
        title="Baru hadir di katalog"
        subtitle="TEMUKAN YANG BERBEDA"
        books={[...live].sort((a, b) => b.added - a.added)}
        href="/katalog?urut=baru"
      />
      <section className="digital-banner">
        <div>
          <p className="eyebrow">FRITZORIA DIGITAL</p>
          <h2>Satu rak. Selalu bersamamu.</h2>
          <p>
            Jelajahi e-book pilihan dan nikmati reader dengan progres baca
            tersinkron di akun Anda.
          </p>
          <Go href="/rak-digital">
            Buka rak digital <ArrowRight size={16} />
          </Go>
        </div>
        <div className="digital-facts">
          <BookOpen size={32} />
          <p>
            Atur ukuran huruf
            <br />
            Simpan bookmark
            <br />
            Lanjutkan bacaan
          </p>
        </div>
      </section>
      <Collection
        title="Jelajah cerita dari berbagai dunia"
        subtitle="FIKSI & SASTRA"
        books={live.filter((b) => /Novel|Sastra|Fiksi|Manga/.test(b.category)).slice(6)}
        href="/katalog"
      />
      <Newsletter />
    </div>
  );
}

function Newsletter() {
  const { state, update } = useStore();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="newsletter">
      <div>
        <h2>Catat minat bacaanmu.</h2>
        <p>
          Daftarkan email untuk kabar koleksi baru dan promo voucher Fritzoria.
        </p>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const v = email.trim().toLowerCase();
          if (state.subscribed.includes(v)) {
            toast.info("Email sudah terdaftar.");
            return;
          }
          setBusy(true);
          try {
            const result = await subscribeRemoteNewsletter(v);
            update((s) => ({
              ...s,
              subscribed: s.subscribed.includes(v)
                ? s.subscribed
                : [...s.subscribed, v],
            }));
            setEmail("");
            toast.success(
              result === "exists"
                ? "Email sudah terdaftar di daftar kabar Fritzoria."
                : "Email berhasil didaftarkan.",
            );
          } catch (err) {
            toast.error(
              err instanceof Error ? err.message : "Email belum dapat disimpan.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <Input
          type="email"
          required
          aria-label="Email newsletter"
          placeholder="Alamat email"
          value={email}
          disabled={busy}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button type="submit" disabled={busy}>
          {busy ? "Menyimpan…" : "Simpan"} <ArrowRight size={15} />
        </Button>
      </form>
    </section>
  );
}

export function Catalog({
  wish = false,
  author,
}: {
  wish?: boolean;
  author?: string;
}) {
  const { books, state } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const q = params.get("q") || "";
  const cat = params.get("kategori") || "all";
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
  let list = live.filter(
    (b) =>
      (!wish || state.wish.includes(b.slug)) &&
      (!author || b.author === author.trim().replace(/\s+/g, " ")) &&
      (cat === "all" || b.category === cat) &&
      (format !== "ebook" || b.ebookPrice !== undefined) &&
      (lang === "all" || b.language === lang) &&
      (max === "all" || unit(b, format) <= Number(max)) &&
      (!stock || format === "ebook" || b.stock > 0) &&
      (!rated || ratingFor(b.slug, state.reviews).rating >= 4) &&
      (collection !== "pilihan" || b.featured) &&
      (collection !== "preorder" || b.preorder) &&
      (!q ||
        `${b.title} ${b.author} ${b.publisher} ${b.isbn}`
          .toLowerCase()
          .includes(q.toLowerCase())),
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
              : Number(b.featured) - Number(a.featured),
  );
  const pages = Math.max(1, Math.ceil(list.length / 12));
  const current = Math.min(page, pages);
  const shown = list.slice((current - 1) * 12, current * 12);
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
                : "Jelajahi semua buku";

  return (
    <div className="wrap">
      <Crumbs items={[[wish ? "Wishlist" : "Katalog", ""]]} />
      <PageHead
        title={title}
        eyebrow={author ? "KOLEKSI PENULIS" : "RAK FRITZORIA"}
        description={`${list.length} judul · Harga dan ketersediaan diperiksa saat checkout`}
      />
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
            <div className="filter-note">
              <Bookmark size={22} />
              <h4>Belum yakin memilih?</h4>
              <p>Simpan buku ke wishlist dan kembali kapan saja.</p>
            </div>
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
                ]}
              />
              <Button
                variant="ghost"
                aria-label="Tampilan grid"
                onClick={() => setView("grid")}
                aria-pressed={view === "grid"}
              >
                <Grid2X2 size={17} />
              </Button>
              <Button
                variant="ghost"
                aria-label="Tampilan daftar"
                onClick={() => setView("list")}
                aria-pressed={view === "list"}
              >
                <List size={17} />
              </Button>
            </div>
          </div>
          {shown.length ? (
            <div className={view === "list" ? "list-view" : ""}>
              <Grid
                books={shown}
                format={format === "ebook" ? "ebook" : "fisik"}
              />
            </div>
          ) : (
            <Blank
              title={
                wish
                  ? "Wishlist masih kosong"
                  : "Belum ada buku yang cocok"
              }
              text="Coba kategori lain atau ubah filter pencarian."
            />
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
  const buyDisabled =
    b.preorder || (format === "ebook" ? !ebookAllowed : !b.stock);
  const price = unit(b, format);
  const related = books.filter(
    (x) => x.slug !== slug && !x.hidden && x.category === b.category,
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
        <div>
          <div className="product-cover">
            <Cover book={b} />
          </div>
          <p className="cover-caption">Sampul edisi pada sumber katalog</p>
          <Button
            variant="outline"
            className="wide"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href);
                toast.success("Tautan buku disalin.");
              } catch {
                toast.error(
                  "Tidak dapat menyalin. Salin alamat dari bilah browser.",
                );
              }
            }}
          >
            <Share2 size={16} /> Bagikan buku
          </Button>
        </div>
        <div className="product-info">
          <Link
            className="eyebrow"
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
            <ArrowRight size={15} />
          </Link>
          <div className="product-rating">
            <Star size={17} />
            {r.count ? (
              <>
                <strong>{r.rating.toFixed(1)}</strong>
                <span>{r.count} ulasan terverifikasi</span>
              </>
            ) : (
              <span>Belum ada ulasan</span>
            )}
            <span className="dot-sep">·</span>
            <span>{b.language}</span>
          </div>
          <p className="product-summary">{b.summary}</p>
          <label className="field-title">Pilih format</label>
          <RadioGroup
            value={format}
            onValueChange={(v) => {
              setFormat(v as Format);
              setQty(1);
            }}
            className="format-options"
          >
            <label className={format === "fisik" ? "chosen" : ""}>
              <RadioGroupItem value="fisik" />
              <span>
                <strong>Buku fisik</strong>
                <small>{money(b.price)}</small>
              </span>
              <BookOpen size={21} />
            </label>
            {b.ebookPrice !== undefined && (
              <label className={format === "ebook" ? "chosen" : ""}>
                <RadioGroupItem value="ebook" />
                <span>
                  <strong>E-book</strong>
                  <small>{money(b.ebookPrice)}</small>
                </span>
                <Bookmark size={21} />
              </label>
            )}
          </RadioGroup>
          {format === "ebook" && !ebookAllowed && (
            <p className="notice">
              Pembelian e-book belum tersedia untuk judul ini. Reader lengkap
              tetap tersedia untuk bacaan klasik gratis.
            </p>
          )}
          {format === "ebook" && ebookAllowed && (
            <p className="notice">
              E-book tersedia tanpa ongkir melalui pembayaran online Xendit dan
              langsung aktif di Rak digital Anda.
            </p>
          )}
          <dl className="book-meta">
            <div>
              <dt>Penerbit</dt>
              <dd>{b.publisher || "Lihat sumber katalog"}</dd>
            </div>
            <div>
              <dt>ISBN edisi fisik</dt>
              <dd>{b.isbn || "Belum terverifikasi"}</dd>
            </div>
            <div>
              <dt>Halaman</dt>
              <dd>{b.pages || "Belum terverifikasi"}</dd>
            </div>
            <div>
              <dt>Bahasa</dt>
              <dd>{b.language}</dd>
            </div>
          </dl>
          <Link
            href={b.source}
            target="_blank"
            rel="noreferrer"
            className="source-link"
          >
            Lihat sumber identitas buku ↗
          </Link>
        </div>
        <aside className="purchase-box">
          <p className="eyebrow">PILIHANMU</p>
          <h3>{format === "fisik" ? "Buku fisik" : "E-book"}</h3>
          <div className="product-price">{money(price)}</div>
          {format === "fisik" && b.originalPrice > b.price && (
            <p className="muted">
              <s>{money(b.originalPrice)}</s>{" "}
              <span className="small-tag">
                Hemat {Math.round((1 - b.price / b.originalPrice) * 100)}%
              </span>
            </p>
          )}
          <p className="stock-line">
            {format === "ebook"
              ? ebookAllowed
                ? "Tersedia · akses instan setelah pembayaran online"
                : "Pembelian e-book belum tersedia"
              : b.stock
                ? `${b.stock} tersedia`
                : "Stok habis"}
          </p>
          {b.preorder && (
            <p className="notice">
              Preorder belum dapat dipesan · estimasi tersedia{" "}
              {b.releaseDate || "menunggu jadwal"}
            </p>
          )}
          {format === "fisik" && (
            <div className="quantity">
              <button
                disabled={qty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Kurangi jumlah"
              >
                <Minus size={16} />
              </button>
              <span>{qty}</span>
              <button
                disabled={qty >= b.stock}
                onClick={() => setQty((q) => Math.min(b.stock, q + 1))}
                aria-label="Tambah jumlah"
              >
                <Plus size={16} />
              </button>
            </div>
          )}
          <div className="subtotal-line">
            <span>Subtotal</span>
            <strong>{money(price * qty)}</strong>
          </div>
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
              if (add(slug, format, qty))
                router.push(
                  state.session ? "/checkout" : "/masuk?next=/checkout",
                );
            }}
          >
            Beli sekarang
          </Button>
          <button className="wishlist-action" onClick={() => wish(slug)}>
            <Heart
              size={17}
              fill={state.wish.includes(slug) ? "currentColor" : "none"}
            />
            {state.wish.includes(slug)
              ? "Tersimpan di wishlist"
              : "Simpan ke wishlist"}
          </button>
          <div className="shipping-check">
            <Truck size={20} />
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
                  aria-label="Kota tujuan"
                  placeholder="Kota tujuan"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setEstimate(false);
                  }}
                />
                <Button type="submit" variant="outline">
                  Cek
                </Button>
                {estimate && (
                  <p className="muted">
                    {city}: reguler Rp18.000, ekspres Rp30.000 (gratis ongkir
                    mulai Rp250.000).
                  </p>
                )}
              </form>
            ) : (
              <p className="muted">
                {ebookAllowed
                  ? "Tanpa ongkir — langsung muncul di Rak digital setelah pembayaran terkonfirmasi."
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
            <p className="muted">
              Ringkasan editorial Fritzoria. Metadata mengikuti edisi pada
              sumber; informasi yang belum dapat diverifikasi ditampilkan apa
              adanya.
            </p>
          </TabsContent>
          <TabsContent value="ulasan">
            <h2>Catatan para pembaca</h2>
            {!rs.length && (
              <p className="muted">
                Belum ada ulasan. Pembeli dengan pesanan terkonfirmasi dapat
                menulis ulasan di sini.
              </p>
            )}
            {rs.map((item) => (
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
                    ["5", "5 — Sangat suka"],
                    ["4", "4 — Suka"],
                    ["3", "3 — Cukup"],
                    ["2", "2 — Kurang"],
                    ["1", "1 — Tidak suka"],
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
      {related.length > 0 && (
        <Collection
          title="Masih dalam rak yang sama"
          subtitle={b.category}
          books={related}
          href={`/katalog?kategori=${encodeURIComponent(b.category)}`}
        />
      )}
    </div>
  );
}

export function Authors() {
  const { books } = useStore();
  const [q, setQ] = useState("");
  const authors = [
    ...new Set(books.filter((b) => !b.hidden).map((b) => b.author)),
  ]
    .filter((a) => a.toLowerCase().includes(q.toLowerCase()))
    .sort();
  return (
    <div className="wrap">
      <Crumbs items={[["Penulis", ""]]} />
      <PageHead
        title="Kenali penulis di rak kita"
        eyebrow="DI BALIK SETIAP CERITA"
      />
      <Input
        aria-label="Cari penulis"
        className="author-search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Cari nama penulis"
      />
      <div className="author-grid">
        {authors.map((a) => (
          <Link href={`/penulis/${encodeURIComponent(a)}`} key={a}>
            <span className="initials">
              {a
                .split(" ")
                .map((s) => s[0])
                .slice(0, 2)
                .join("")}
            </span>
            <h3>{a}</h3>
            <p>
              {books.filter((b) => b.author === a && !b.hidden).length} judul di
              katalog
            </p>
            <ArrowRight size={19} />
          </Link>
        ))}
      </div>
      {!authors.length && <p>Tidak ada penulis yang cocok.</p>}
    </div>
  );
}
