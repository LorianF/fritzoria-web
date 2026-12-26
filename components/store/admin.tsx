"use client";
import Link from "next/link";
import NextImage from "next/image";
import dynamic from "next/dynamic";
import { useState, useRef, useEffect, type ReactNode } from "react";
import { toast } from "sonner";
import {
  LayoutDashboard,
  BookOpen,
  Package,
  Users,
  Ticket,
  Star,
  MessageSquare,
  Plus,
  Minus,
  Download,
  Mail,
  ArrowLeft,
  Settings,
  Tags,
} from "lucide-react";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useStore } from "./provider";
import { Button, Input, Go, Cover, PageHead, Pick } from "./shared";
import { Confirm } from "./account";
import {
  money,
  slugify,
  isPaid,
  isEbookComingSoon,
  validISBN,
} from "@/lib/store/logic";
import type {
  Book,
  BookWaitlistEntry,
  Profile,
  ReadingMoodId,
  StoreSettings,
} from "@/lib/store/types";
import {
  buildBuyerOrderUpdateWhatsAppUrl,
  formatWhatsAppDisplay,
  SOCIAL_PLATFORMS,
} from "@/lib/store/contact";
import { READING_MOODS } from "@/lib/store/reading-meta";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  saveBook,
  setBookHidden,
  updateBookStock,
  deleteBook,
  bookError,
} from "@/lib/supabase/admin-books";
import {
  createRemoteVoucher,
  deleteRemoteVoucher,
  loadBookWaitlist,
  loadNewsletterSubscribers,
  moderateRemoteReview,
  saveStoreBanner,
  saveStoreSettings,
  toggleRemoteVoucher,
  type NewsletterSubscriber,
} from "@/lib/supabase/store-features";
import {
  ordersToCsv,
  subscribersToCsv,
  waitlistToCsv,
} from "@/lib/store/admin-analytics";
import { CategoriesPanel, useCategories } from './categories';
import { AdminSupport } from './support';
import { SocialLinks, WhatsAppIcon } from './social-links';

const AdminSalesChart = dynamic(
  () => import("./admin-charts").then((m) => m.AdminSalesChart),
  { ssr: false },
);
const sections = [
  ["Ringkasan", "", LayoutDashboard],
  ["Buku & stok", "produk", BookOpen],
  ["Kategori", "kategori", Tags],
  ["Pesanan", "pesanan", Package],
  ["Pelanggan", "pelanggan", Users],
  ["Promo & banner", "promo", Ticket],
  ["Ulasan", "ulasan", Star],
  ["Pesan bantuan", "bantuan", MessageSquare],
  ["Pengaturan toko", "pengaturan", Settings],
] as const;

