import Link from "next/link";
import { ArrowLeft, BookOpen, Headphones, Search } from "lucide-react";

export const metadata = { title: "Halaman tidak ditemukan | Fritzoria" };

export default function NotFound() {
  return (
    <main className="not-found-page">
      <Link href="/" className="brand not-found-brand">
        <span className="brand-mark" aria-hidden="true">f.</span>
        <span>Fritzoria</span>
      </Link>
      <section>
        <div className="not-found-number" aria-hidden="true">404</div>
        <div className="not-found-copy">
          <p className="eyebrow">Halaman tidak ditemukan</p>
          <h1>Sepertinya halaman ini terselip di antara rak.</h1>
          <p>
            Alamat yang Anda buka tidak tersedia atau telah dipindahkan. Mulai
            lagi dari katalog, cari judul, atau hubungi CS bila Anda mengikuti
            tautan pesanan.
          </p>
          <div className="button-row">
            <Link href="/katalog" className="not-found-primary">
              <BookOpen size={17} aria-hidden="true" /> Jelajahi katalog
            </Link>
            <Link href="/" className="not-found-secondary">
              <ArrowLeft size={17} aria-hidden="true" /> Kembali ke beranda
            </Link>
          </div>
        </div>
      </section>
      <nav aria-label="Pilihan bantuan">
        <Link href="/katalog">
          <Search size={17} aria-hidden="true" />
          <span>
            <strong>Cari buku</strong>
            <small>Telusuri seluruh koleksi</small>
          </span>
        </Link>
        <Link href="/kontak">
          <Headphones size={17} aria-hidden="true" />
          <span>
            <strong>Chat CS</strong>
            <small>Tanyakan tautan atau pesanan</small>
          </span>
        </Link>
      </nav>
    </main>
  );
}
