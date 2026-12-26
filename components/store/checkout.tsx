"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useStore } from "./provider";
import {
  Button,
  Blank,
  CheckoutProgress,
  Cover,
  Input,
  PageHead,
  Pick,
  Go,
  LoadingState,
} from "./shared";
import { AddressEditor } from "./account";
import {
  totals,
  money,
  unit,
  cartError,
  estimateCartWeightGrams,
  formatWeight,
  voucherUsable,
  isVoucherExpired,
  isVoucherAvailable,
} from "@/lib/store/logic";
import type { GuestOrder } from "@/lib/store/types";
import { encodeGiftNote } from "@/lib/store/gift-note";
import { createOrder } from "@/lib/supabase/orders";
import { SimulationCheckout } from "./simulation-checkout";
import { LiveCheckout } from "./live-checkout";
import {
  Banknote,
  Check,
  CreditCard,
  Gift,
  MapPin,
  QrCode,
  ShieldCheck,
  Tag,
  Truck,
} from "lucide-react";

type GuestSimPayment =
  | "Transfer Bank (Simulasi)"
  | "QRIS (Simulasi)"
  | "COD (Simulasi)";

function GuestSimulationCheckout() {
  const {
    state,
    books,
    booksReady,
    booksError,
    update,
    saveGuestOrder,
  } = useStore();
  const router = useRouter();
  const hasPhysical = state.cart.some((l) => l.format === "fisik");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("");
  const [postal, setPostal] = useState("");
  const [courier, setCourier] = useState<"Reguler" | "Ekspres">("Reguler");
  const [paymentMethod, setPaymentMethod] = useState<GuestSimPayment>(
    "Transfer Bank (Simulasi)",
  );
  const [note, setNote] = useState("");
  const [asGift, setAsGift] = useState(false);
  const [giftFrom, setGiftFrom] = useState("");
  const [giftMessage, setGiftMessage] = useState("");
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedCode, setAppliedCode] = useState("");
  const [voucherError, setVoucherError] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);

  const activeVoucher = appliedCode
    ? state.vouchers.find((v) => v.code === appliedCode.toUpperCase())
    : undefined;
  const total = totals(state.cart, books, activeVoucher, courier);
  const cartWeightGrams = estimateCartWeightGrams(state.cart, books);
  const invalid =
    cartError(state.cart, books) ||
    (state.cart.some((l) => books.find((b) => b.slug === l.slug)?.preorder)
      ? "Buku preorder belum tersedia untuk checkout."
      : "");

  const availableVouchers = state.vouchers.filter((v) => isVoucherAvailable(v));
  const effectiveMethod: GuestSimPayment =
    !hasPhysical && paymentMethod === "COD (Simulasi)"
      ? "QRIS (Simulasi)"
      : paymentMethod;

  const applyVoucher = (overrideCode?: string) => {
    setVoucherError("");
    const code = (overrideCode ?? voucherInput).trim().toUpperCase();
    if (!code) {
      setAppliedCode("");
      return;
    }
    const found = state.vouchers.find((v) => v.code === code);
    if (!found || !found.active) {
      setVoucherError("Kode voucher tidak valid atau sedang nonaktif.");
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
      setVoucherError(
        `Minimum belanja untuk ${code} adalah ${money(found.min)}.`,
      );
      return;
    }
    setVoucherInput(code);
    setAppliedCode(code);
    toast.success(`Voucher ${code} diterapkan.`);
  };

  const submitGuest = async () => {
    if (lock.current || invalid || !booksReady || booksError) return;
    if (name.trim().length < 2) {
      setError("Masukkan nama penerima minimal 2 karakter.");
      return;
    }
    if (phone.trim().length < 8) {
      setError("Masukkan nomor telepon yang valid (minimal 8 digit).");
      return;
    }
    if (hasPhysical) {
      if (street.trim().length < 8) {
        setError("Masukkan alamat lengkap minimal 8 karakter.");
        return;
      }
      if (city.trim().length < 2 || province.trim().length < 2) {
        setError("Lengkapi kota dan provinsi pengiriman.");
        return;
      }
      if (!/^\d{5}$/.test(postal.trim())) {
        setError("Kode pos harus terdiri dari 5 digit angka.");
        return;
      }
    }
    if (!agree) {
      setError("Centang pernyataan konfirmasi sebelum menyelesaikan pesanan.");
      return;
    }

    lock.current = true;
    setBusy(true);
    setError("");
    const lines = state.cart.map((l) => ({ ...l }));
    const usableCode =
      activeVoucher && voucherUsable(activeVoucher, total.subtotal)
        ? activeVoucher.code
        : undefined;
    const combinedNote = asGift
      ? encodeGiftNote({ from: giftFrom, message: giftMessage }, note)
      : note.trim();

    try {
      const response = await fetch("/api/checkout/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          ...(hasPhysical
            ? {
                street: street.trim(),
                city: city.trim(),
                province: province.trim(),
                postal: postal.trim(),
                courier,
              }
            : {}),
          paymentMethod: effectiveMethod,
          voucherCode: usableCode,
          note: combinedNote || undefined,
          lines,
        }),
      });
      const result = (await response.json()) as {
        order?: GuestOrder;
        error?: string;
      };
      if (!response.ok || !result.order) {
        throw new Error(
          result.error || "Simulasi checkout belum dapat diproses.",
        );
      }

      saveGuestOrder(result.order);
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
      toast.success("Pesanan simulasi berhasil dibuat.");
      router.push(`/pesanan/${result.order.id}`);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Simulasi checkout belum dapat diselesaikan.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="wrap checkout-page">
      <PageHead
        title="Simulasi Checkout Lokal"
        description="Selesaikan pesanan simulasi langsung di browser tanpa perlu masuk akun."
      />
      <p className="notice">
        Anda sedang berbelanja sebagai tamu (<strong>Simulasi Lokal</strong>:
        tidak memotong stok server maupun rekening asli). Punya akun?{" "}
        <Link href="/masuk?next=/checkout" className="text-link">
          Masuk untuk checkout COD / Xendit asli
        </Link>
        .
      </p>
      <CheckoutProgress current={2} />

      <div className="checkout-layout">
        <div className="panel checkout-form-panel">
          <fieldset disabled={busy}>
            <section className="checkout-form-section">
              <div className="checkout-section-title">
                <span>1</span>
                <div>
                  <h2>
                    <MapPin size={20} aria-hidden="true" />{" "}
                    {hasPhysical ? "Data & alamat pengiriman" : "Data pemesan"}
                  </h2>
                  <p>
                    {hasPhysical
                      ? "Digunakan untuk mencetak resi dan invoice simulasi."
                      : "Digunakan untuk invoice pesanan digital simulasi."}
                  </p>
                </div>
              </div>
              <div className="form-grid">
                <label>
                  Nama penerima
                  <Input
                    name="name"
                    required
                    minLength={2}
                    maxLength={80}
                    placeholder="Contoh: Nadira Putri"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label>
                  Nomor telepon
                  <Input
                    name="phone"
                    required
                    minLength={8}
                    maxLength={20}
                    placeholder="081234567890"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </label>
                {hasPhysical && (
                  <>
                    <label className="span-two">
                      Alamat lengkap
                      <textarea
                        name="street"
                        required
                        minLength={8}
                        maxLength={250}
                        placeholder="Jalan, nomor rumah, kecamatan, dan patokan"
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                      />
                    </label>
                    <label>
                      Kota / kabupaten
                      <Input
                        name="city"
                        required
                        minLength={2}
                        maxLength={80}
                        placeholder="Yogyakarta"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                    </label>
                    <label>
                      Provinsi
                      <Input
                        name="province"
                        required
                        minLength={2}
                        maxLength={80}
                        placeholder="DI Yogyakarta"
                        value={province}
                        onChange={(e) => setProvince(e.target.value)}
                      />
                    </label>
                    <label>
                      Kode pos (5 digit)
                      <Input
                        name="postal"
                        required
                        maxLength={5}
                        placeholder="55281"
                        value={postal}
                        onChange={(e) => setPostal(e.target.value)}
                      />
                    </label>
                  </>
                )}
              </div>
            </section>

            {hasPhysical && (
              <section className="checkout-form-section">
                <div className="checkout-section-title">
                  <span>2</span>
                  <div>
                    <h2>
                      <Truck size={20} aria-hidden="true" /> Pengiriman
                    </h2>
                    <p>
                      Gratis ongkir mulai Rp250.000 (dihitung setelah potongan
                      voucher).
                    </p>
                  </div>
                </div>
                <Pick
                  label="Metode pengiriman"
                  value={courier}
                  onChange={(v) => setCourier(v as "Reguler" | "Ekspres")}
                  options={[
                    ["Reguler", "Reguler (Rp18.000)"],
                    ["Ekspres", "Ekspres (Rp30.000)"],
                  ]}
                />
              </section>
            )}

            <section className="checkout-form-section">
              <div className="checkout-section-title">
                <span>{hasPhysical ? 3 : 2}</span>
                <div>
                  <h2>
                    <CreditCard size={20} aria-hidden="true" /> Metode
                    pembayaran simulasi
                  </h2>
                  <p>Pilih metode pembayaran untuk menyelesaikan alur pesanan.</p>
                </div>
              </div>
              <div className="simulation-method-grid">
                {(
                  [
                    {
                      value: "Transfer Bank (Simulasi)",
                      mark: "BANK",
                      desc: "Virtual account simulasi",
                    },
                    {
                      value: "QRIS (Simulasi)",
                      mark: "QRIS",
                      desc: "Pembayaran instan simulasi",
                    },
                    ...(hasPhysical
                      ? [
                          {
                            value: "COD (Simulasi)" as const,
                            mark: "COD",
                            desc: "Bayar di tempat simulasi",
                          },
                        ]
                      : []),
                  ] as const
                ).map((item) => (
                  <label
                    key={item.value}
                    className={`simulation-method${effectiveMethod === item.value ? " chosen" : ""}`}
                  >
                    <input
                      type="radio"
                      name="guest-payment-method"
                      value={item.value}
                      checked={effectiveMethod === item.value}
                      onChange={() => setPaymentMethod(item.value)}
                    />
                    <span className="simulation-method-mark">{item.mark}</span>
                    <strong>{item.value}</strong>
                    <small>{item.desc}</small>
                  </label>
                ))}
              </div>
              <label style={{ marginTop: 18 }}>
                Catatan pesanan (opsional)
                <textarea
                  value={note}
                  maxLength={300}
                  placeholder="Catatan pengemasan atau pengiriman"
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
              <h2>Ringkasan simulasi</h2>
            </div>
            <span>{state.cart.reduce((sum, line) => sum + line.qty, 0)} buku</span>
          </div>
          <div className="checkout-summary-items">
            {state.cart.map((line) => {
              const book = books.find((item) => item.slug === line.slug);
              return (
                <div
                  className="checkout-summary-item"
                  key={`${line.slug}-${line.format}`}
                >
                  {book && <Cover book={book} />}
                  <span>
                    <strong>{book?.title || line.slug}</strong>
                    <small>
                      {line.qty} ×{" "}
                      {line.format === "ebook" ? "e-book" : "buku fisik"}
                    </small>
                  </span>
                  <b>{money((book ? unit(book, line.format) : 0) * line.qty)}</b>
                </div>
              );
            })}
          </div>
          <div className="voucher-field">
            <label htmlFor="guest-voucher-input">
              <Tag size={15} aria-hidden="true" /> Kode voucher
            </label>
            <div style={{ display: "flex", gap: 7 }}>
              <Input
                id="guest-voucher-input"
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
                Voucher <strong>{appliedCode}</strong> aktif (−
                {money(total.discount)}).{" "}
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
            <div className="grand">
              <dt>Total</dt>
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
            Saya memahami ini adalah simulasi checkout lokal dan telah memeriksa
            rincian pesanan.
          </label>
          {(error || invalid || booksError) && (
            <p role="alert" className="form-error">
              {error || invalid || booksError}
            </p>
          )}
          <Button
            className="wide checkout-primary-action"
            disabled={busy || !!invalid || !booksReady || !!booksError}
            onClick={() => void submitGuest()}
          >
            {busy
              ? "Memproses simulasi…"
              : `Selesaikan Simulasi Pesanan (${money(total.total)})`}
          </Button>
          <Go href="/keranjang" outline className="wide">
            Kembali ke keranjang
          </Go>
          <p className="checkout-assurance">
            <ShieldCheck size={15} aria-hidden="true" /> Pesanan simulasi
            tersimpan lokal dan langsung menghasilkan bukti invoice.
          </p>
        </aside>
      </div>
    </div>
  );
}

