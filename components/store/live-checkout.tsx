"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Gift,
  Landmark,
  MapPin,
  QrCode,
  ShieldCheck,
  Tag,
  Truck,
  WalletCards,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { encodeGiftNote } from "@/lib/store/gift-note";
import {
  cartError,
  estimateCartWeightGrams,
  formatWeight,
  isEbookPurchasable,
  isVoucherAvailable,
  isVoucherExpired,
  money,
  totals,
  voucherUsable,
} from "@/lib/store/logic";
import { useStore } from "./provider";
import { AddressEditor } from "./account";
import {
  Blank,
  Button,
  CheckoutProgress,
  Cover,
  Go,
  Input,
  PageHead,
  Pick,
} from "./shared";

const liveMethods = [
  { value: "QRIS", label: "QRIS", mark: "QRIS", kind: "qris", min: 1500 },
  { value: "DANA", label: "DANA", mark: "DANA", kind: "wallet", min: 1000 },
  { value: "OVO", label: "OVO", mark: "OVO", kind: "wallet", min: 1000 },
  { value: "SHOPEEPAY", label: "ShopeePay", mark: "SP", kind: "wallet", min: 1000 },
  { value: "LINKAJA", label: "LinkAja", mark: "LA", kind: "wallet", min: 1000 },
  { value: "ASTRAPAY", label: "AstraPay", mark: "AP", kind: "wallet", min: 1000 },
  { value: "GOPAY", label: "GoPay", mark: "GP", kind: "wallet", min: 1000 },
  { value: "BCA_VIRTUAL_ACCOUNT", label: "BCA", mark: "BCA", kind: "va", min: 10000 },
  { value: "BNI_VIRTUAL_ACCOUNT", label: "BNI", mark: "BNI", kind: "va", min: 10000 },
  { value: "BRI_VIRTUAL_ACCOUNT", label: "BRI", mark: "BRI", kind: "va", min: 10000 },
  { value: "MANDIRI_VIRTUAL_ACCOUNT", label: "Mandiri", mark: "MDR", kind: "va", min: 10000 },
  { value: "PERMATA_VIRTUAL_ACCOUNT", label: "Permata", mark: "PRM", kind: "va", min: 10000 },
  { value: "CIMB_VIRTUAL_ACCOUNT", label: "CIMB", mark: "CIMB", kind: "va", min: 10000 },
  { value: "BSI_VIRTUAL_ACCOUNT", label: "BSI", mark: "BSI", kind: "va", min: 10000 },
] as const;

type LiveOrderResponse = {
  order: {
    id: string;
    order_number: string;
    status: string;
    total: number;
    payment_url?: string;
    payment_expires_at?: string;
    payment_channel?: string;
  };
  payment: {
    id: string;
    url: string;
    status: string;
    amount: number;
    channel: string;
  } | null;
};

