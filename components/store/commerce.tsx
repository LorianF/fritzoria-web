"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  MapPin,
  Minus,
  Plus,
  Trash2,
  Printer,
  ArrowLeft,
  BookOpen,
  Truck,
  RefreshCw,
  Copy,
  RotateCcw,
  Check,
  Clock3,
  Gift,
  Heart,
} from "lucide-react";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useStore } from "./provider";
import {
  Button,
  Input,
  Go,
  PageHead,
  Blank,
  Crumbs,
  Cover,
  Pick,
  LoadingState,
} from "./shared";
import { Confirm } from "./account";
import { CodOrder } from "./cod-order";
import { WhatsAppIcon } from "./social-links";
import {
  money,
  unit,
  totals,
  cartError,
  estimateCartWeightGrams,
  formatWeight,
  suggestFreeShippingFillers,
} from "@/lib/store/logic";
import {
  buildCartWhatsAppUrl,
  buildOrderWhatsAppUrl,
} from "@/lib/store/contact";
import { parseOrderNote } from "@/lib/store/gift-note";
import { freeShippingProgress } from "@/lib/store/admin-analytics";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

async function copyText(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} disalin.`);
  } catch {
    toast.info(`${label}: ${value}`);
  }
}

export function OrderStepper({ status }: { status: string }) {
  const steps = ["Dipesan", "Diproses", "Dikirim", "Selesai"];
  const terminalNegative = ["Dibatalkan", "Pembayaran gagal", "Dikembalikan"].includes(status);
  if (terminalNegative) return null;
  const activeIndex =
    status === "Selesai" || status === "Retur diajukan"
      ? 3
      : status === "Dikirim"
        ? 2
        : status === "Diproses"
          ? 1
          : 0;
  return (
    <ol className="order-stepper" aria-label="Progres pesanan">
      {steps.map((step, i) => {
        const done = i < activeIndex || (i === 3 && activeIndex === 3);
        const current = i === activeIndex && !done;
        return (
          <li
            key={step}
            className={done ? "done" : current ? "current" : ""}
            aria-current={current ? "step" : undefined}
          >
            <span aria-hidden="true">
              {done ? <Check size={13} strokeWidth={2.6} /> : i + 1}
            </span>
            <strong>{step}</strong>
          </li>
        );
      })}
    </ol>
  );
}

function Sum({
  subtotal,
  discount,
  shipping,
  total,
}: {
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}) {
  return (
    <dl className="order-sum">
      <div>
        <dt>Subtotal buku</dt>
        <dd>{money(subtotal)}</dd>
      </div>
      <div>
        <dt>Potongan voucher</dt>
        <dd>−{money(discount)}</dd>
      </div>
      <div>
        <dt>Pengiriman</dt>
        <dd>{shipping ? money(shipping) : "Gratis"}</dd>
      </div>
      <div className="grand">
        <dt>Total</dt>
        <dd>{money(total)}</dd>
      </div>
    </dl>
  );
}

function PaymentCountdown({ expiresAt }: { expiresAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const target = Date.parse(expiresAt);
  if (Number.isNaN(target)) return null;
  const remainingMinutes = Math.ceil((target - now) / 60000);
  if (remainingMinutes <= 0) {
    return (
      <p className="payment-countdown expired" role="status">
        <Clock3 size={14} aria-hidden="true" />
        <span>
          Batas waktu pembayaran berakhir. Periksa status pembayaran untuk
          memperbarui pesanan.
        </span>
      </p>
    );
  }
  return (
    <p className="payment-countdown" role="status">
      <Clock3 size={14} aria-hidden="true" />
      <span>Sisa waktu bayar: ±{remainingMinutes} menit</span>
    </p>
  );
}

export function Cart() {
  const { state, books, update, add, wish, booksReady, booksError, refreshBooks } =
    useStore();
  if (!booksReady) return <LoadingState title="Memuat keranjang" rows={2} />;
  if (booksError)
    return (
      <div className="wrap">
        <h1>Keranjang belanja</h1>
        <p role="alert">{booksError}</p>
        <Button onClick={() => void refreshBooks()}>Coba lagi</Button>
      </div>
    );
  const t = totals(state.cart, books, undefined, "Reguler");
  const cartWeightGrams = estimateCartWeightGrams(state.cart, books);
  const error = cartError(state.cart, books);
  const shipGoal = freeShippingProgress(t.subtotal - t.discount);
  const fillers =
    t.physical && !shipGoal.qualified
      ? suggestFreeShippingFillers(books, state.cart, shipGoal.remaining, 3)
      : [];
  if (!state.cart.length)
    return (
      <div className="wrap">
        <Crumbs items={[["Keranjang", ""]]} />
        <Blank
          title="Keranjangmu masih kosong"
          text="Ada banyak cerita menunggu. Pilih buku yang ingin kamu bawa pulang."
          pageTitle
        />
      </div>
    );
  return (
    <div className="wrap">
      <Crumbs items={[["Keranjang", ""]]} />
      <PageHead
        title="Keranjang belanja"
        description={`${state.cart.reduce((n, l) => n + l.qty, 0)} buku pilihanmu`}
      />
      <div className="checkout-layout">
        <div>
          <div className="cart-list">
            {state.cart.map((l) => {
              const b = books.find((item) => item.slug === l.slug);
              return (
                <article className="cart-row" key={`${l.slug}-${l.format}`}>
                  {b && (
                    <Link href={`/buku/${b.slug}`}>
                      <Cover book={b} />
                    </Link>
                  )}
                  <div>
                    <Link href={`/buku/${l.slug}`} className="cart-title">
                      {b?.title || "Buku tidak tersedia"}
                    </Link>
                    <p className="muted">{b?.author}</p>
                    <span className="small-tag">
                      {l.format === "fisik" ? "Buku fisik" : "E-book"}
                    </span>
                    <div className="cart-controls">
                      {l.format === "fisik" && (
                        <div className="quantity">
                          <button
                            type="button"
                            aria-label={`Kurangi ${b?.title}`}
                            disabled={l.qty <= 1}
                            onClick={() =>
                              update((s) => ({
                                ...s,
                                cart: s.cart.map((x) =>
                                  x.slug === l.slug && x.format === l.format
                                    ? { ...x, qty: Math.max(1, x.qty - 1) }
                                    : x,
                                ),
                              }))
                            }
                          >
                            <Minus size={14} aria-hidden="true" />
                          </button>
                          <span>{l.qty}</span>
                          <button
                            type="button"
                            aria-label={`Tambah ${b?.title}`}
                            disabled={!b || l.qty >= b.stock}
                            onClick={() =>
                              update((s) => ({
                                ...s,
                                cart: s.cart.map((x) =>
                                  x.slug === l.slug && x.format === l.format
                                    ? {
                                        ...x,
                                        qty: Math.min(b?.stock || 0, x.qty + 1),
                                      }
                                    : x,
                                ),
                              }))
                            }
                          >
                            <Plus size={14} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => {
                          if (!state.wish.includes(l.slug)) {
                            wish(l.slug);
                          } else {
                            toast.success(`${b?.title || "Buku"} sudah ada di wishlist.`);
                          }
                          update((s) => ({
                            ...s,
                            cart: s.cart.filter(
                              (x) =>
                                !(x.slug === l.slug && x.format === l.format),
                            ),
                          }));
                        }}
                      >
                        <Heart size={15} aria-hidden="true" /> Simpan ke wishlist
                      </button>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() =>
                          update((s) => ({
                            ...s,
                            cart: s.cart.filter(
                              (x) =>
                                !(x.slug === l.slug && x.format === l.format),
                            ),
                          }))
                        }
                      >
                        <Trash2 size={15} aria-hidden="true" /> Hapus
                      </button>
                    </div>
                  </div>
                  <strong>{money(b ? unit(b, l.format) * l.qty : 0)}</strong>
                </article>
              );
            })}
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {fillers.length > 0 && (
            <section
              className="cart-fillers"
              aria-label="Lengkapi untuk gratis ongkir"
            >
              <h2>Lengkapi untuk gratis ongkir</h2>
              <p>
                Tambah {money(shipGoal.remaining)} lagi untuk mencapai batas
                gratis ongkir Rp250.000.
              </p>
              <div className="cart-filler-list">
                {fillers.map((item) => (
                  <div className="cart-filler-row" key={item.slug}>
                    <Link href={`/buku/${item.slug}`}>
                      <Cover book={item} />
                    </Link>
                    <div className="cart-filler-info">
                      <Link href={`/buku/${item.slug}`}>{item.title}</Link>
                      <small>{item.author}</small>
                    </div>
                    <div className="cart-filler-action">
                      <strong>{money(item.price)}</strong>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => add(item.slug, "fisik", 1)}
                      >
                        Tambah
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          <Link href="/katalog" className="text-link">
            <ArrowLeft size={16} aria-hidden="true" /> Lanjut belanja
          </Link>
        </div>
        <aside className="panel order-summary">
          <h2>Ringkasan belanja</h2>
          {t.physical && (
            <div className={`free-ship-banner${shipGoal.qualified ? " qualified" : ""}`}>
              <p>
                <Truck size={16} aria-hidden="true" />
                <span>
                  {shipGoal.qualified ? (
                    <strong>Pesanan ini sudah memenuhi syarat gratis ongkir.</strong>
                  ) : (
                    <>
                      Tambah <strong>{money(shipGoal.remaining)}</strong> lagi untuk{" "}
                      <strong>gratis ongkir</strong>.
                    </>
                  )}
                </span>
              </p>
              <Progress value={shipGoal.percent} aria-label="Progres gratis ongkir" />
            </div>
          )}
          <Sum {...t} />
          {t.physical && cartWeightGrams > 0 && (
            <p className="weight-estimate-line">
              Estimasi berat paket: ±{formatWeight(cartWeightGrams)} (
              {Math.max(1, Math.ceil(cartWeightGrams / 1000))} kg)
            </p>
          )}
          <p className="muted small">
            Estimasi ongkir reguler. Kode voucher dapat dimasukkan saat
            checkout.
          </p>
          {error ? (
            <Button disabled className="wide">
              Periksa keranjang
            </Button>
          ) : (
            <Go className="wide" href="/checkout">
              Lanjut checkout
            </Go>
          )}
          <p className="notice">
            Pesanan disimpan aman di akun Anda. Gratis ongkir mulai belanja
            Rp250.000 (setelah diskon voucher).
          </p>
          <a
            href={buildCartWhatsAppUrl(
              state.settings.whatsapp,
              state.cart.map((line) => ({
                title:
                  books.find((item) => item.slug === line.slug)?.title ||
                  line.slug,
                format: line.format === "ebook" ? "e-book" : "buku fisik",
                qty: line.qty,
              })),
              t.total,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="cart-wa-link"
          >
            <WhatsAppIcon size={15} /> Tanya pesanan via WhatsApp
          </a>
        </aside>
      </div>
    </div>
  );
}

export { Checkout } from "./checkout";

export function Orders() {
  const { state, guestOrders, ordersReady, ordersError, refreshOrders } = useStore();
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  if (state.session && !ordersReady)
    return <LoadingState title="Memuat pesanan" rows={3} />;
  if (state.session && ordersError)
    return (
      <div className="wrap">
        <PageHead title="Pesanan saya" />
        <p role="alert" className="form-error">
          {ordersError}
        </p>
        <Button onClick={() => void refreshOrders()}>Muat ulang</Button>
      </div>
    );
  if (!state.session && guestOrders.length === 0)
    return (
      <div className="wrap">
        <Blank
          pageTitle
          title="Masuk untuk melihat pesanan"
          text="Pesanan tersimpan di akun Anda dan dapat dilihat dari perangkat lain."
          href="/masuk?next=/pesanan"
          cta="Masuk"
        />
      </div>
    );
  const sourceList = state.session
    ? state.orders.filter((o) => o.email === state.session)
    : guestOrders;
  const list = sourceList.filter(
    (o) =>
      (status === "all" || o.status === status) &&
      `${o.id} ${o.method} ${o.trackingNumber || ""} ${o.lines.map((l) => l.title).join(" ")}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <div className="wrap">
      <Crumbs
        items={[
          ...(state.session ? ([["Akun", "/akun"]] as [string, string][]) : []),
          ["Pesanan", ""],
        ]}
      />
      <PageHead
        title="Pesanan saya"
        description={
          state.session
            ? "Riwayat transaksi COD dan pembayaran online Xendit."
            : "Riwayat simulasi lokal di perangkat ini."
        }
      />
      {state.session ? (
        <p className="notice">
          Semua pesanan asli (COD maupun pembayaran online Xendit) tampil di sini.{" "}
          <Go href="/pesanan-simulasi" outline>
            Riwayat Mode Tes
          </Go>
        </p>
      ) : (
        <p className="notice">
          Menampilkan riwayat <strong>Simulasi Checkout Lokal</strong> di perangkat ini.{" "}
          <Link href="/masuk?next=/pesanan" className="text-link">
            Masuk ke akun
          </Link>{" "}
          untuk melihat pesanan Supabase Anda.
        </p>
      )}
      <div className="order-filters">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Cari pesanan"
          placeholder="Nomor pesanan, resi, atau judul buku"
        />
        <Pick
          value={status}
          onChange={setStatus}
          label="Status pesanan"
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
      </div>
      {list.length ? (
        list.map((o) => (
          <div className="order-card" key={o.id}>
            <div className="order-card-head">
              <span>
                {o.id}{" "}
                <small>
                  {new Date(o.date).toLocaleDateString("id-ID")} · {o.method}
                </small>
              </span>
              <span className="button-row">
                {"simulated" in o && Boolean(o.simulated) && (
                  <span className="small-tag status-sim">Simulasi Lokal</span>
                )}
                <span className="status">{o.status}</span>
              </span>
            </div>
            <div className="order-card-body">
              {o.lines[0] && <Cover book={o.lines[0]} />}
              <div>
                <Link href={`/pesanan/${o.id}`} className="cart-title">
                  {o.lines[0]?.title || o.id}
                </Link>
                <p className="muted">
                  {o.lines.reduce((n, l) => n + l.qty, 0)} buku · {o.courier}
                  {o.trackingNumber
                    ? ` · Resi ${o.trackingCourier ? `${o.trackingCourier} ` : ""}${o.trackingNumber}`
                    : ""}
                </p>
              </div>
              <strong>{money(o.total)}</strong>
              <Go href={`/pesanan/${o.id}`} outline>
                Lihat detail
              </Go>
            </div>
          </div>
        ))
      ) : (
        <Blank
          title="Belum ada pesanan yang cocok"
          text="Setelah checkout, pesanan beserta statusnya akan tampil di sini."
        />
      )}
    </div>
  );
}

