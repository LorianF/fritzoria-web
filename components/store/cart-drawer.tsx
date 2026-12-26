"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Heart, Minus, Plus, ShoppingBag, Tag, Trash2, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useStore } from "./provider";
import { Button, Cover } from "./shared";
import { WhatsAppIcon } from "./social-links";
import { buildCartWhatsAppUrl } from "@/lib/store/contact";
import {
  isVoucherAvailable,
  money,
  totals,
  unit,
  voucherUsable,
} from "@/lib/store/logic";
import { freeShippingProgress } from "@/lib/store/admin-analytics";

export function CartDrawer() {
  const { state, books, update, wish } = useStore();
  const [open, setOpen] = useState(false);
  const [pop, setPop] = useState(false);

  const itemCount = state.cart.reduce((sum, line) => sum + line.qty, 0);
  const prevCountRef = useRef(itemCount);
  useEffect(() => {
    const prev = prevCountRef.current;
    prevCountRef.current = itemCount;
    if (itemCount > prev) {
      const start = window.setTimeout(() => setPop(true), 0);
      const stop = window.setTimeout(() => setPop(false), 280);
      return () => {
        window.clearTimeout(start);
        window.clearTimeout(stop);
      };
    }
  }, [itemCount]);
  const t = totals(state.cart, books, undefined, "Reguler");
  const shipGoal = freeShippingProgress(t.subtotal);
  const activeVouchers = state.vouchers.filter((v) => isVoucherAvailable(v));

  const moveItemToWishlist = (slug: string, format: "fisik" | "ebook", title?: string) => {
    if (!state.wish.includes(slug)) {
      wish(slug);
    } else {
      toast.success(`${title || "Buku"} sudah ada di wishlist.`);
    }
    update((s) => ({
      ...s,
      cart: s.cart.filter((x) => !(x.slug === slug && x.format === format)),
    }));
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) toast.dismiss();
        setOpen(next);
      }}
    >
      <SheetTrigger asChild>
        <button
          type="button"
          className="icon-button"
          aria-label={itemCount ? `Keranjang (${itemCount} buku)` : "Keranjang"}
        >
          <ShoppingBag aria-hidden="true" />
          <span className="count" data-pop={pop ? "true" : undefined}>
            {itemCount || ""}
          </span>
        </button>
      </SheetTrigger>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="mini-cart-sheet"
      >
        <SheetHeader className="mini-cart-head">
          <div>
            <SheetTitle>
              Keranjang{itemCount ? ` (${itemCount})` : ""}
            </SheetTitle>
            <SheetDescription>
              Ringkasan cepat buku sebelum checkout.
            </SheetDescription>
          </div>
          <SheetClose asChild>
            <button
              type="button"
              className="icon-button"
              aria-label="Tutup keranjang"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </SheetClose>
        </SheetHeader>

        <div className="mini-cart-body">
          {!state.cart.length ? (
            <div className="mini-cart-empty">
              <p>
                Keranjangmu masih kosong. Pilih buku dari katalog untuk mulai
                berbelanja.
              </p>
              <Button asChild onClick={() => setOpen(false)}>
                <Link href="/katalog">Lihat katalog</Link>
              </Button>
            </div>
          ) : (
            <>
              {t.physical && (
                <div
                  className={`free-ship-banner${shipGoal.qualified ? " qualified" : ""}`}
                >
                  <p>
                    <Truck size={16} aria-hidden="true" />
                    <span>
                      {shipGoal.qualified ? (
                        <strong>Pesanan ini memenuhi syarat gratis ongkir.</strong>
                      ) : (
                        <>
                          Tambah <strong>{money(shipGoal.remaining)}</strong> lagi
                          untuk <strong>gratis ongkir</strong>.
                        </>
                      )}
                    </span>
                  </p>
                  <Progress
                    value={shipGoal.percent}
                    aria-label="Progres gratis ongkir"
                  />
                </div>
              )}

              <div className="mini-cart-list">
                {state.cart.map((line) => {
                  const book = books.find((item) => item.slug === line.slug);
                  const lineTotal = (book ? unit(book, line.format) : 0) * line.qty;
                  return (
                    <article
                      className="mini-cart-item"
                      key={`${line.slug}-${line.format}`}
                    >
                      {book && (
                        <Link
                          href={`/buku/${book.slug}`}
                          onClick={() => setOpen(false)}
                        >
                          <Cover book={book} />
                        </Link>
                      )}
                      <div className="mini-cart-item-main">
                        <Link
                          href={`/buku/${line.slug}`}
                          className="mini-cart-title"
                          onClick={() => setOpen(false)}
                        >
                          {book?.title || "Buku tidak tersedia"}
                        </Link>
                        <p className="muted small">
                          {book?.author} ·{" "}
                          {line.format === "ebook" ? "E-book" : "Buku fisik"}
                        </p>
                        <strong className="mini-cart-price">
                          {money(lineTotal)}
                        </strong>
                        <div className="mini-cart-controls">
                          {line.format === "fisik" && (
                            <div className="quantity mini-cart-qty">
                              <button
                                type="button"
                                aria-label={`Kurangi ${book?.title || line.slug}`}
                                disabled={line.qty <= 1}
                                onClick={() =>
                                  update((s) => ({
                                    ...s,
                                    cart: s.cart.map((x) =>
                                      x.slug === line.slug && x.format === line.format
                                        ? { ...x, qty: Math.max(1, x.qty - 1) }
                                        : x,
                                    ),
                                  }))
                                }
                              >
                                <Minus size={14} aria-hidden="true" />
                              </button>
                              <span>{line.qty}</span>
                              <button
                                type="button"
                                aria-label={`Tambah ${book?.title || line.slug}`}
                                disabled={!book || line.qty >= book.stock}
                                onClick={() =>
                                  update((s) => ({
                                    ...s,
                                    cart: s.cart.map((x) =>
                                      x.slug === line.slug && x.format === line.format
                                        ? {
                                            ...x,
                                            qty: Math.min(book?.stock || 0, x.qty + 1),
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
                          <div className="mini-cart-links">
                            <button
                              type="button"
                              className="text-link small"
                              onClick={() =>
                                moveItemToWishlist(line.slug, line.format, book?.title)
                              }
                            >
                              <Heart size={13} aria-hidden="true" /> Simpan ke wishlist
                            </button>
                            <button
                              type="button"
                              className="text-link small"
                              onClick={() =>
                                update((s) => ({
                                  ...s,
                                  cart: s.cart.filter(
                                    (x) =>
                                      !(x.slug === line.slug && x.format === line.format),
                                  ),
                                }))
                              }
                            >
                              <Trash2 size={13} aria-hidden="true" /> Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {activeVouchers.length > 0 && (
                <div className="mini-cart-vouchers" aria-label="Voucher aktif">
                  <p className="mini-cart-vouchers-title">
                    <Tag size={14} aria-hidden="true" /> Voucher tersedia saat
                    checkout
                  </p>
                  <div className="mini-cart-voucher-list">
                    {activeVouchers.slice(0, 3).map((v) => {
                      const eligible = voucherUsable(v, t.subtotal);
                      const saving = Math.min(
                        v.max,
                        Math.floor((t.subtotal * v.percent) / 100),
                      );
                      return (
                        <div
                          key={v.code}
                          className={`mini-cart-voucher-row${eligible ? " eligible" : ""}`}
                        >
                          <strong>{v.code}</strong>
                          <span>
                            {eligible
                              ? `Hemat ${money(saving)}`
                              : `Min. ${money(v.min)} (−${v.percent}%)`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {state.cart.length > 0 && (
          <div className="mini-cart-footer">
            <div className="mini-cart-sum">
              <span>Subtotal</span>
              <strong>{money(t.subtotal)}</strong>
            </div>
            <p className="muted small">
              {t.physical
                ? t.shipping === 0
                  ? "Estimasi ongkir reguler: Gratis"
                  : `Estimasi ongkir reguler: ${money(t.shipping)}`
                : "Pesanan digital tanpa ongkir"}
            </p>
            <div className="mini-cart-actions">
              <Button asChild className="wide" onClick={() => setOpen(false)}>
                <Link href="/checkout">Lanjut checkout</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="wide"
                onClick={() => setOpen(false)}
              >
                <Link href="/keranjang">Buka keranjang penuh</Link>
              </Button>
            </div>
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
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