export function Checkout({
  testEnabled = false,
  liveEnabled = false,
}: {
  testEnabled?: boolean;
  liveEnabled?: boolean;
}) {
  const {
    state,
    accountReady,
    books,
    booksReady,
    booksError,
    update,
    refreshBooks,
    refreshOrders,
    refreshStoreMeta,
  } = useStore();
  const [address, setAddress] = useState("");
  const [mode, setMode] = useState<"cod" | "live" | "test">("cod");
  const [courier, setCourier] = useState("Reguler");
  const [note, setNote] = useState("");
  const [asGift, setAsGift] = useState(false);
  const [giftFrom, setGiftFrom] = useState("");
  const [giftMessage, setGiftMessage] = useState("");
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedCode, setAppliedCode] = useState("");
  const [voucherError, setVoucherError] = useState("");
  const [editor, setEditor] = useState(false);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");
  const lock = useRef(false);
  const router = useRouter();
  const addresses = state.addresses.filter((a) => a.email === state.session);
  const chosen =
    addresses.find((a) => a.id === address) ||
    addresses.find((a) => a.primary) ||
    addresses[0];

  const activeVoucher = appliedCode
    ? state.vouchers.find((v) => v.code === appliedCode.toUpperCase())
    : undefined;
  const total = totals(state.cart, books, activeVoucher, courier);
  const cartWeightGrams = estimateCartWeightGrams(state.cart, books);

  const invalid =
    cartError(state.cart, books) ||
    (state.cart.some((l) => l.format !== "fisik")
      ? liveEnabled
        ? "Keranjang berisi e-book. Gunakan Pembayaran Online (Xendit) untuk menyelesaikan checkout e-book."
        : "Checkout COD hanya tersedia untuk buku fisik. Hapus e-book dari keranjang terlebih dahulu."
      : "") ||
    (state.cart.some((l) => books.find((b) => b.slug === l.slug)?.preorder)
      ? "Buku preorder belum tersedia untuk checkout."
      : "");

  if (!accountReady) return <LoadingState title="Memuat checkout" rows={2} />;
  if (!state.session) {
    if (!state.cart.length) {
      return (
        <div className="wrap">
          <Blank
            pageTitle
            title="Keranjang kosong"
            text="Pilih buku di katalog terlebih dahulu untuk mencoba Simulasi Checkout Lokal, atau masuk ke akun Anda."
          />
          <p className="notice">
            Sudah memiliki akun?{" "}
            <Link href="/masuk?next=/checkout" className="text-link">
              Masuk ke akun Fritzoria
            </Link>
            .
          </p>
        </div>
      );
    }
    return <GuestSimulationCheckout />;
  }
  if (created)
    return (
      <div className="wrap">
        <PageHead
          title="Pesanan berhasil dibuat"
          description={`${created} · COD (belum dibayar)`}
        />
        <p>
          Bayar saat barang diterima. Membuat pesanan tidak memotong saldo Anda.
        </p>
        <Go href={`/pesanan/${created}`}>Lihat pesanan</Go>
      </div>
    );
  if (liveEnabled && mode === "live") {
    return (
      <LiveCheckout
        initialVoucher={appliedCode}
        onBack={(voucherCode) => {
          if (typeof voucherCode === "string") {
            setAppliedCode(voucherCode);
            setVoucherInput(voucherCode);
          }
          setMode("cod");
        }}
      />
    );
  }
  if (testEnabled && mode === "test") {
    return <SimulationCheckout onBack={() => setMode("cod")} />;
  }
  if (!state.cart.length)
    return (
      <div className="wrap">
        <Blank
          pageTitle
          title="Keranjang kosong"
          text={
            liveEnabled
              ? "Pilih buku di katalog terlebih dahulu. Di checkout tersedia COD serta pembayaran online Xendit (QRIS, VA, dan e-wallet)."
              : "Pilih buku fisik terlebih dahulu. Di checkout tersedia COD untuk pesanan asli serta 13 virtual account/e-wallet Xendit Mode Tes tanpa uang sungguhan."
          }
        />
        {testEnabled && (
          <p className="notice">
            Metode online Mode Tes muncul setelah ada buku fisik di keranjang:
            DANA, OVO, ShopeePay, LinkAja, AstraPay, GoPay, serta VA BNI,
            BRI, BCA, Mandiri, Permata, CIMB, dan BSI.
          </p>
        )}
      </div>
    );

  const availableVouchers = state.vouchers.filter((v) => isVoucherAvailable(v));
  const applyVoucher = (overrideCode?: string) => {
    setVoucherError("");
    const code = (overrideCode ?? voucherInput).trim().toUpperCase();
    if (!code) {
      setAppliedCode("");
      return;
    }
    const found = state.vouchers.find((v) => v.code === code);
    if (!found || !found.active) {
      setVoucherError("Kode voucher tidak valid atau sedang nonaktif.");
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
      setVoucherError(
        `Minimum belanja untuk ${code} adalah ${money(found.min)}.`,
      );
      return;
    }
    setVoucherInput(code);
    setAppliedCode(code);
    toast.success(`Voucher ${code} diterapkan.`);
  };

  const submit = async () => {
    if (
      lock.current ||
      invalid ||
      !chosen ||
      !agree ||
      !booksReady ||
      booksError
    )
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    const lines = state.cart.map((l) => ({ ...l }));
    const usableCode =
      activeVoucher && voucherUsable(activeVoucher, total.subtotal)
        ? activeVoucher.code
        : "";
    const combinedNote = asGift
      ? encodeGiftNote({ from: giftFrom, message: giftMessage }, note)
      : note.trim();
    try {
      const fingerprint = JSON.stringify({
        user: state.session,
        lines: [...lines].sort((a, b) => a.slug.localeCompare(b.slug)),
        address: chosen.id,
        courier,
        note: combinedNote,
        voucher: usableCode,
        total: total.total,
      });
      const storageKey = `fritzoria-checkout:${state.session}`;
      let previous: { fingerprint?: string; key?: string } = {};
      try {
        previous = JSON.parse(localStorage.getItem(storageKey) || "{}");
      } catch {
        /* replace invalid device data */
      }
      const key =
        previous.fingerprint === fingerprint && previous.key
          ? previous.key
          : crypto.randomUUID();
      localStorage.setItem(storageKey, JSON.stringify({ fingerprint, key }));
      const id = await createOrder({
        key,
        addressId: chosen.id,
        lines,
        courier,
        note: combinedNote,
        total: total.total,
        voucherCode: usableCode || undefined,
      });
      setCreated(id);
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
      } catch {
        /* committed order remains valid */
      }
      await Promise.all([refreshOrders(), refreshBooks(), refreshStoreMeta()]);
      toast.success("Pesanan tersimpan. Pembayaran COD belum diterima.");
      router.push(`/pesanan/${id}`);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Pesanan belum dapat dikonfirmasi. Coba lagi.",
      );
      await refreshBooks();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="wrap checkout-page">
      <PageHead
        title="Checkout"
        description={
          liveEnabled
            ? "Pilih bayar di tempat (COD) atau pembayaran online Xendit (QRIS, VA, E-wallet)"
            : testEnabled
              ? "Buku fisik · COD atau pembayaran online Mode Tes"
              : "Buku fisik · Bayar di tempat (COD)"
        }
      />
      <CheckoutProgress current={2} />
      {(liveEnabled || testEnabled) && (
        <section className="checkout-methods" aria-labelledby="payment-method-title">
          <div className="checkout-methods-copy">
            <h2 id="payment-method-title">Pilih jalur pembayaran</h2>
            <p>
              {liveEnabled
                ? "COD dibayar saat barang tiba. Pembayaran online Xendit mendukung QRIS, VA, dan e-wallet dengan biaya admin Rp0."
                : "COD membuat pesanan asli. Xendit Mode Tes hanya menguji alur pembayaran tanpa uang sungguhan."}
            </p>
          </div>
          <div className="checkout-method-grid">
            <button
              type="button"
              className="checkout-method-card chosen"
              aria-pressed="true"
            >
              <span className="checkout-method-icon">
                <Banknote size={22} />
              </span>
              <span>
                <strong>Bayar di tempat</strong>
                <small>Pesanan asli · dibayar saat buku diterima</small>
              </span>
              <Check className="checkout-method-check" size={18} />
            </button>
            {liveEnabled && (
              <button
                type="button"
                className="checkout-method-card"
                aria-pressed="false"
                onClick={() => setMode("live")}
              >
                <span className="checkout-method-icon">
                  <QrCode size={22} />
                </span>
                <span>
                  <strong>Pembayaran Online Xendit</strong>
                  <small>QRIS, 6 e-wallet & 7 VA · biaya admin Rp0</small>
                </span>
                <span className="small-tag">Online</span>
              </button>
            )}
            {testEnabled && (
              <button
                type="button"
                className="checkout-method-card test"
                aria-pressed="false"
                onClick={() => setMode("test")}
              >
                <span className="checkout-method-icon">
                  <CreditCard size={22} />
                </span>
                <span>
                  <strong>Xendit Mode Tes</strong>
                  <small>13 VA & e-wallet · tanpa uang sungguhan</small>
                </span>
                <span className="test-flag">Mode Tes</span>
              </button>
            )}
          </div>
          {testEnabled && (
            <div className="checkout-method-foot">
              <span>
                <ShieldCheck size={16} /> Data tes tidak mengubah pesanan asli atau stok.
              </span>
              <Go href="/pesanan-simulasi" outline>
                Riwayat Mode Tes
              </Go>
            </div>
          )}
        </section>
      )}
      <div className="checkout-layout">
        <div className="panel checkout-form-panel">
          <fieldset disabled={busy}>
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
                value={chosen?.id || ""}
                onChange={setAddress}
                options={addresses.map((a) => [a.id, `${a.label}: ${a.name}`])}
              />
              {chosen && (
                <p className="checkout-address-preview">
                  {chosen.name} · {chosen.phone}
                  <br />
                  {chosen.street}, {chosen.city}, {chosen.province}{" "}
                  {chosen.postal}
                </p>
              )}
              <Button variant="outline" onClick={() => setEditor(true)}>
                Tambah alamat
              </Button>
            </section>
            <section className="checkout-form-section">
              <div className="checkout-section-title">
                <span>2</span>
                <div>
                  <h2>
                    <Truck size={20} /> Pengiriman
                  </h2>
                  <p>Pilih kecepatan pengiriman buku.</p>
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
              <p className="muted">
                Gratis ongkir mulai Rp250.000 (dihitung setelah potongan voucher).
                Nomor resi akan muncul di detail pesanan setelah dikirim.
              </p>
            </section>
            <section className="checkout-form-section">
              <div className="checkout-section-title">
                <span>3</span>
                <div>
                  <h2>
                    <Banknote size={20} /> Catatan pesanan
                  </h2>
                  <p>COD dipilih. Pembayaran dilakukan saat buku diterima.</p>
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
              <h2>Ringkasan pesanan</h2>
            </div>
            <span>{state.cart.reduce((sum, line) => sum + line.qty, 0)} buku</span>
          </div>
          <div className="checkout-summary-items">
            {state.cart.map((line) => {
              const book = books.find((item) => item.slug === line.slug);
              return (
                <div
                  className="checkout-summary-item"
                  key={`${line.slug}-${line.format}`}
                >
                  {book && <Cover book={book} />}
                  <span>
                    <strong>{book?.title || line.slug}</strong>
                    <small>
                      {line.qty} × {line.format}
                    </small>
                  </span>
                  <b>{money((book ? unit(book, line.format) : 0) * line.qty)}</b>
                </div>
              );
            })}
          </div>
          <div className="voucher-field">
            <label htmlFor="cod-voucher-input">
              <Tag size={15} /> Kode voucher
            </label>
            <div style={{ display: "flex", gap: 7 }}>
              <Input
                id="cod-voucher-input"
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
            <div className="grand">
              <dt>Total</dt>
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
            Saya telah memeriksa alamat dan total, serta memilih bayar saat
            barang diterima.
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
              !chosen ||
              !!invalid ||
              !booksReady ||
              !!booksError
            }
            onClick={() => void submit()}
          >
            {busy ? "Menyimpan pesanan…" : "Buat pesanan COD"}
          </Button>
          <Go href="/keranjang" outline className="wide">
            Kembali ke keranjang
          </Go>
          <p className="checkout-assurance">
            <ShieldCheck size={15} /> Pesanan baru dibuat setelah tombol konfirmasi ditekan.
          </p>
        </aside>
      </div>
      <AddressEditor open={editor} onClose={() => setEditor(false)} />
    </div>
  );
}
