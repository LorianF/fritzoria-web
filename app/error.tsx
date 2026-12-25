"use client";
import Link from "next/link";
import { ArrowLeft, BookOpen, Headphones, RefreshCw } from "lucide-react";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="not-found-page">
      <Link href="/" className="brand not-found-brand">
        <span className="brand-mark" aria-hidden="true">f.</span>
        <span>Fritzoria</span>
      </Link>
      <section>
        <div className="not-found-number" aria-hidden="true">!</div>
        <div className="not-found-copy">
          <h1>Halaman belum dapat dimuat.</h1>
          <p>
            Terjadi gangguan sementara saat menyiapkan halaman ini. Buku,
            keranjang, dan riwayat pesanan Anda tetap aman. Coba muat ulang atau
            kembali ke beranda.
          </p>
          <div className="button-row">
            <button
              type="button"
              className="not-found-primary"
              onClick={reset}
            >
              <RefreshCw size={17} aria-hidden="true" /> Coba muat ulang
            </button>
            <Link href="/" className="not-found-secondary">
              <ArrowLeft size={17} aria-hidden="true" /> Kembali ke beranda
            </Link>
          </div>
        </div>
      </section>
      <nav aria-label="Pilihan bantuan">
        <Link href="/katalog">
          <BookOpen size={17} aria-hidden="true" />
          <span>
            <strong>Jelajahi katalog</strong>
            <small>Telusuri buku fisik dan bacaan digital</small>
          </span>
        </Link>
        <Link href="/kontak">
          <Headphones size={17} aria-hidden="true" />
          <span>
            <strong>Hubungi CS</strong>
            <small>Laporkan kendala halaman atau pesanan</small>
          </span>
        </Link>
      </nav>
    </main>
  );
}