export function LiveCheckout({
  initialVoucher = "",
  onBack,
}: {
  initialVoucher?: string;
  onBack: (voucherCode?: string) => void;
}) {
  const {
    state,
    books,
    booksReady,
    booksError,
    update,
    refreshBooks,
    refreshOrders,
    refreshStoreMeta,
  } = useStore();
  const router = useRouter();
  const [channel, setChannel] = useState<string>("QRIS");
  const [address, setAddress] = useState("");
  const [courier, setCourier] = useState("Reguler");
  const [note, setNote] = useState("");
  const [asGift, setAsGift] = useState(false);
  const [giftFrom, setGiftFrom] = useState("");
  const [giftMessage, setGiftMessage] = useState("");
  const [voucherInput, setVoucherInput] = useState(initialVoucher);
  const [appliedCode, setAppliedCode] = useState(initialVoucher);
  const [voucherError, setVoucherError] = useState("");
  const [editor, setEditor] = useState(false);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<LiveOrderResponse | null>(null);
  const lock = useRef(false);

  const addresses = state.addresses.filter((a) => a.email === state.session);
  const chosenAddress =
    addresses.find((a) => a.id === address) ||
    addresses.find((a) => a.primary) ||
    addresses[0];

  const hasPhysical = state.cart.some((l) => l.format === "fisik");
  const activeVoucher = appliedCode
    ? state.vouchers.find((v) => v.code === appliedCode.toUpperCase())
    : undefined;
  const total = totals(state.cart, books, activeVoucher, courier);
  const cartWeightGrams = estimateCartWeightGrams(state.cart, books);
  const selectedMethod = liveMethods.find((m) => m.value === channel) || liveMethods[0];

  const invalid =
    cartError(state.cart, books) ||
    (state.cart.some((l) => books.find((b) => b.slug === l.slug)?.preorder)
      ? "Buku preorder belum tersedia untuk checkout."
      : "") ||
    (state.cart.some((l) => {
      if (l.format !== "ebook") return false;
      const b = books.find((item) => item.slug === l.slug);
      return !b || !isEbookPurchasable(b);
    })
      ? "Ada e-book yang naskah digitalnya belum tersedia."
      : "") ||
    (total.total < selectedMethod.min
      ? `Minimum transaksi untuk ${selectedMethod.label} adalah ${money(selectedMethod.min)}.`
      : "");

  const availableVouchers = state.vouchers.filter((v) => isVoucherAvailable(v));
  function applyVoucher(overrideCode?: string) {
    setVoucherError("");
    const code = (overrideCode ?? voucherInput).trim().toUpperCase();
    if (!code) {
      setAppliedCode("");
      return;
    }
    const found = state.vouchers.find((v) => v.code === code);
    if (!found || !found.active) {
      setVoucherError("Kode voucher tidak ditemukan atau sudah tidak aktif.");
      return;
    }
    if (isVoucherExpired(found)) {
      setVoucherError("Voucher sudah kedaluwarsa.");
      return;
    }
    if (found.quota != null && (found.usedCount || 0) >= found.quota) {
      setVoucherError("Kuota voucher sudah habis.");
      return;
    }
    if (!voucherUsable(found, total.subtotal)) {
      setVoucherError(`Minimum belanja untuk ${code} adalah ${money(found.min)}.`);
      return;
    }
    setVoucherInput(code);
    setAppliedCode(code);
    toast.success(`Voucher ${code} diterapkan.`);
  }

  async function submit() {
    if (
      lock.current ||
      !agree ||
      invalid ||
      (hasPhysical && !chosenAddress) ||
      !booksReady ||
      booksError
    ) {
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    const lines = state.cart.map((l) => ({ ...l }));
    try {
      const { data: sessionData } = await getSupabaseBrowserClient().auth.getSession();
      if (!sessionData.session) throw new Error("Silakan masuk kembali.");

      const combinedNote = asGift
        ? encodeGiftNote({ from: giftFrom, message: giftMessage }, note)
        : note.trim();
      const storageKey = `fritzoria-live-checkout:${state.session}`;
      const fingerprint = JSON.stringify({
        lines: [...lines].sort((a, b) => `${a.slug}:${a.format}`.localeCompare(`${b.slug}:${b.format}`)),
        channel,
        address: chosenAddress?.id || null,
        courier,
        note: combinedNote,
        voucher: activeVoucher && voucherUsable(activeVoucher, total.subtotal) ? activeVoucher.code : "",
        total: total.total,
      });
      let previous: { key?: string; fingerprint?: string } = {};
      try {
        previous = JSON.parse(localStorage.getItem(storageKey) || "{}");
      } catch {}
      const key =
        previous.fingerprint === fingerprint && previous.key
          ? previous.key
          : crypto.randomUUID();
      localStorage.setItem(storageKey, JSON.stringify({ key, fingerprint }));

      const response = await fetch("/api/payments/live-orders", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          key,
          channel,
          addressId: chosenAddress?.id || null,
          courier,
          note: combinedNote,
          voucherCode:
            activeVoucher && voucherUsable(activeVoucher, total.subtotal)
              ? activeVoucher.code
              : null,
          lines,
          expectedTotal: total.total,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Pembayaran online belum dapat dibuat.");
      }

      setCreated(result as LiveOrderResponse);
      update((s) => ({
        ...s,
        cart: s.cart.flatMap((l) => {
          const purchased = lines.find(
            (x) => x.slug === l.slug && x.format === l.format,
          );
          return !purchased
            ? [l]
            : l.qty > purchased.qty
              ? [{ ...l, qty: l.qty - purchased.qty }]
              : [];
        }),
      }));
      try {
        localStorage.removeItem(storageKey);
      } catch {}
      await Promise.all([refreshOrders(), refreshBooks(), refreshStoreMeta()]);
      toast.success("Pesanan dibuat. Lanjutkan pembayaran melalui Xendit.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Pembayaran online belum dapat diproses.",
      );
      await refreshBooks();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (created) {
    return (
      <div className="wrap checkout-page">
        <PageHead
          title="Lanjutkan pembayaran"
          description={`${created.order.order_number} · Xendit · ${created.order.payment_channel || channel} · Total ${money(created.order.total)}`}
        />
        <CheckoutProgress current={3} />
        <section className="panel">
          <h2>Pesanan tersimpan, menunggu pembayaran</h2>
          <p>
            Stok buku telah dicadangkan untuk pesanan{" "}
            <strong>{created.order.order_number}</strong>. Selesaikan pembayaran
            melalui halaman resmi Xendit sebelum batas waktu berakhir.
          </p>
          {created.order.payment_expires_at && (
            <p className="muted">
              Batas waktu pembayaran:{" "}
              {new Date(created.order.payment_expires_at).toLocaleString("id-ID")}
            </p>
          )}
          <div className="button-row">
            {created.payment?.url && (
              <Button asChild>
                <a
                  href={created.payment.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Bayar sekarang via Xendit
                </a>
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => router.push(`/pesanan/${created.order.order_number}`)}
            >
              Lihat detail & status pesanan
            </Button>
          </div>
          <p className="notice">
            Status pembayaran akan otomatis diperbarui setelah Xendit
            mengonfirmasi transaksi. Jika kedaluwarsa, stok buku akan
            dikembalikan secara otomatis.
          </p>
        </section>
      </div>
    );
  }

  if (!state.cart.length) {
    return (
      <div className="wrap">
        <Blank
          pageTitle
          title="Keranjang kosong"
          text="Tambahkan buku terlebih dahulu untuk melanjutkan pembayaran online."
        />
      </div>
    );
  }

  return (
    <div className="wrap checkout-page">
      <PageHead
        title="Checkout Pembayaran Online"
        description="QRIS, Virtual Account & E-wallet via Xendit · Biaya admin Rp0 (ditanggung toko)"
      />
      <CheckoutProgress current={3} />
      <div className="checkout-layout">
        <div className="panel checkout-form-panel">
          <fieldset disabled={busy}>
            {hasPhysical && (
              <section className="checkout-form-section">
                <div className="checkout-section-title">
                  <span>1</span>
                  <div>
                    <h2>
                      <MapPin size={20} /> Alamat pengiriman
                    </h2>
                    <p>Pastikan penerima dan alamat sudah benar.</p>
                  </div>
                </div>
                <Pick
                  label="Pilih alamat"
                  value={chosenAddress?.id || ""}
                  onChange={setAddress}
                  options={addresses.map((a) => [a.id, `${a.label}: ${a.name}`])}
                />
                {chosenAddress && (
                  <p className="checkout-address-preview">
                    {chosenAddress.name} · {chosenAddress.phone}
                    <br />
                    {chosenAddress.street}, {chosenAddress.city},{" "}
                    {chosenAddress.province} {chosenAddress.postal}
                  </p>
                )}
                <Button variant="outline" onClick={() => setEditor(true)}>
                  Tambah alamat
                </Button>
              </section>
            )}

            {hasPhysical && (
              <section className="checkout-form-section">
                <div className="checkout-section-title">
                  <span>2</span>
                  <div>
                    <h2>
                      <Truck size={20} /> Pengiriman
                    </h2>
                    <p>Gratis ongkir mulai belanja Rp250.000 setelah diskon.</p>
                  </div>
                </div>
                <Pick
                  label="Metode pengiriman"
                  value={courier}
                  onChange={setCourier}
                  options={[
                    ["Reguler", "Reguler (Rp18.000)"],
                    ["Ekspres", "Ekspres (Rp30.000)"],
                  ]}
                />
              </section>
            )}

            <section className="checkout-form-section">
              <div className="checkout-section-title">
                <span>{hasPhysical ? 3 : 1}</span>
                <div>
                  <h2>
                    <WalletCards size={20} /> Pilih metode pembayaran Xendit
                  </h2>
                  <p>Semua biaya transaksi ditanggung Fritzoria (Rp0 untuk pembeli).</p>
                </div>
              </div>
              <div className="simulation-method-fieldset live-channel-fieldset">
                <legend>
                  <QrCode size={17} /> QRIS (Rekomendasi, semua bank & e-wallet)
                </legend>
                <div className="simulation-method-grid">
                  {liveMethods
                    .filter((m) => m.kind === "qris")
                    .map((method) => (
                      <label
                        className={`simulation-method${channel === method.value ? " chosen" : ""}`}
                        key={method.value}
                      >
                        <input
                          type="radio"
                          name="live-channel"
                          value={method.value}
                          checked={channel === method.value}
                          onChange={(e) => setChannel(e.target.value)}
                        />
                        <span className="simulation-method-mark">{method.mark}</span>
                        <strong>{method.label}</strong>
                        <small>Instan · Rp0 admin</small>
                      </label>
                    ))}
                </div>
                <legend>
                  <WalletCards size={17} /> E-wallet
                </legend>
                <div className="simulation-method-grid">
                  {liveMethods
                    .filter((m) => m.kind === "wallet")
                    .map((method) => (
                      <label
                        className={`simulation-method${channel === method.value ? " chosen" : ""}`}
                        key={method.value}
                      >
                        <input
                          type="radio"
                          name="live-channel"
                          value={method.value}
                          checked={channel === method.value}
                          onChange={(e) => setChannel(e.target.value)}
                        />
                        <span className="simulation-method-mark">{method.mark}</span>
                        <strong>{method.label}</strong>
                        <small>Rp0 admin</small>
                      </label>
                    ))}
                </div>
                <legend>
                  <Landmark size={17} /> Virtual account
                </legend>
                <div className="simulation-method-grid">
                  {liveMethods
                    .filter((m) => m.kind === "va")
                    .map((method) => (
                      <label
                        className={`simulation-method${channel === method.value ? " chosen" : ""}`}
                        key={method.value}
                      >
                        <input
                          type="radio"
                          name="live-channel"
                          value={method.value}
                          checked={channel === method.value}
                          onChange={(e) => setChannel(e.target.value)}
                        />
                        <span className="simulation-method-mark">{method.mark}</span>
                        <strong>VA {method.label}</strong>
                        <small>Min. Rp10.000</small>
                      </label>
                    ))}
                </div>
              </div>
            </section>

            <section className="checkout-form-section">
              <div className="checkout-section-title">
                <span>{hasPhysical ? 4 : 2}</span>
                <div>
                  <h2>
                    <Tag size={20} /> Catatan pesanan
                  </h2>
                  <p>Opsional untuk pengemasan atau instruksi pengiriman.</p>
                </div>
              </div>
              <label>
                Catatan (opsional)
                <textarea
                  value={note}
                  maxLength={300}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <div className="gift-note-toggle">
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={asGift}
                    onChange={(e) => setAsGift(e.target.checked)}
                  />
                  <Gift size={15} aria-hidden="true" /> Kirim sebagai kado
                  (gratis kartu ucapan)
                </label>
                {asGift && (
                  <div className="gift-note-fields">
                    <label>
                      Nama pengirim (opsional)
                      <Input
                        maxLength={50}
                        placeholder="Contoh: Raka"
                        value={giftFrom}
                        onChange={(e) => setGiftFrom(e.target.value)}
                      />
                    </label>
                    <label>
                      Pesan kartu ucapan
                      <textarea
                        maxLength={180}
                        placeholder="Selamat ulang tahun, semoga suka dengan buku ini."
                        value={giftMessage}
                        onChange={(e) => setGiftMessage(e.target.value)}
                      />
                    </label>
                    <p className="gift-note-hint">
                      {encodeGiftNote({ from: giftFrom, message: giftMessage }, note).length}
                      /300 karakter tersimpan bersama pesanan.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </fieldset>
        </div>

        <aside className="panel order-summary checkout-order-summary">
          <div className="checkout-summary-head">
            <div>
              <h2>Ringkasan pembayaran</h2>
            </div>
            <span>{selectedMethod.label}</span>
          </div>

          <div className="checkout-summary-items">
            {state.cart.map((line) => {
              const book = books.find((item) => item.slug === line.slug);
              const price =
                line.format === "ebook"
                  ? (book?.ebookPrice ?? book?.price ?? 0)
                  : (book?.price ?? 0);
              return (
                <div
                  className="checkout-summary-item"
                  key={`${line.slug}-${line.format}`}
                >
                  {book && <Cover book={book} />}
                  <span>
                    <strong>{book?.title || line.slug}</strong>
                    <small>
                      {line.qty} × {line.format === "ebook" ? "e-book" : "buku fisik"}
                    </small>
                  </span>
                  <b>{money(price * line.qty)}</b>
                </div>
              );
            })}
          </div>

          <div className="voucher-field">
            <label htmlFor="live-voucher-input">
              <Tag size={15} /> Kode voucher
            </label>
            <div style={{ display: "flex", gap: 7 }}>
              <Input
                id="live-voucher-input"
                value={voucherInput}
                onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                placeholder="Contoh: BACA10"
                disabled={busy}
              />
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => applyVoucher()}
              >
                Pakai
              </Button>
            </div>
            {availableVouchers.length > 0 && (
              <div className="voucher-chips" aria-label="Pilih voucher cepat">
                {availableVouchers.map((v) => {
                  const eligible = voucherUsable(v, total.subtotal);
                  const saving = Math.min(
                    v.max,
                    Math.floor((total.subtotal * v.percent) / 100),
                  );
                  return (
                    <button
                      type="button"
                      key={v.code}
                      disabled={busy}
                      className={`voucher-chip${appliedCode === v.code ? " active" : ""}${!eligible ? " muted-chip" : ""}`}
                      onClick={() => applyVoucher(v.code)}
                    >
                      <strong>{v.code}</strong>
                      <span>
                        {eligible
                          ? `Hemat ${money(saving)}`
                          : `−${v.percent}% (min ${money(v.min)})`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {appliedCode && total.discount > 0 && (
              <p className="small muted" style={{ marginTop: 8 }}>
                Voucher <strong>{appliedCode}</strong> aktif (−{money(total.discount)}).{" "}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setAppliedCode("");
                    setVoucherInput("");
                    setVoucherError("");
                  }}
                >
                  Hapus
                </button>
              </p>
            )}
            {voucherError && (
              <p className="form-error" role="alert" style={{ marginTop: 8 }}>
                {voucherError}
              </p>
            )}
          </div>

          <dl className="checkout-totals">
            <div>
              <dt>Subtotal</dt>
              <dd>{money(total.subtotal)}</dd>
            </div>
            {total.discount > 0 && (
              <div>
                <dt>Potongan voucher</dt>
                <dd>−{money(total.discount)}</dd>
              </div>
            )}
            <div>
              <dt>Pengiriman</dt>
              <dd>{total.shipping ? money(total.shipping) : "Gratis"}</dd>
            </div>
            {total.physical && cartWeightGrams > 0 && (
              <div>
                <dt>Estimasi berat</dt>
                <dd>±{formatWeight(cartWeightGrams)}</dd>
              </div>
            )}
            <div>
              <dt>Biaya admin Xendit</dt>
              <dd>Rp0</dd>
            </div>
            <div className="grand">
              <dt>Total bayar</dt>
              <dd>{money(total.total)}</dd>
            </div>
          </dl>

          <label className="check-label checkout-agreement">
            <input
              type="checkbox"
              checked={agree}
              disabled={busy}
              onChange={(e) => setAgree(e.target.checked)}
            />
            Saya telah memeriksa pesanan dan alamat, serta siap membayar melalui{" "}
            {selectedMethod.label} (Xendit).
          </label>
          {(error || invalid || booksError) && (
            <p role="alert" className="form-error">
              {error || invalid || booksError}
            </p>
          )}
          <Button
            className="wide checkout-primary-action"
            disabled={
              busy ||
              !agree ||
              (hasPhysical && !chosenAddress) ||
              !!invalid ||
              !booksReady ||
              !!booksError
            }
            onClick={() => void submit()}
          >
            {busy ? "Menyiapkan pembayaran…" : `Bayar ${money(total.total)}`}
          </Button>
          <Button
            variant="outline"
            className="wide"
            disabled={busy}
            onClick={() => onBack(appliedCode)}
          >
            <ArrowLeft size={16} aria-hidden="true" /> Kembali ke opsi pembayaran
          </Button>
          <p className="checkout-assurance">
            <ShieldCheck size={15} /> Diproses aman melalui Xendit. Pesanan
            tercatat di Pesanan saya.
          </p>
        </aside>
      </div>
      <AddressEditor open={editor} onClose={() => setEditor(false)} />
      <div style={{ marginTop: 12 }}>
        <Go href="/keranjang" outline>
          Kembali ke keranjang
        </Go>
      </div>
    </div>
  );
}