function StoreSettingsPanel({
  initialSettings,
  busy,
  onSave,
}: {
  initialSettings: StoreSettings;
  busy: boolean;
  onSave: (next: StoreSettings) => Promise<void>;
}) {
  const [draft, setDraft] = useState<StoreSettings>(initialSettings);
  const [formError, setFormError] = useState("");
  const updateField = <K extends keyof StoreSettings>(
    key: K,
    value: StoreSettings[K],
  ) => {
    setFormError("");
    setDraft((prev) => ({ ...prev, [key]: value }));
  };
  return (
    <>
      <form
        className="panel form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          setFormError("");
          void onSave(draft).catch((err) => {
            setFormError(bookError(err));
          });
        }}
      >
        <div className="span-two">
          <h2>Identitas, WhatsApp & Media Sosial</h2>
          <p className="muted small">
            Perubahan tersimpan langsung di database dan langsung tampil di
            beranda, footer, halaman kontak, detail buku, pelacakan pesanan,
            serta metadata toko. Kosongkan tautan media sosial yang belum aktif
            agar tombol tetap akurat.
          </p>
        </div>
        <label className="span-two">
          Pesan utama beranda
          <Input
            required
            maxLength={500}
            value={draft.homeBanner}
            disabled={busy}
            onChange={(e) => updateField("homeBanner", e.target.value)}
          />
        </label>
        <label>
          Nomor WhatsApp CS
          <Input
            required
            maxLength={24}
            placeholder="085349851329"
            value={draft.whatsapp}
            disabled={busy}
            onChange={(e) => updateField("whatsapp", e.target.value)}
          />
          <small className="muted">
            Tampil di toko: {formatWhatsAppDisplay(draft.whatsapp)}
          </small>
        </label>
        <label>
          Jam layanan CS
          <Input
            maxLength={120}
            placeholder="Setiap hari, 09.00 - 21.00 WIB"
            value={draft.hours}
            disabled={busy}
            onChange={(e) => updateField("hours", e.target.value)}
          />
        </label>
        <label className="span-two">
          Email kontak toko (opsional)
          <Input
            type="email"
            maxLength={254}
            placeholder="halo@fritzoria.id"
            value={draft.email}
            disabled={busy}
            onChange={(e) => updateField("email", e.target.value)}
          />
        </label>
        {SOCIAL_PLATFORMS.map((platform) => (
          <label key={platform.id}>
            {platform.label} (opsional)
            <Input
              type="url"
              maxLength={500}
              placeholder={platform.placeholder}
              value={draft[platform.id]}
              disabled={busy}
              onChange={(e) => updateField(platform.id, e.target.value)}
            />
          </label>
        ))}
        {formError && (
          <p className="form-error span-two" role="alert">
            {formError}
          </p>
        )}
        <div className="span-two button-row">
          <Button type="submit" disabled={busy}>
            {busy ? "Menyimpan…" : "Simpan pengaturan toko"}
          </Button>
        </div>
      </form>

      <section className="panel" aria-label="Pratinjau tombol media sosial">
        <h2>Pratinjau tombol media sosial</h2>
        <p className="muted small">
          Hanya saluran dengan tautan resmi HTTPS yang valid (serta WhatsApp)
          yang ditampilkan ke pengunjung.
        </p>
        <div className="admin-social-preview" style={{ marginTop: 14 }}>
          <p className="contact-direct-label">Tampilan halaman Kontak & Bantuan</p>
          <SocialLinks variant="surface" settings={draft} />
        </div>
        <div className="admin-social-preview-dark" style={{ marginTop: 14 }}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>
            Tampilan Footer (Navy)
          </p>
          <SocialLinks variant="footer" settings={draft} />
        </div>
      </section>
    </>
  );
}
function DataTable({
  heads,
  children,
}: {
  heads: string[];
  children: ReactNode;
}) {
  return (
    <div className="data-table">
      <Table>
        <TableHeader>
          <TableRow>
            {heads.map((h) => (
              <TableHead key={h}>{h}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  );
}
export function Admin({ section = "" }: { section?: string }) {
  const {
    state,
    ready,
    accountReady,
    isAdmin,
    books,
    booksReady,
    booksError,
    refreshBooks,
    acceptBooks,
    transition,
    ordersReady,
    ordersError,
    refreshOrders,
    refreshStoreMeta,
  } = useStore();
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState<Profile[]>([]);
  const [customersError, setCustomersError] = useState("");
  const [customersReady, setCustomersReady] = useState(false);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [subscribersReady, setSubscribersReady] = useState(false);
  const [waitlist, setWaitlist] = useState<BookWaitlistEntry[]>([]);
  const [waitlistReady, setWaitlistReady] = useState(false);
  const [methodFilter, setMethodFilter] = useState("all");
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    getSupabaseBrowserClient().from("profiles").select("email,name,phone").order("created_at")
      .then(({data,error}) => {
        if (!active) return;
        if (error) setCustomersError("Pelanggan tidak dapat dimuat. Muat ulang halaman.");
        else { setCustomers(data || []); setCustomersError(""); }
        setCustomersReady(true);
      });
    loadNewsletterSubscribers()
      .then((list) => {
        if (active) setSubscribers(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSubscribersReady(true);
      });
    loadBookWaitlist()
      .then((list) => {
        if (active) setWaitlist(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setWaitlistReady(true);
      });
    return () => { active = false; };
  }, [isAdmin]);
  const [editing, setEditing] = useState<Book | null | undefined>(undefined);
  const [order, setOrder] = useState<string | null>(null);
  const [trackingCourier, setTrackingCourier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const filteredBooks = books
    .filter(
      (b) =>
        `${b.title} ${b.author} ${b.isbn || ""}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()) &&
        (category === "all" || b.category === category) &&
        (filter === "all" ||
          (filter === "active" && !b.hidden) ||
          (filter === "hidden" && b.hidden) ||
          (filter === "low" && b.stock < 5) ||
          (filter === "preorder" && b.preorder)),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title, "id")
        : sort === "stock"
          ? a.stock - b.stock
          : b.added - a.added,
    );
  const pages = Math.max(1, Math.ceil(filteredBooks.length / 15));
  const currentPage = Math.min(page, pages);
  const mutate = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toast.error(bookError(error));
    } finally {
      setBusy(false);
    }
  };
  if (!ready || !accountReady)
    return <p className="loading-state">Memeriksa akses admin…</p>;
  if (!state.session)
    return (
      <div className="admin-gate">
        <span className="brand-mark">f.</span>
        <h1>Studio Fritzoria</h1>
        <p>
          Masuk menggunakan akun Supabase yang memiliki role admin untuk
          mengelola toko.
        </p>
        <Go href="/masuk?next=/admin">Masuk ke akun</Go>
        <Go href="/" outline>
          Kembali ke toko
        </Go>
      </div>
    );
  if (!isAdmin)
    return (
      <div className="admin-gate">
        <span className="brand-mark">f.</span>
        <h1>Akses dibatasi</h1>
        <p>Akun {state.session} tidak memiliki izin mengelola Fritzoria.</p>
        <Go href="/">Kembali ke toko</Go>
      </div>
    );
  const paid = state.orders.filter(isPaid);
  const currentOrder = state.orders.find((o) => o.id === order);
  const titles = sections.find(([, s]) => s === section)?.[0] || "Ringkasan";
  const lowStockBooks = books
    .filter((b) => !b.hidden && b.stock < 5)
    .sort((a, b) => a.stock - b.stock);
  const unreadableEbooks = books.filter(
    (b) => !b.hidden && isEbookComingSoon(b),
  );
  const filteredOrders = state.orders.filter(
    (o) =>
      (filter === "all" || o.status === filter) &&
      (methodFilter === "all" ||
        (methodFilter === "COD" && o.method === "COD") ||
        (methodFilter === "Xendit" && o.method.startsWith("Xendit"))) &&
      `${o.id} ${o.name} ${o.email} ${o.trackingNumber || ""}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  function downloadCsv(filename: string, csv: string) {
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  return (
    <SidebarProvider>
      <Sidebar className="admin-sidebar">
        <SidebarHeader>
          <Link href="/admin" className="brand">
            <span className="brand-mark">f.</span>
            <span>
              Fritzoria<small className="brand-caption">Studio</small>
            </span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarMenu>
              {sections.map(([name, s, I]) => (
                <SidebarMenuItem key={s}>
                  <SidebarMenuButton asChild isActive={section === s}>
                    <Link href={`/admin${s ? "/" + s : ""}`}>
                      <I size={18} />
                      <span>{name}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <Link href="/" className="text-link">
            <ArrowLeft size={17} /> Kembali ke toko
          </Link>
          <p className="small muted">Akses admin terverifikasi</p>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="admin-header">
          <SidebarTrigger />
          <span>Fritzoria / {titles}</span>
          <span className="small-tag">Admin</span>
        </header>
        <div className="admin-main">
          <PageHead
            title={titles}
            description="Kelola katalog dan operasional Fritzoria."
          />
          {["", "pesanan", "pelanggan"].includes(section) && (!ordersReady || ordersError) && <p className="notice" role="status">{ordersError || "Memuat pesanan…"} {ordersError && <Button onClick={() => void refreshOrders()}>Coba lagi</Button>}</p>}
          {["", "pelanggan"].includes(section) && (!customersReady || customersError) && <p className="notice" role="status">{customersError || "Memuat pelanggan…"}</p>}
          {section === "" && (
            <>
              <div className="stat-grid four">
                <div>
                  <strong>
                    {money(paid.reduce((n, o) => n + o.total, 0))}
                  </strong>
                  <span>Pendapatan terkonfirmasi (Xendit & COD), di luar retur</span>
                </div>
                <div>
                  <strong>{ordersReady && !ordersError ? state.orders.length : "-"}</strong>
                  <span>Pesanan akun pelanggan</span>
                </div>
                <div>
                  <strong>{books.filter((b) => !b.hidden).length}</strong>
                  <span>Buku aktif</span>
                </div>
                <div>
                  <strong>{customersReady && !customersError ? customers.length : "-"}</strong>
                  <span>Akun terdaftar</span>
                </div>
              </div>
              <div className="admin-columns">
                <section className="panel">
                  <h2>Pesanan terbaru</h2>
                  {state.orders.slice(0, 6).map((o) => (
                    <button
                      className="admin-order-mini"
                      key={o.id}
                      onClick={() => setOrder(o.id)}
                    >
                      <span>
                        {o.id}
                        <small>
                          {o.name} · {o.status}
                        </small>
                      </span>
                      <strong>{money(o.total)}</strong>
                    </button>
                  ))}
                  {!state.orders.length && (
                    <p className="muted">
                      Belum ada transaksi. Coba checkout dari toko untuk mengisi
                      dashboard ini.
                    </p>
                  )}
                </section>
                <section className="panel">
                  <h2>Perlu perhatian</h2>
                  <p>
                    {books.filter((b) => !b.hidden && b.stock < 5).length} buku
                    dengan stok di bawah 5
                  </p>
                  <p>
                    {unreadableEbooks.length} buku dengan e-book tanpa naskah
                  </p>
                  <p>
                    {state.orders.filter((o) => o.status === "Diproses").length}{" "}
                    pesanan menunggu pengiriman
                  </p>
                  <p>
                    {
                      state.orders.filter((o) => o.status === "Menunggu verifikasi")
                        .length
                    }{" "}
                    pesanan perlu verifikasi pembayaran
                  </p>
                  <p>
                    {
                      state.orders.filter((o) => o.status === "Retur diajukan")
                        .length
                    }{" "}
                    permintaan retur
                  </p>
                  <p>
                    {waitlistReady ? waitlist.length : "-"} permintaan daftar
                    tunggu stok / preorder
                  </p>
                  <Go href="/admin/pesanan" outline>
                    Kelola pesanan
                  </Go>
                </section>
              </div>
              <AdminSalesChart orders={state.orders} />
              {lowStockBooks.length > 0 && (
                <section className="panel">
                  <div className="section-head">
                    <div>
                      <h2>Stok menipis (&lt; 5 eksemplar)</h2>
                    </div>
                    <Go href="/admin/produk" outline>
                      Semua produk
                    </Go>
                  </div>
                  <div className="low-stock-list">
                    {lowStockBooks.slice(0, 6).map((b) => (
                      <div className="low-stock-row" key={b.slug}>
                        <div>
                          <strong>{b.title}</strong>
                          <small className="muted">
                            {b.author} · Tersisa {b.stock} buku
                          </small>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            void mutate(async () => {
                              acceptBooks([await updateBookStock(b.slug, b.stock + 5)]);
                              toast.success(`Stok ${b.title} ditambah +5.`);
                            })
                          }
                        >
                          +5 stok
                        </Button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
          {section === "produk" && (
            <>
              {booksError && (
                <p role="alert" className="notice">
                  {booksError}
                </p>
              )}
              {!booksReady && <p role="status">Memuat katalog…</p>}
              <div className="catalog-tools">
                <Input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Cari produk admin"
                  placeholder="Cari judul, penulis, ISBN"
                />
                <Button
                  variant="outline"
                  disabled={!booksReady || busy}
                  onClick={() => void refreshBooks()}
                >
                  Muat ulang
                </Button>
                <Button
                  disabled={!booksReady || !!booksError || busy}
                  onClick={() => setEditing(null)}
                >
                  <Plus size={16} /> Tambah buku
                </Button>
              </div>
              <div className="catalog-tools">
                <Pick
                  label="Status buku"
                  value={filter}
                  onChange={(v) => {
                    setFilter(v);
                    setPage(1);
                  }}
                  options={[
                    ["all", "Semua status"],
                    ["active", "Aktif"],
                    ["hidden", "Diarsipkan"],
                    ["low", "Stok di bawah 5"],
                    ["preorder", "Preorder"],
                  ]}
                />
                <Pick
                  label="Kategori buku"
                  value={category}
                  onChange={(v) => {
                    setCategory(v);
                    setPage(1);
                  }}
                  options={[
                    ["all", "Semua kategori"],
                    ...[...new Set(books.map((b) => b.category))]
                      .sort()
                      .map((c) => [c, c] as [string, string]),
                  ]}
                />
                <Pick
                  label="Urutan buku"
                  value={sort}
                  onChange={(v) => {
                    setSort(v);
                    setPage(1);
                  }}
                  options={[
                    ["newest", "Terbaru"],
                    ["title", "Judul A–Z"],
                    ["stock", "Stok terendah"],
                  ]}
                />
              </div>
              {booksReady && !booksError && (
                <p className="muted">{filteredBooks.length} buku ditemukan</p>
              )}
              <DataTable
                heads={[
                  "Buku",
                  "Kategori",
                  "Harga fisik",
                  "Stok",
                  "Status",
                  "Tindakan",
                ]}
              >
                {(booksReady && !booksError
                  ? filteredBooks.slice(
                      (currentPage - 1) * 15,
                      currentPage * 15,
                    )
                  : []
                ).map((b) => (
                  <TableRow key={b.slug}>
                    <TableCell>
                      <div className="table-book">
                        <Cover book={b} />
                        <span>
                          <strong>{b.title}</strong>
                          <small>{b.author}</small>
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>{b.category}</TableCell>
                    <TableCell>{money(b.price)}</TableCell>
                    <TableCell>
                      <div className="stock-quick">
                        <button
                          type="button"
                          aria-label={`Kurangi stok ${b.title}`}
                          disabled={busy || b.stock <= 0}
                          onClick={() =>
                            void mutate(async () => {
                              acceptBooks([await updateBookStock(b.slug, b.stock - 1)]);
                            })
                          }
                        >
                          <Minus size={13} aria-hidden="true" />
                        </button>
                        <span className={b.stock < 5 ? "stock-low" : ""}>{b.stock}</span>
                        <button
                          type="button"
                          aria-label={`Tambah stok ${b.title}`}
                          disabled={busy}
                          onClick={() =>
                            void mutate(async () => {
                              acceptBooks([await updateBookStock(b.slug, b.stock + 1)]);
                            })
                          }
                        >
                          <Plus size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="button-row">
                        <span className="small-tag">
                          {b.hidden
                            ? "Diarsipkan"
                            : b.preorder
                              ? "Preorder"
                              : "Aktif"}
                        </span>
                        {isEbookComingSoon(b) && (
                          <span className="small-tag status-alert">
                            E-book tanpa naskah
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="button-row">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => setEditing(b)}
                        >
                          Ubah
                        </Button>
                        <Confirm
                          title={b.hidden ? "Aktifkan buku?" : "Arsipkan buku?"}
                          text="Identitas dan riwayat pesanan tetap dipertahankan."
                          action={() =>
                            void mutate(async () => {
                              acceptBooks([
                                await setBookHidden(b.slug, !b.hidden),
                              ]);
                              toast.success(
                                b.hidden
                                  ? "Buku diaktifkan."
                                  : "Buku diarsipkan.",
                              );
                            })
                          }
                        >
                          <Button size="sm" variant="ghost" disabled={busy}>
                            {b.hidden ? "Aktifkan" : "Arsipkan"}
                          </Button>
                        </Confirm>
                        <Confirm
                          title={`Hapus permanen “${b.title}”?`}
                          text="Buku beserta wishlist dan ulasannya akan dihapus. Tindakan ini tidak dapat dibatalkan. Buku yang terkait pesanan harus diarsipkan."
                          action={() =>
                            void mutate(async () => {
                              await deleteBook(b.slug);
                              acceptBooks([], b.slug);
                              toast.success("Buku dihapus permanen.");
                            })
                          }
                        >
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busy}
                          >
                            Hapus
                          </Button>
                        </Confirm>
                        <Link
                          href={`/buku/${b.slug}`}
                          className="text-link small"
                          aria-label={`Lihat ${b.title}`}
                        >
                          Lihat
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </DataTable>
              {booksReady && !booksError && !filteredBooks.length && (
                <p className="empty-table">
                  Tidak ada buku yang cocok. Ubah filter atau tambahkan buku
                  baru.
                </p>
              )}
              <div className="button-row">
                <Button
                  variant="outline"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Sebelumnya
                </Button>
                <span>
                  Halaman {currentPage} dari {pages}
                </span>
                <Button
                  variant="outline"
                  disabled={currentPage >= pages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Berikutnya
                </Button>
              </div>
              <section className="panel" style={{ marginTop: 26 }}>
                <div className="section-head">
                  <div>
                    <h2>Daftar tunggu stok ({waitlist.length})</h2>
                    <p className="muted small">
                      Pembaca yang meminta pengingat saat buku habis atau
                      preorder tersedia kembali.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!waitlist.length}
                    onClick={() => {
                      const stamp = new Date().toISOString().slice(0, 10);
                      downloadCsv(
                        `fritzoria-waitlist-${stamp}.csv`,
                        waitlistToCsv(waitlist),
                      );
                      toast.success("Daftar tunggu stok diekspor ke CSV.");
                    }}
                  >
                    <Download size={15} aria-hidden="true" /> Export CSV
                  </Button>
                </div>
                {!waitlistReady ? (
                  <p className="muted">Memuat daftar tunggu stok…</p>
                ) : waitlist.length ? (
                  <div className="low-stock-list">
                    {waitlist.slice(0, 25).map((entry) => (
                      <div className="low-stock-row" key={entry.id}>
                        <div>
                          <strong>{entry.email}</strong>
                          <small className="muted">
                            {books.find((b) => b.slug === entry.bookSlug)
                              ?.title || entry.bookSlug}
                          </small>
                        </div>
                        <small className="muted">
                          {new Date(entry.createdAt).toLocaleDateString("id-ID")}
                        </small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted">
                    Belum ada permintaan daftar tunggu stok atau preorder.
                  </p>
                )}
              </section>
            </>
          )}
          {section === "kategori" && (
            <CategoriesPanel />
          )}
          {section === "pesanan" && (
            <>
              <div className="catalog-tools">
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari ID, nama, email, atau resi"
                  aria-label="Cari pesanan admin"
                />
                <Pick
                  value={methodFilter}
                  onChange={setMethodFilter}
                  label="Filter metode bayar"
                  options={[
                    ["all", "Semua metode"],
                    ["COD", "COD"],
                    ["Xendit", "Xendit Online"],
                  ]}
                />
                <Pick
                  value={filter}
                  onChange={setFilter}
                  label="Filter status admin"
                  options={[
                    "all",
                    "Menunggu pembayaran",
                    "Menunggu verifikasi",
                    "Pembayaran gagal",
                    "Diproses",
                    "Dikirim",
                    "Selesai",
                    "Dibatalkan",
                    "Retur diajukan",
                    "Dikembalikan",
                  ].map((s) => [s, s === "all" ? "Semua status" : s])}
                />
                <Button
                  variant="outline"
                  disabled={!filteredOrders.length}
                  onClick={() => {
                    const stamp = new Date().toISOString().slice(0, 10);
                    downloadCsv(`fritzoria-pesanan-${stamp}.csv`, ordersToCsv(filteredOrders));
                    toast.success(`${filteredOrders.length} pesanan diekspor ke CSV.`);
                  }}
                >
                  <Download size={15} /> Export CSV
                </Button>
              </div>
              <DataTable
                heads={[
                  "Pesanan",
                  "Pelanggan",
                  "Tanggal",
                  "Total",
                  "Status",
                  "Tindakan",
                ]}
              >
                {filteredOrders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell>
                        {o.id}
                        <small className="block muted">{o.method}</small>
                      </TableCell>
                      <TableCell>
                        {o.name}
                        <small className="block muted">{o.email}</small>
                      </TableCell>
                      <TableCell>
                        {new Date(o.date).toLocaleDateString("id-ID")}
                      </TableCell>
                      <TableCell>{money(o.total)}</TableCell>
                      <TableCell>
                        <span className="small-tag">{o.status}</span>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setOrder(o.id);
                            setTrackingCourier(o.trackingCourier || "");
                            setTrackingNumber(o.trackingNumber || "");
                          }}
                        >
                          Kelola
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
              </DataTable>
              {!state.orders.length && (
                <p className="empty-table">{ordersReady && !ordersError ? "Belum ada pesanan." : "Menunggu data pesanan dari server."}</p>
              )}
            </>
          )}
          {section === "pelanggan" && (
            <DataTable heads={["Nama", "Email", "Pesanan", "Pembayaran terkonfirmasi"]}>
              {customers.map((p) => (
                <TableRow key={p.email}>
                  <TableCell>{p.name}</TableCell>
                  <TableCell>{p.email}</TableCell>
                  <TableCell>
                    {state.orders.filter((o) => o.email === p.email).length}
                  </TableCell>
                  <TableCell>
                    {money(
                      paid
                        .filter((o) => o.email === p.email)
                        .reduce((n, o) => n + o.total, 0),
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </DataTable>
          )}
          {section === "promo" && (
            <>
              <form
                className="panel form-stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const banner = String(
                    new FormData(e.currentTarget).get("banner") || "",
                  ).trim();
                  if (!banner) return;
                  void mutate(async () => {
                    await saveStoreBanner(banner);
                    await refreshStoreMeta();
                    toast.success("Banner beranda disimpan ke server.");
                  });
                }}
              >
                <h2>Pesan utama beranda</h2>
                <label>
                  Judul banner
                  <Input
                    key={state.banner}
                    name="banner"
                    required
                    maxLength={85}
                    defaultValue={state.banner}
                    disabled={busy}
                  />
                </label>
                <Button type="submit" disabled={busy}>
                  {busy ? "Menyimpan…" : "Simpan banner"}
                </Button>
              </form>
              <div className="panel">
                <h2>Voucher toko (server-side)</h2>
                <p className="muted">
                  Voucher aktif dapat digunakan pembeli saat checkout COD maupun
                  Xendit Live dan divalidasi langsung di database.
                </p>
                {state.vouchers.map((v) => (
                  <div key={v.code} className="voucher-admin">
                    <div>
                      <strong>{v.code}</strong>
                      <p>{v.description}</p>
                      <small className="muted">
                        Dipakai: {v.usedCount || 0}
                        {v.quota != null ? ` / ${v.quota}` : " (tanpa batas kuota)"}
                        {v.expiresAt
                          ? ` · Berlaku s/d ${new Date(v.expiresAt).toLocaleDateString("id-ID")}`
                          : ""}
                      </small>
                    </div>
                    <div className="button-row">
                      <Switch
                        checked={v.active}
                        disabled={busy}
                        aria-label={`Aktifkan ${v.code}`}
                        onCheckedChange={(value) =>
                          void mutate(async () => {
                            await toggleRemoteVoucher(v.code, value);
                            await refreshStoreMeta();
                            toast.success(
                              `Voucher ${v.code} ${value ? "diaktifkan" : "dinonaktifkan"}.`,
                            );
                          })
                        }
                      />
                      <Confirm
                        title={`Hapus voucher ${v.code}?`}
                        text="Voucher yang dihapus tidak dapat dipakai lagi pada transaksi baru."
                        action={() =>
                          void mutate(async () => {
                            await deleteRemoteVoucher(v.code);
                            await refreshStoreMeta();
                            toast.success(`Voucher ${v.code} dihapus.`);
                          })
                        }
                      >
                        <Button size="sm" variant="ghost" disabled={busy}>
                          Hapus
                        </Button>
                      </Confirm>
                    </div>
                  </div>
                ))}
                {!state.vouchers.length && (
                  <p className="muted">Belum ada voucher terdaftar.</p>
                )}
              </div>
              <form
                className="panel form-grid"
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const fd = new FormData(form);
                  const code = String(fd.get("code") || "").trim().toUpperCase();
                  const percent = Number(fd.get("percent"));
                  const min = Number(fd.get("min"));
                  const max = Number(fd.get("max"));
                  const quotaRaw = String(fd.get("quota") || "").trim();
                  const quota = quotaRaw ? Number(quotaRaw) : null;
                  const expiresRaw = String(fd.get("expiresAt") || "").trim();
                  const expiresAt = expiresRaw
                    ? new Date(`${expiresRaw}T23:59:59+07:00`).toISOString()
                    : null;
                  if (state.vouchers.some((v) => v.code === code)) {
                    toast.error("Kode sudah digunakan.");
                    return;
                  }
                  void mutate(async () => {
                    await createRemoteVoucher({
                      code,
                      percent,
                      min,
                      max,
                      quota,
                      expiresAt,
                      description: `Hemat ${percent}%, maksimal ${money(max)}. Minimum ${money(min)}.`,
                    });
                    await refreshStoreMeta();
                    form.reset();
                    toast.success("Voucher tersimpan di database.");
                  });
                }}
              >
                <h2 className="span-two">Tambah voucher</h2>
                <label>
                  Kode
                  <Input
                    name="code"
                    required
                    pattern="[A-Za-z0-9]{3,20}"
                    disabled={busy}
                  />
                </label>
                <label>
                  Diskon (%)
                  <Input
                    name="percent"
                    type="number"
                    min={1}
                    max={100}
                    required
                    disabled={busy}
                  />
                </label>
                <label>
                  Minimum belanja
                  <Input
                    name="min"
                    type="number"
                    min={0}
                    required
                    disabled={busy}
                  />
                </label>
                <label>
                  Maksimum potongan
                  <Input
                    name="max"
                    type="number"
                    min={1}
                    required
                    disabled={busy}
                  />
                </label>
                <label>
                  Kuota pemakaian (opsional)
                  <Input
                    name="quota"
                    type="number"
                    min={1}
                    placeholder="Kosongkan untuk tanpa batas"
                    disabled={busy}
                  />
                </label>
                <label>
                  Berlaku sampai (opsional)
                  <Input name="expiresAt" type="date" disabled={busy} />
                </label>
                <Button type="submit" className="span-two" disabled={busy}>
                  {busy ? "Menyimpan…" : "Tambah voucher"}
                </Button>
              </form>
              <div className="panel">
                <div className="section-head">
                  <div>
                    <h2>
                      <Mail size={19} /> Pelanggan newsletter ({subscribers.length})
                    </h2>
                    <p className="muted small">
                      Email pembaca yang mendaftar melalui beranda Fritzoria.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!subscribers.length}
                    onClick={() => {
                      const stamp = new Date().toISOString().slice(0, 10);
                      downloadCsv(
                        `fritzoria-newsletter-${stamp}.csv`,
                        subscribersToCsv(subscribers),
                      );
                      toast.success("Daftar newsletter diekspor ke CSV.");
                    }}
                  >
                    <Download size={15} /> Export CSV
                  </Button>
                </div>
                {!subscribersReady ? (
                  <p className="muted">Memuat daftar newsletter…</p>
                ) : subscribers.length ? (
                  <div className="low-stock-list">
                    {subscribers.slice(0, 20).map((sub) => (
                      <div className="low-stock-row" key={sub.email}>
                        <strong>{sub.email}</strong>
                        <small className="muted">
                          {new Date(sub.created_at).toLocaleDateString("id-ID")}
                        </small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted">Belum ada email newsletter terdaftar.</p>
                )}
              </div>
            </>
          )}
          {section === "ulasan" && (
            <div className="panel">
              <h2>Ulasan pembeli terverifikasi</h2>
              {state.reviews.map((r) => (
                <div className="review-admin" key={r.id}>
                  <div>
                    <strong>
                      {books.find((b) => b.slug === r.slug)?.title || r.slug}
                    </strong>
                    <p>
                      {r.name} · {"★".repeat(r.rating)} ·{" "}
                      {new Date(r.date).toLocaleDateString("id-ID")}
                    </p>
                    <p>{r.text}</p>
                  </div>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void mutate(async () => {
                        await moderateRemoteReview(r.id, !r.hidden);
                        await refreshStoreMeta();
                        toast.success(
                          r.hidden
                            ? "Ulasan ditampilkan kembali."
                            : "Ulasan disembunyikan.",
                        );
                      })
                    }
                  >
                    {r.hidden ? "Tampilkan" : "Sembunyikan"}
                  </Button>
                </div>
              ))}
              {!state.reviews.length && (
                <p className="muted">Belum ada ulasan pembeli.</p>
              )}
            </div>
          )}
          {section === "bantuan" && (
            <AdminSupport />
          )}
          {section === "pengaturan" && (
            <StoreSettingsPanel
              key={JSON.stringify(state.settings)}
              initialSettings={state.settings}
              busy={busy}
              onSave={async (next) => {
                if (busy) return;
                setBusy(true);
                try {
                  await saveStoreSettings(next);
                  await refreshStoreMeta();
                  toast.success("Pengaturan toko dan media sosial disimpan.");
                } catch (error) {
                  toast.error(bookError(error));
                  throw error;
                } finally {
                  setBusy(false);
                }
              }}
            />
          )}
        </div>
      </SidebarInset>
      {editing !== undefined && (
        <BookEditor book={editing} close={() => setEditing(undefined)} />
      )}
      <Dialog open={!!currentOrder} onOpenChange={(v) => !v && setOrder(null)}>
        <DialogContent className="order-dialog">
          <DialogHeader>
            <DialogTitle>{currentOrder?.id}</DialogTitle>
            <DialogDescription>
              Kelola pesanan ({currentOrder?.method || "COD"}). Perubahan
              tersimpan langsung di database.
            </DialogDescription>
          </DialogHeader>
          {currentOrder && (
            <>
              <p>
                <strong>{currentOrder.name}</strong> · {currentOrder.email}
              </p>
              <p>
                Status: <strong>{currentOrder.status}</strong> · Metode:{" "}
                <strong>{currentOrder.method}</strong>
              </p>
              {currentOrder.paidAt && (
                <p className="muted small">
                  Dibayar: {new Date(currentOrder.paidAt).toLocaleString("id-ID")}
                </p>
              )}
              {currentOrder.lines.map((l) => (
                <p key={`${l.slug}-${l.format}`}>
                  {l.qty} × {l.title} · {l.format} · {money(l.price * l.qty)}
                </p>
              ))}
              <p>
                Total: <strong>{money(currentOrder.total)}</strong>
                {currentOrder.voucher
                  ? ` (Voucher ${currentOrder.voucher}: −${money(currentOrder.discount)})`
                  : ""}
              </p>
              {currentOrder.address && (
                <p className="muted">
                  {currentOrder.address.street}, {currentOrder.address.city}
                </p>
              )}
              {currentOrder.trackingNumber && (
                <p className="notice">
                  Resi tersimpan:{" "}
                  <strong>
                    {currentOrder.trackingCourier
                      ? `${currentOrder.trackingCourier} · `
                      : ""}
                    {currentOrder.trackingNumber}
                  </strong>
                </p>
              )}
              {currentOrder.returnReason && (
                <p className="notice">Retur: {currentOrder.returnReason}</p>
              )}
              {currentOrder.status === "Diproses" && (
                <div className="form-grid" style={{ marginBlock: 12 }}>
                  <label>
                    Ekspedisi (opsional)
                    <Input
                      value={trackingCourier}
                      onChange={(e) => setTrackingCourier(e.target.value)}
                      placeholder="Contoh: JNE Reguler"
                      maxLength={80}
                    />
                  </label>
                  <label>
                    Nomor resi (opsional)
                    <Input
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="Contoh: JNE1234567890"
                      maxLength={80}
                    />
                  </label>
                </div>
              )}
              <div className="button-row">
                {currentOrder.method === "COD" &&
                  currentOrder.status === "Menunggu pembayaran" && (
                    <Button
                      onClick={() =>
                        void transition(currentOrder.id, "Diproses")
                      }
                    >
                      Proses pesanan COD
                    </Button>
                  )}
                {currentOrder.status === "Menunggu verifikasi" && (
                  <Button
                    onClick={() => void transition(currentOrder.id, "Diproses")}
                  >
                    Verifikasi & proses pesanan
                  </Button>
                )}
                {currentOrder.status === "Diproses" && (
                  <Button
                    onClick={() =>
                      void transition(currentOrder.id, "Dikirim", "", {
                        trackingCourier,
                        trackingNumber,
                      })
                    }
                  >
                    Tandai dikirim
                  </Button>
                )}
                {currentOrder.status === "Dikirim" && (
                  <Button
                    onClick={() => void transition(currentOrder.id, "Selesai")}
                  >
                    {currentOrder.method === "COD"
                      ? "Konfirmasi diterima & COD dibayar"
                      : "Konfirmasi pesanan selesai"}
                  </Button>
                )}
                {currentOrder.status === "Retur diajukan" && (
                  <>
                    <Confirm
                      title="Barang retur sudah diterima?"
                      text="Stok akan dikembalikan. Pengembalian dana harus ditangani toko secara terpisah; tindakan ini tidak mentransfer uang."
                      action={() =>
                        void transition(currentOrder.id, "Dikembalikan")
                      }
                    >
                      <Button>Setujui retur</Button>
                    </Confirm>
                    <Button
                      variant="outline"
                      onClick={() =>
                        void transition(currentOrder.id, "Selesai")
                      }
                    >
                      Tolak retur
                    </Button>
                  </>
                )}
                {[
                  "Menunggu pembayaran",
                  "Menunggu verifikasi",
                  "Pembayaran gagal",
                  "Diproses",
                ].includes(currentOrder.status) && (
                  <Confirm
                    title="Batalkan pesanan ini?"
                    text="Stok fisik dan kuota voucher akan dikembalikan."
                    action={() =>
                      void transition(currentOrder.id, "Dibatalkan")
                    }
                  >
                    <Button variant="outline">Batalkan pesanan</Button>
                  </Confirm>
                )}
                {(() => {
                  const buyerWaUrl = currentOrder.address?.phone
                    ? buildBuyerOrderUpdateWhatsAppUrl(
                        currentOrder.address.phone,
                        {
                          id: currentOrder.id,
                          name:
                            currentOrder.address.name || currentOrder.name,
                          status: currentOrder.status,
                          courier: currentOrder.courier,
                          trackingCourier:
                            trackingCourier || currentOrder.trackingCourier,
                          trackingNumber:
                            trackingNumber || currentOrder.trackingNumber,
                        },
                      )
                    : "";
                  return buyerWaUrl ? (
                    <Button asChild variant="outline">
                      <a
                        href={buyerWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <WhatsAppIcon size={15} /> Kirim update via WhatsApp
                      </a>
                    </Button>
                  ) : null;
                })()}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}
function BookEditor({ book, close }: { book: Book | null; close: () => void }) {
  const { categories, loading: categoriesLoading, error: categoriesError, reload: reloadCategories } = useCategories();
  const [selectedCategory, setSelectedCategory] = useState(book?.category || '');
  const { books, acceptBooks } = useStore();
  const [cover, setCover] = useState(book?.cover || "");
  const [coverFile, setCoverFile] = useState<File>();
  const [coverLoading, setCoverLoading] = useState(false);
  const coverRequest = useRef(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [isEbook, setIsEbook] = useState(book?.ebookPrice !== undefined);
  const [manuscriptFile, setManuscriptFile] = useState<File>();
  const [clearManuscript, setClearManuscript] = useState(false);
  const [preorder, setPreorder] = useState(!!book?.preorder);
  const [selectedMoods, setSelectedMoods] = useState<ReadingMoodId[]>(
    book?.moods || [],
  );
  return (
    <Dialog open onOpenChange={(v) => !v && !saving && close()}>
      <DialogContent className="book-editor">
        <DialogHeader>
          <DialogTitle>{book ? "Ubah buku" : "Tambah buku"}</DialogTitle>
          <DialogDescription>
            Lengkapi informasi, harga, dan ketersediaan buku. Perubahan akan
            tampil di katalog setelah disimpan.
          </DialogDescription>
        </DialogHeader>
        <form
          className="form-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            if (saving || coverLoading || categoriesLoading || categoriesError) return;
            if (!categories.some(c => c.name === selectedCategory)) {
              setError('Pilih kategori yang tersedia sebelum menyimpan buku.');
              return;
            }
            const f = new FormData(e.currentTarget);
            f.set('category', selectedCategory);
            const str = (k: string) => String(f.get(k) || "").trim();
            const num = (k: string) => Number(f.get(k));
            const slug = book?.slug || slugify(str("title"));
            if (
              !slug ||
              slug.length > 200 ||
              (!book && books.some((b) => b.slug === slug))
            ) {
              toast.error("Judul atau URL buku sudah digunakan.");
              return;
            }
            if (!cover) {
              toast.error("Unggah sampul buku terlebih dahulu.");
              return;
            }
            if (
              ["title", "author", "category", "language", "source"].some(
                (k) => !str(k),
              ) ||
              str("summary").length < 20
            ) {
              toast.error("Lengkapi metadata dan ringkasan yang valid.");
              return;
            }
            if (!/^https?:\/\//.test(str("source"))) {
              toast.error("Sumber harus berupa URL HTTP atau HTTPS.");
              return;
            }
            const price = num("price");
            const originalPrice = str("originalPrice") === "" ? price : num("originalPrice");
            if (
              [
                price,
                originalPrice,
                num("stock"),
                ...(isEbook ? [num("ebookPrice")] : []),
              ].some((v) => !Number.isSafeInteger(v) || v < 0 || v > 2147483647)
            ) {
              toast.error(
                "Harga dan stok harus berupa bilangan bulat antara 0 dan 2.147.483.647.",
              );
              return;
            }
            if (originalPrice < price) {
              toast.error(
                "Harga sebelum diskon tidak boleh di bawah harga jual.",
              );
              return;
            }
            const isbn = str("isbn");
            if (isbn && !validISBN(isbn)) {
              toast.error(
                "ISBN tidak valid. Periksa angka dan digit pemeriksanya.",
              );
              return;
            }
            const next: Book & { readerText?: string } = {
              ...book,
              slug,
              title: str("title"),
              author: str("author"),
              category: str("category"),
              language: str("language"),
              publisher: str("publisher") || undefined,
              isbn: isbn || undefined,
              pages: num("pages") || undefined,
              year: str("year") || undefined,
              summary: str("summary"),
              source: str("source"),
              cover,
              price,
              originalPrice,
              stock: num("stock"),
              ebookPrice: isEbook ? num("ebookPrice") : undefined,
              preorder,
              releaseDate: preorder ? str("releaseDate") : undefined,
              added: book?.added || Date.now(),
              featured: f.get("featured") === "on",
              hidden: f.get("hidden") === "on",
              moods: selectedMoods,
              firstPageExcerpt: (() => {
                const rawLabel = str("excerptLabel");
                const rawPages = str("excerptPages")
                  .split(/\n\s*---\s*\n/)
                  .map((p) => p.trim())
                  .filter(Boolean);
                if (!rawLabel && rawPages.length === 0) return undefined;
                return {
                  chapterLabel: rawLabel || "Cuplikan Pembuka",
                  pages: rawPages,
                };
              })(),
            };
            setSaving(true);
            setError("");
            try {
              acceptBooks([
                await saveBook(
                  next,
                  !!book,
                  coverFile,
                  manuscriptFile,
                  clearManuscript,
                ),
              ]);
              toast.success("Buku tersimpan di katalog.");
              close();
            } catch (failure) {
              setError(bookError(failure));
            } finally {
              setSaving(false);
            }
          }}
        >
          <fieldset disabled={saving} className="contents">
            {error && (
              <p className="notice span-two" role="alert">
                {error}
              </p>
            )}
            {book && (
              <p className="muted span-two">
                URL buku: /buku/{book.slug} (tetap)
              </p>
            )}
            {[
              ["title", "Judul buku"],
              ["author", "Penulis"],
              ["language", "Bahasa"],
              ["publisher", "Penerbit"],
              ["year", "Tahun terbit"],
              ["isbn", "ISBN"],
              ["source", "URL sumber identitas"],
            ].map(([k, l]) => (
              <label
                key={k}
                className={k === "title" || k === "source" ? "span-two" : ""}
              >
                {l}
                <Input
                  name={k}
                  required={!["publisher", "isbn", "year"].includes(k)}
                  type={k === "source" ? "url" : "text"}
                  defaultValue={String(book?.[k as keyof Book] || "")}
                  maxLength={k === "isbn" ? 13 : 500}
                />
              </label>
            ))}
            <div className="span-two">
              <p>Kategori buku</p>
              {categoriesLoading ? <p role="status">Memuat kategori…</p> : categoriesError ? <p className="notice" role="alert">{categoriesError}</p> : (
                <Pick label="Pilih kategori buku" value={categories.some(c => c.name === selectedCategory) ? selectedCategory : ''} onChange={setSelectedCategory} options={categories.map(c => [c.name, c.name])} />
              )}
              {!categoriesLoading && !categoriesError && !categories.length && <p>Belum ada kategori. Tambahkan melalui menu Kategori terlebih dahulu.</p>}
              <Button type="button" variant="ghost" disabled={categoriesLoading || saving} onClick={() => void reloadCategories()}>Muat ulang kategori</Button>
              <Link href="/admin/kategori" target="_blank" rel="noopener noreferrer" className="text-link">Kelola kategori (tab baru)</Link>
            </div>
            {[
              ["price", "Harga jual"],
              ["originalPrice", "Harga sebelum diskon (opsional)"],
              ["stock", "Stok fisik"],
              ["pages", "Jumlah halaman"],
            ].map(([k, l]) => (
              <label key={k}>
                {l}
                <Input
                  name={k}
                  type="number"
                  required={k !== "pages" && k !== "originalPrice"}
                  placeholder={k === "originalPrice" ? "Kosongkan jika tidak ada diskon" : undefined}
                  min={k === "pages" ? 1 : 0}
                  step={1}
                  defaultValue={
                    book?.[k as keyof Book] === undefined || (k === "originalPrice" && book.originalPrice === book.price)
                      ? undefined
                      : Number(book[k as keyof Book])
                  }
                />
              </label>
            ))}
            <label className="span-two">
              Ringkasan editorial
              <textarea
                name="summary"
                required
                minLength={20}
                maxLength={1500}
                defaultValue={book?.summary}
              />
            </label>
            <div className="span-two">
              <p>Mood bacaan (tersimpan di Supabase)</p>
              <div className="button-row" style={{ flexWrap: "wrap", gap: 8, marginTop: 6 }}>
                {READING_MOODS.map((m) => {
                  const checked = selectedMoods.includes(m.id);
                  return (
                    <label key={m.id} className="check-label">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setSelectedMoods((prev) =>
                            e.target.checked
                              ? [...new Set([...prev, m.id])]
                              : prev.filter((id) => id !== m.id),
                          );
                        }}
                      />{" "}
                      {m.label}
                    </label>
                  );
                })}
              </div>
            </div>
            <label className="span-two">
              Label bab cuplikan Look Inside (opsional)
              <Input
                name="excerptLabel"
                maxLength={200}
                placeholder="Contoh: Bab 1: Pembuka"
                defaultValue={book?.firstPageExcerpt?.chapterLabel || ""}
              />
            </label>
            <label className="span-two">
              Isi cuplikan halaman pertama (opsional, pisahkan halaman dengan baris ---)
              <textarea
                name="excerptPages"
                rows={4}
                placeholder="Paragraf halaman pertama...&#10;---&#10;Paragraf halaman kedua..."
                defaultValue={(book?.firstPageExcerpt?.pages || []).join("\n---\n")}
              />
            </label>
            <label className="span-two">
              Sampul buku (JPG, PNG, WebP, maks. 2 MB)
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const request = ++coverRequest.current;
                  setCoverLoading(false);
                  if (
                    file.size > 2 * 1024 * 1024 ||
                    !["image/jpeg", "image/png", "image/webp"].includes(
                      file.type,
                    )
                  ) {
                    toast.error("Gunakan gambar JPG/PNG/WebP maksimal 2 MB.");
                    e.target.value = "";
                    return;
                  }
                  const fr = new FileReader();
                  setCoverLoading(true);
                  const failed = () => {
                    if (request !== coverRequest.current) return;
                    setCoverLoading(false);
                    toast.error('File gambar tidak dapat dibaca. Pilih gambar lain.');
                  };
                  fr.onerror = failed;
                  fr.onload = () => {
                    const image = new Image();
                    image.onload = () => {
                      if (request !== coverRequest.current) return;
                      setCover(String(fr.result));
                      setCoverFile(file);
                      setCoverLoading(false);
                    };
                    image.onerror = failed;
                    image.src = String(fr.result);
                  };
                  fr.readAsDataURL(file);
                }}
              />
              {cover && (
                <NextImage
                  src={cover}
                  alt="Pratinjau sampul"
                  className="upload-preview"
                  width={80}
                  height={100}
                  unoptimized
                />
              )}
            </label>
            <label className="check-label">
              <Switch checked={isEbook} onCheckedChange={setIsEbook} /> Sediakan
              e-book
            </label>
            {isEbook && (
              <label>
                Harga e-book
                <Input
                  required
                  name="ebookPrice"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={book?.ebookPrice}
                />
              </label>
            )}
            {isEbook && (
              <div className="span-two">
                <label>
                  Naskah e-book privat (.txt, maks. 10 MB, hanya milik sendiri
                  atau domain publik)
                  <Input
                    type="file"
                    accept=".txt,text/plain"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (!/\.txt$/i.test(file.name) || file.size > 10 * 1024 * 1024) {
                        toast.error("Gunakan file teks .txt maksimal 10 MB.");
                        e.target.value = "";
                        return;
                      }
                      setManuscriptFile(file);
                      setClearManuscript(false);
                    }}
                  />
                </label>
                <p className="muted small" style={{ marginTop: 6 }}>
                  {manuscriptFile
                    ? `Siap diunggah: ${manuscriptFile.name}`
                    : book?.readable && !clearManuscript
                      ? "Naskah privat tersimpan di penyimpanan aman. E-book ini dapat dibeli via Xendit Live."
                      : "Belum ada naskah privat. Tanpa naskah, tombol pembelian e-book tetap nonaktif."}
                </p>
                {book?.readable && !clearManuscript && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setClearManuscript(true);
                      setManuscriptFile(undefined);
                    }}
                  >
                    Lepas naskah e-book
                  </Button>
                )}
              </div>
            )}
            <label className="check-label">
              <Switch checked={preorder} onCheckedChange={setPreorder} />{" "}
              Preorder
            </label>
            {preorder && (
              <label>
                Estimasi tersedia
                <Input
                  name="releaseDate"
                  type="date"
                  required
                  defaultValue={book?.releaseDate}
                />
              </label>
            )}
            <label className="check-label">
              <input
                name="hidden"
                type="checkbox"
                defaultChecked={book?.hidden}
              />{" "}
              Arsipkan (sembunyikan dari toko)
            </label>
            <label className="check-label">
              <input
                name="featured"
                type="checkbox"
                defaultChecked={book?.featured}
              />{" "}
              Pilihan Fritzoria
            </label>
            <Button type="submit" className="span-two" disabled={saving || coverLoading || categoriesLoading || !!categoriesError || !categories.some(c => c.name === selectedCategory)}>
              {saving ? "Menyimpan buku…" : "Simpan buku"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="span-two"
              onClick={close}
              disabled={saving}
            >
              Batal
            </Button>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
