"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Copy, PackageSearch, Truck } from "lucide-react";
import { toast } from "sonner";
import type { OrderStatus } from "@/lib/store/types";
import { money } from "@/lib/store/logic";
import {
  buildGeneralWhatsAppUrl,
  buildOrderWhatsAppUrl,
  formatWhatsAppDisplay,
} from "@/lib/store/contact";
import { useStore } from "./provider";
import { Button, Crumbs, Go, Input, PageHead } from "./shared";
import { OrderStepper } from "./commerce";
import { WhatsAppIcon } from "./social-links";

type TrackedOrder = {
  orderNumber: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
  courier: string;
  paymentMethod: string;
  trackingCourier: string;
  trackingNumber: string;
  total: number;
  paidAt: string | null;
  itemCount: number;
  hasPhysical: boolean;
  history: { status: string; date: string }[];
  simulated?: boolean;
  canViewDetail?: boolean;
};

function phoneLast4(value?: string | null): string {
  const digits = (value || "").replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : "";
}

export function TrackOrder() {
  const { state, guestOrders } = useStore();
  const [orderNumber, setOrderNumber] = useState("");
  const [contact, setContact] = useState(state.session || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TrackedOrder | null>(null);

  const ownOrders = state.session
    ? state.orders.filter((o) => o.email === state.session).slice(0, 5)
    : guestOrders.slice(0, 4);

  function showLocalOrder(o: (typeof ownOrders)[number]) {
    setOrderNumber(o.id);
    setError("");
    setResult({
      orderNumber: o.id,
      status: o.status,
      createdAt: o.date,
      courier: o.courier,
      paymentMethod: o.method,
      trackingCourier: o.trackingCourier || "",
      trackingNumber: o.trackingNumber || "",
      total: o.total,
      paidAt: o.paidAt || null,
      itemCount: o.lines.reduce((sum, line) => sum + line.qty, 0),
      hasPhysical: o.lines.some((line) => line.format === "fisik"),
      history: o.history,
      simulated: "simulated" in o && Boolean(o.simulated),
      canViewDetail: true,
    });
  }

  async function handleLookup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanedOrder = orderNumber.trim().toUpperCase();
    const cleanedContact = contact.trim();
    if (!cleanedOrder || !cleanedContact || busy) return;

    setError("");
    setResult(null);

    if (cleanedOrder.startsWith("FR-SIM-")) {
      const localMatch = guestOrders.find((o) => o.id.toUpperCase() === cleanedOrder);
      if (localMatch) {
        const isEmail = cleanedContact.includes("@");
        const matched = isEmail
          ? localMatch.email.toLowerCase() === cleanedContact.toLowerCase()
          : phoneLast4(localMatch.address?.phone) === phoneLast4(cleanedContact);
        if (matched) {
          showLocalOrder(localMatch);
          return;
        }
      }
      setError(
        "Pesanan simulasi tidak ditemukan di browser ini atau kontak tidak cocok.",
      );
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: cleanedOrder,
          contact: cleanedContact,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        order?: TrackedOrder;
        error?: string;
      };
      if (!response.ok || !body.order) {
        throw new Error(
          body.error ||
            "Pesanan tidak ditemukan atau kontak tidak cocok. Periksa kembali data Anda.",
        );
      }
      const isMine = Boolean(
        state.session &&
          state.orders.some(
            (item) =>
              item.email === state.session &&
              item.id.toUpperCase() === body.order!.orderNumber.toUpperCase(),
          ),
      );
      setResult({ ...body.order, canViewDetail: isMine });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Status pesanan belum dapat diperiksa. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  const copyTracking = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Nomor resi disalin.");
    } catch {
      toast.info(`Nomor resi: ${value}`);
    }
  };

  return (
    <div className="wrap narrow">
      <Crumbs items={[["Lacak pesanan", ""]]} />
      <PageHead
        title="Lacak pesanan"
        description="Masukkan nomor pesanan dan email akun atau 4 digit terakhir nomor HP pemesan untuk melihat status pengiriman terbaru."
      />

      <form className="track-form" onSubmit={handleLookup}>
        <div className="track-form-grid">
          <label>
            Nomor pesanan
            <Input
              name="orderNumber"
              required
              maxLength={40}
              placeholder="Contoh: FR-20261226ABCD"
              value={orderNumber}
              disabled={busy}
              onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            />
          </label>
          <label>
            Email atau 4 digit terakhir HP
            <Input
              name="contact"
              required
              maxLength={254}
              placeholder="nama@email.com atau 1329"
              value={contact}
              disabled={busy}
              onChange={(e) => setContact(e.target.value)}
            />
          </label>
          <Button type="submit" disabled={busy}>
            <PackageSearch size={16} aria-hidden="true" />{" "}
            {busy ? "Melacak…" : "Lacak pesanan"}
          </Button>
        </div>

        {ownOrders.length > 0 && (
          <div className="track-quick" aria-label="Pesanan terbaru Anda">
            <span>Pesanan terbaru Anda:</span>
            {ownOrders.map((o) => (
              <button
                type="button"
                key={o.id}
                className="filter-chip"
                onClick={() => showLocalOrder(o)}
              >
                {o.id} ({o.status})
              </button>
            ))}
          </div>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <p className="track-wa-help">
          <span>Lupa nomor pesanan atau butuh bantuan?</span>
          <a
            href={buildGeneralWhatsAppUrl(state.settings.whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <WhatsAppIcon size={15} /> Chat WhatsApp CS (
            {formatWhatsAppDisplay(state.settings.whatsapp)})
          </a>
        </p>
      </form>

      {result && (
        <section className="track-result" aria-live="polite">
          <OrderStepper status={result.status as OrderStatus} />
          <div className="panel">
            <div className="section-head">
              <div>
                <h2>{result.orderNumber}</h2>
                <p className="muted small">
                  Dibuat pada{" "}
                  {new Date(result.createdAt).toLocaleString("id-ID")}
                </p>
              </div>
              <span className="button-row">
                {result.simulated && (
                  <span className="small-tag status-sim">Simulasi Lokal</span>
                )}
                <span className="status">{result.status}</span>
              </span>
            </div>

            <dl className="track-result-meta">
              <div>
                <dt>Metode & pengiriman</dt>
                <dd>
                  {result.paymentMethod} · {result.courier}
                </dd>
              </div>
              <div>
                <dt>Jumlah buku</dt>
                <dd>{result.itemCount} buku</dd>
              </div>
              <div>
                <dt>Total pesanan</dt>
                <dd>{money(result.total)}</dd>
              </div>
            </dl>

            {result.trackingNumber ? (
              <div className="notice tracking-notice">
                <span>
                  <Truck
                    size={15}
                    aria-hidden="true"
                    style={{ display: "inline", marginRight: 6 }}
                  />
                  <strong>
                    {result.trackingCourier ? `${result.trackingCourier} · ` : ""}
                    Resi: {result.trackingNumber}
                  </strong>
                </span>
                <button
                  type="button"
                  className="copy-chip"
                  onClick={() => void copyTracking(result.trackingNumber)}
                >
                  <Copy size={13} aria-hidden="true" /> Salin resi
                </button>
              </div>
            ) : result.hasPhysical ? (
              <p className="muted small">
                Nomor resi akan tampil otomatis di sini setelah paket diserahkan
                ke ekspedisi.
              </p>
            ) : (
              <p className="muted small">
                Pesanan digital langsung aktif di{" "}
                <Link href="/rak-digital" className="text-link">
                  Rak digital
                </Link>{" "}
                setelah pembayaran terkonfirmasi.
              </p>
            )}

            {result.history.length > 0 && (
              <>
                <h3 style={{ marginTop: 18, marginBottom: 10 }}>
                  Riwayat status
                </h3>
                <ol className="timeline">
                  {result.history.map((h, i) => (
                    <li key={`${h.status}-${i}`}>
                      <span />
                      <div>
                        <strong>{h.status}</strong>
                        <small>
                          {new Date(h.date).toLocaleString("id-ID")}
                        </small>
                      </div>
                    </li>
                  ))}
                </ol>
              </>
            )}

            <div className="button-row" style={{ marginTop: 18 }}>
              <Button asChild variant="outline">
                <a
                  href={buildOrderWhatsAppUrl(
                    state.settings.whatsapp,
                    result.orderNumber,
                    result.status,
                    result.paymentMethod,
                    result.trackingNumber || undefined,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WhatsAppIcon size={16} /> Tanya pesanan via WhatsApp
                </a>
              </Button>
              {result.canViewDetail && (
                <Go href={`/pesanan/${result.orderNumber}`}>
                  Lihat detail lengkap
                </Go>
              )}
              <Go href="/kontak" outline>
                Hubungi CS
              </Go>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
