"use client";
import { useState } from "react";
import { Copy, Gift, Printer, RotateCcw, Truck } from "lucide-react";
import { toast } from "sonner";
import type { Order } from "@/lib/store/types";
import { money } from "@/lib/store/logic";
import { buildOrderWhatsAppUrl } from "@/lib/store/contact";
import { parseOrderNote } from "@/lib/store/gift-note";
import { useStore } from "./provider";
import { Button, Go, PageHead } from "./shared";
import { Confirm } from "./account";
import { OrderStepper } from "./commerce";
import { WhatsAppIcon } from "./social-links";

async function copyValue(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} disalin.`);
  } catch {
    toast.info(`${label}: ${value}`);
  }
}

export function CodOrder({ order: o }: { order: Order }) {
  const { state, books, add, transition } = useStore();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const parsedNote = parseOrderNote(o.note);
  const change = async (status: Order["status"]) => {
    setBusy(true);
    try {
      if (await transition(o.id, status, reason)) setReason("");
    } finally {
      setBusy(false);
    }
  };
  const reorder = () => {
    let added = 0;
    for (const l of o.lines) {
      const b = books.find((item) => item.slug === l.slug && !item.hidden);
      if (b && l.format === "fisik" && !b.preorder && b.stock > 0) {
        if (add(l.slug, "fisik", Math.min(l.qty, b.stock))) added++;
      }
    }
    if (!added) toast.info("Buku dalam pesanan ini sedang habis atau tidak tersedia.");
  };
  return (
    <div className="wrap">
      <PageHead
        title={o.id}
        description="Pesanan tersimpan · Bayar di tempat (COD)"
      >
        <div className="button-row">
          <Button
            variant="outline"
            onClick={() => void copyValue(o.id, "Nomor pesanan")}
          >
            <Copy size={15} /> Salin nomor
          </Button>
          <Button variant="outline" onClick={reorder}>
            <RotateCcw size={15} /> Pesan lagi
          </Button>
          <Go href={`/invoice/${o.id}`} outline>
            <Printer size={16} /> Invoice
          </Go>
        </div>
      </PageHead>
      <OrderStepper status={o.status} />
      <section className="panel">
        <h2>Status: {o.status}</h2>
        <p>
          {["Selesai", "Retur diajukan", "Dikembalikan"].includes(o.status)
            ? "Penerimaan dan pembayaran COD telah dikonfirmasi. Pengembalian dana, jika disetujui, ditangani toko secara terpisah."
            : o.status === "Dibatalkan"
              ? "Pesanan dibatalkan; stok telah dikembalikan."
              : "Belum dibayar. Bayar saat barang diterima."}
        </p>
        {o.lines.map((l) => (
          <p key={`${l.slug}-${l.format}`}>
            {l.qty} × {l.title}: {money(l.price * l.qty)}
          </p>
        ))}
        <p>
          Subtotal: {money(o.subtotal)}
          {o.discount > 0 ? ` · Voucher (${o.voucher}): −${money(o.discount)}` : ""}
          {" · "}Ongkir: {o.shipping ? money(o.shipping) : "Gratis"}
        </p>
        <p>
          <strong>Total: {money(o.total)}</strong>
        </p>
        <p>
          {o.address?.name} · {o.address?.phone}
        </p>
        <p>
          {o.address?.street}, {o.address?.city}, {o.address?.province}{" "}
          {o.address?.postal}
        </p>
        <p>Pengiriman: {o.courier}</p>
        {o.trackingNumber && (
          <div className="notice tracking-notice">
            <span>
              <Truck size={15} style={{ display: "inline", marginRight: 6 }} />
              <strong>
                {o.trackingCourier ? `${o.trackingCourier} · ` : ""}Resi:{" "}
                {o.trackingNumber}
              </strong>
            </span>
            <button
              type="button"
              className="copy-chip"
              onClick={() => void copyValue(o.trackingNumber!, "Nomor resi")}
            >
              <Copy size={13} /> Salin resi
            </button>
          </div>
        )}
        {parsedNote.gift && (
          <div className="gift-card-box">
            <strong>
              <Gift size={15} aria-hidden="true" /> Kartu ucapan kado
            </strong>
            <p>{parsedNote.gift.message}</p>
            <small>Dari: {parsedNote.gift.from}</small>
          </div>
        )}
        {parsedNote.note && <p>Catatan: {parsedNote.note}</p>}
        {o.returnReason && <p>Alasan retur: {o.returnReason}</p>}
        <div className="button-row">
          {o.status === "Menunggu pembayaran" && (
            <Confirm
              title="Batalkan pesanan?"
              text="Stok buku akan dikembalikan. Pesanan yang sudah diproses hanya dapat dibatalkan oleh toko."
              action={() => {
                void change("Dibatalkan");
              }}
            >
              <Button disabled={busy} variant="outline">
                Batalkan pesanan
              </Button>
            </Confirm>
          )}
          {o.status === "Dikirim" && (
            <Confirm
              title="Buku diterima dan COD sudah dibayar?"
              text="Konfirmasi hanya setelah menerima buku dan membayar jumlah tagihan."
              action={() => {
                void change("Selesai");
              }}
            >
              <Button disabled={busy}>Konfirmasi diterima & dibayar</Button>
            </Confirm>
          )}
          <Button asChild variant="outline">
            <a
              href={buildOrderWhatsAppUrl(
                state.settings.whatsapp,
                o.id,
                o.status,
                "COD",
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
      {o.status === "Selesai" && (
        <form
          className="panel form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void change("Retur diajukan");
          }}
        >
          <h2>Ajukan retur seluruh pesanan</h2>
          <label>
            Alasan retur
            <textarea
              required
              minLength={10}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <Button disabled={busy || reason.trim().length < 10} type="submit">
            Ajukan retur
          </Button>
        </form>
      )}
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
      </section>
    </div>
  );
}