export function OrderDetail({
  id,
  payment = false,
  invoice = false,
}: {
  id: string;
  payment?: boolean;
  invoice?: boolean;
}) {
  const {
    state,
    guestOrders,
    books,
    add,
    transition,
    ordersReady,
    ordersError,
    refreshOrders,
    refreshBooks,
  } = useStore();
  const [returnOpen, setReturnOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const pollLock = useRef(false);

  const guestOrder = !state.session
    ? guestOrders.find((item) => item.id === id)
    : undefined;
  const o = state.session
    ? state.orders.find((item) => item.id === id && item.email === state.session)
    : guestOrder;
  const isGuestSimulated = Boolean(guestOrder);
  const isOnlineOrder = Boolean(
    !isGuestSimulated &&
      o &&
      (o.paymentProvider === "xendit" || o.method.startsWith("Xendit")),
  );

  async function verifyLivePayment(silent = false) {
    if (!o || !isOnlineOrder || pollLock.current) return;
    pollLock.current = true;
    if (!silent) {
      setCheckingPayment(true);
      setPaymentMessage("");
    }
    try {
      const { data: sessionData } = await getSupabaseBrowserClient().auth.getSession();
      if (!sessionData.session) return;
      const res = await fetch(
        `/api/payments/live-orders?orderNumber=${encodeURIComponent(o.id)}`,
        {
          headers: {
            Authorization: `Bearer ${sessionData.session.access_token}`,
          },
        },
      );
      const data = await res.json();
      if (!res.ok) {
        if (!silent) {
          setPaymentMessage(data.error || "Status pembayaran belum dapat diperiksa.");
        }
        return;
      }
      await Promise.all([refreshOrders(), refreshBooks()]);
      if (!silent) {
        setPaymentMessage(
          data.payment?.status === "COMPLETED"
            ? "Pembayaran terkonfirmasi oleh Xendit."
            : data.payment?.status === "ACTIVE"
              ? "Pembayaran masih menunggu penyelesaian di Xendit."
              : "Status pembayaran telah diperbarui.",
        );
      }
    } catch {
      if (!silent) {
        setPaymentMessage("Pemeriksaan tertunda. Silakan coba lagi beberapa saat.");
      }
    } finally {
      pollLock.current = false;
      if (!silent) setCheckingPayment(false);
    }
  }

  // Automatically poll live payment status when awaiting payment and tab is visible.
  useEffect(() => {
    if (!o || !isOnlineOrder || o.status !== "Menunggu pembayaran" || !o.paymentSessionId) {
      return;
    }
    let canceled = false;
    let attempts = 0;
    const fromReturn =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("pembayaran") === "kembali";
    const initialTimer = fromReturn
      ? window.setTimeout(() => {
          if (!canceled) void verifyLivePayment(true);
        }, 0)
      : undefined;
    const timer = window.setInterval(() => {
      if (canceled || document.visibilityState !== "visible" || attempts >= 20) return;
      attempts++;
      void verifyLivePayment(true);
    }, 15000);
    return () => {
      canceled = true;
      if (initialTimer !== undefined) window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o?.id, o?.status, o?.paymentSessionId, isOnlineOrder]);

  if (state.session && !ordersReady)
    return <p className="loading-state">Memuat pesanan…</p>;
  if (state.session && ordersError)
    return (
      <div className="wrap">
        <PageHead title="Pesanan saya" />
        <p role="alert" className="form-error">
          {ordersError}
        </p>
        <Button onClick={() => void refreshOrders()}>Muat ulang</Button>
      </div>
    );
  if (!state.session && !o)
    return (
      <div className="wrap">
        <Blank
          pageTitle
          title="Masuk untuk melihat pesanan"
          text="Gunakan akun yang membuat pesanan ini."
          href={`/masuk?next=/pesanan/${id}`}
          cta="Masuk"
        />
      </div>
    );
  if (!o)
    return (
      <div className="wrap">
        <Blank
          pageTitle
          title="Pesanan tidak ditemukan"
          text="Periksa nomor pesanan atau akun yang sedang digunakan."
          href="/pesanan"
          cta="Daftar pesanan"
        />
      </div>
    );
  if (!isGuestSimulated && o.method === "COD" && !invoice) return <CodOrder order={o} />;
  const parsedNote = parseOrderNote(o.note);

  return (
    <div className={`wrap ${invoice ? "invoice-page" : ""}`}>
      <Crumbs
        items={[
          ["Pesanan", "/pesanan"],
          [o.id, invoice ? `/pesanan/${o.id}` : ""],
          ...(invoice ? ([["Invoice", ""]] as [string, string][]) : []),
        ]}
      />
      <PageHead
        title={
          invoice
            ? "Invoice pesanan"
            : payment
              ? "Pembayaran pesanan"
              : "Detail pesanan"
        }
        description={`${o.id}${isGuestSimulated ? " · Simulasi Lokal" : ""} · ${new Date(o.date).toLocaleString("id-ID")} · ${o.method}`}
      >
        {invoice ? (
          <Button onClick={() => window.print()}>
            <Printer size={16} /> Cetak invoice
          </Button>
        ) : (
          <div className="button-row">
            <Button
              variant="outline"
              onClick={() => void copyText(o.id, "Nomor pesanan")}
            >
              <Copy size={15} /> Salin nomor
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                let count = 0;
                for (const l of o.lines) {
                  const b = books.find((item) => item.slug === l.slug && !item.hidden);
                  if (b && l.format === "fisik" && !b.preorder && b.stock > 0) {
                    if (add(l.slug, "fisik", Math.min(l.qty, b.stock))) count++;
                  }
                }
                if (!count) toast.info("Buku dalam pesanan ini sedang habis atau tidak tersedia.");
              }}
            >
              <RotateCcw size={15} /> Pesan lagi
            </Button>
            <Go href={`/invoice/${o.id}`} outline>
              <Printer size={16} /> Invoice
            </Go>
          </div>
        )}
      </PageHead>
      {!invoice && <OrderStepper status={o.status} />}

      <div className="checkout-layout">
        <div>
          {!invoice && isOnlineOrder && o.status === "Menunggu pembayaran" && (
            <div className="payment-box">
              <h2>Menunggu pembayaran Xendit</h2>
              <p>
                {o.method} · Total <strong>{money(o.total)}</strong>
              </p>
              {o.paymentExpiresAt && (
                <>
                  <PaymentCountdown expiresAt={o.paymentExpiresAt} />
                  <p className="muted">
                    Batas pembayaran:{" "}
                    {new Date(o.paymentExpiresAt).toLocaleString("id-ID")}
                  </p>
                </>
              )}
              {o.paymentSetupError && (
                <p className="form-error" role="alert">
                  {o.paymentSetupError}
                </p>
              )}
              <div className="button-row">
                {o.paymentUrl && (
                  <Button asChild>
                    <a
                      href={o.paymentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Bayar sekarang via Xendit
                    </a>
                  </Button>
                )}
                <Button
                  variant="outline"
                  disabled={checkingPayment}
                  onClick={() => void verifyLivePayment(false)}
                >
                  <RefreshCw size={15} />{" "}
                  {checkingPayment ? "Memeriksa…" : "Periksa status pembayaran"}
                </Button>
              </div>
              <p className="muted small" style={{ marginTop: 12 }}>
                Sesi pembayaran Xendit kedaluwarsa otomatis setelah 30 menit jika
                tidak dibayar, dan stok serta kuota voucher akan dikembalikan
                otomatis.{" "}
                <Link href="/kontak" className="text-link small">
                  Hubungi CS
                </Link>{" "}
                bila perlu pembatalan lebih awal.
              </p>
              {paymentMessage && (
                <p className="notice" role="status">
                  {paymentMessage}
                </p>
              )}
            </div>
          )}

          {!invoice && isOnlineOrder && o.status === "Menunggu verifikasi" && (
            <p className="notice" role="status">
              Pembayaran masuk setelah batas waktu pesanan berakhir. Tim admin
              sedang memverifikasi ketersediaan stok atau pengembalian dana.
            </p>
          )}

          {isGuestSimulated && (
            <p className="notice">
              <strong>Simulasi Checkout Lokal</strong>: bukti pesanan ini dibuat secara lokal dan tidak memotong stok atau saldo bank asli.
            </p>
          )}
          <section className="panel">
            <div className="section-head">
              <h2>Buku dalam pesanan</h2>
              <span className="button-row">
                {isGuestSimulated && (
                  <span className="small-tag status-sim">Simulasi Lokal</span>
                )}
                <span className="status">{o.status}</span>
              </span>
            </div>
            <div className="mini-lines">
              {o.lines.map((l) => (
                <div key={`${l.slug}-${l.format}`}>
                  <Link href={`/buku/${l.slug}`}>
                    <Cover book={l} />
                  </Link>
                  <span>
                    <Link href={`/buku/${l.slug}`}>
                      <strong>{l.title}</strong>
                    </Link>
                    <small>
                      {l.qty} × {l.format} · {money(l.price)}
                    </small>
                  </span>
                  <b>{money(l.qty * l.price)}</b>
                </div>
              ))}
            </div>
            {parsedNote.gift && (
              <div className="gift-card-box">
                <strong>
                  <Gift size={15} aria-hidden="true" /> Kartu ucapan kado
                </strong>
                <p>{parsedNote.gift.message}</p>
                <small>Dari: {parsedNote.gift.from}</small>
              </div>
            )}
            {parsedNote.note && (
              <p className="muted">Catatan: {parsedNote.note}</p>
            )}
          </section>

          {o.address && (
            <section className="panel">
              <h2>
                <MapPin size={20} /> Alamat pengiriman
              </h2>
              <p>
                <strong>{o.address.name}</strong> · {o.address.phone}
              </p>
              <p>
                {o.address.street}, {o.address.city}, {o.address.province},{" "}
                {o.address.postal}
              </p>
              <p className="muted">Layanan: {o.courier}</p>
              {o.trackingNumber && (
                <div className="notice tracking-notice">
                  <span>
                    <Truck size={15} style={{ display: "inline", marginRight: 6 }} />
                    <strong>
                      {o.trackingCourier ? `${o.trackingCourier} · ` : ""}
                      Resi: {o.trackingNumber}
                    </strong>
                  </span>
                  <button
                    type="button"
                    className="copy-chip"
                    onClick={() => void copyText(o.trackingNumber!, "Nomor resi")}
                  >
                    <Copy size={13} /> Salin resi
                  </button>
                </div>
              )}
            </section>
          )}

          {o.lines.some((l) => l.format === "ebook") &&
            ![
              "Menunggu pembayaran",
              "Menunggu verifikasi",
              "Pembayaran gagal",
              "Dibatalkan",
              "Dikembalikan",
            ].includes(o.status) && (
              <section className="panel">
                <h2>
                  <BookOpen size={20} /> Buku digital tersedia
                </h2>
                <p>Buka rak digital untuk membaca koleksi e-book dari pesanan ini.</p>
                <Go href="/rak-digital">Ke rak digital</Go>
              </section>
            )}

          {!invoice && (
            <section className="panel">
              <h2>Perjalanan pesanan</h2>
              <ol className="timeline">
                {o.history.map((h, i) => (
                  <li key={i}>
                    <span />
                    <div>
                      <strong>{h.status}</strong>
                      <small>{new Date(h.date).toLocaleString("id-ID")}</small>
                    </div>
                  </li>
                ))}
              </ol>
              {o.returnReason && (
                <p className="notice">Alasan retur: {o.returnReason}</p>
              )}
              <div className="button-row">
                {!isGuestSimulated && o.status === "Dikirim" && (
                  <Confirm
                    title="Konfirmasi pesanan diterima?"
                    text="Pastikan semua buku telah diterima dalam kondisi baik."
                    action={() => {
                      setBusy(true);
                      void transition(o.id, "Selesai").finally(() =>
                        setBusy(false),
                      );
                    }}
                  >
                    <Button disabled={busy}>Konfirmasi diterima</Button>
                  </Confirm>
                )}
                {!isGuestSimulated &&
                  o.status === "Selesai" &&
                  o.lines.some((l) => l.format === "fisik") && (
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => setReturnOpen(true)}
                    >
                      Ajukan pengembalian
                    </Button>
                  )}
                <Button asChild variant="outline">
                  <a
                    href={buildOrderWhatsAppUrl(
                      state.settings.whatsapp,
                      o.id,
                      o.status,
                      o.method,
                      o.trackingNumber,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <WhatsAppIcon size={15} /> Tanya pesanan via WhatsApp
                  </a>
                </Button>
                <Go href="/pesanan" outline>
                  Daftar pesanan
                </Go>
              </div>
            </section>
          )}
        </div>

        <aside className="panel order-summary">
          <h2>Ringkasan pembayaran</h2>
          <Sum {...o} />
          <p>{o.method}</p>
          {o.paidAt && (
            <p className="muted small">
              Dibayar: {new Date(o.paidAt).toLocaleString("id-ID")}
            </p>
          )}
          {o.voucher && <p className="muted small">Voucher: {o.voucher}</p>}
          {!invoice && (
            <Link href="/kontak" className="text-link">
              Butuh bantuan?
            </Link>
          )}
        </aside>
      </div>

      <Dialog open={returnOpen} onOpenChange={setReturnOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajukan pengembalian</DialogTitle>
            <DialogDescription>
              Permintaan diteruskan ke pengelola Fritzoria. Persetujuan retur
              memulihkan stok pesanan dan menonaktifkan akses e-book pada
              pesanan yang sama.
            </DialogDescription>
          </DialogHeader>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (reason.trim().length < 10 || busy) return;
              setBusy(true);
              try {
                if (await transition(o.id, "Retur diajukan", reason.trim())) {
                  setReason("");
                  setReturnOpen(false);
                }
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Alasan pengembalian
              <textarea
                required
                minLength={10}
                maxLength={1000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Jelaskan kondisi buku atau masalah pesanan"
              />
            </label>
            <Button type="submit" disabled={busy || reason.trim().length < 10}>
              {busy ? "Mengirim…" : "Kirim pengajuan"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
