"use client";
import Link from "next/link";
import { MessageSquare, Tag } from "lucide-react";
import { toast } from "sonner";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { useStore } from "./provider";
import { Button, Go, Grid, PageHead, Crumbs } from "./shared";
import { isVoucherAvailable } from "@/lib/store/logic";
import { CustomerSupport } from "./support";

const content: Record<
  string,
  { title: string; lead: string; sections: string[][] }
> = {
  tentang: {
    title: "Tentang Fritzoria",
    lead: "Temukan buku berikutnya dan pahami layanan yang tersedia.",
    sections: [
      [
        "Buku untuk setiap pembaca",
        "Katalog mencakup novel, sastra, buku anak, manga, bisnis, agama, dan teknologi. Identitas buku merujuk pada sumber yang dicantumkan.",
      ],
      [
        "Pembayaran & checkout",
        "Tersedia Bayar di tempat (COD) dan pembayaran online melalui Xendit (QRIS, e-wallet, serta Virtual Account dengan biaya admin Rp0 untuk pembeli saat mode Live aktif). Kode voucher divalidasi langsung di server saat checkout.",
      ],
      [
        "Data akun lintas perangkat",
        "Akun, profil, alamat, wishlist, katalog, pesanan, nomor resi, voucher, ulasan pembeli terverifikasi, progres baca/bookmark reader, dan percakapan CS tersimpan aman di Supabase.",
      ],
      [
        "Bacaan digital",
        "Pride and Prejudice tersedia gratis melalui reader lengkap. E-book dengan naskah privat yang diunggah pengelola dapat dibeli tanpa ongkir dan langsung dibaca di Rak digital.",
      ],
    ],
  },
  pengiriman: {
    title: "Informasi pengiriman",
    lead: "Tarif transparan yang ditampilkan sebelum pesanan dibuat.",
    sections: [
      [
        "Buku fisik",
        "Reguler Rp18.000 atau ekspres Rp30.000. Pengiriman dikelola toko; nomor resi dan ekspedisi dicantumkan admin pada detail pesanan setelah paket dikirim.",
      ],
      [
        "Gratis ongkir",
        "Gratis ongkir ketika total belanja setelah potongan voucher mencapai Rp250.000. E-book tidak dikenai ongkir.",
      ],
      [
        "Alamat dan status",
        "Alamat tersimpan di akun. Salinan alamat pesanan tidak berubah ketika alamat akun diubah. Status perjalanan pesanan tercatat lengkap di halaman Pesanan saya.",
      ],
      [
        "Preorder",
        "Produk preorder belum dapat dimasukkan ke checkout. Estimasi tanggal rilis ditampilkan sebagai informasi katalog.",
      ],
    ],
  },
  pembayaran: {
    title: "Informasi pembayaran",
    lead: "COD dan pembayaran online Xendit (QRIS, e-wallet, Virtual Account).",
    sections: [
      [
        "Metode pembayaran",
        "Tersedia COD untuk pesanan fisik serta pembayaran online Xendit (QRIS, DANA, OVO, ShopeePay, LinkAja, AstraPay, GoPay, dan VA BCA, BNI, BRI, Mandiri, Permata, CIMB, BSI) tanpa biaya tambahan bagi pembeli.",
      ],
      [
        "Verifikasi & keamanan",
        "Setiap status pembayaran online diverifikasi langsung dari server Xendit melalui webhook dan pemeriksaan sesi terautentikasi. Redirect browser saja tidak pernah dianggap bukti lunas.",
      ],
      [
        "Harga dan voucher",
        "Harga, stok, ongkir, serta kelayakan voucher (minimum belanja, batas potongan, kuota, dan masa berlaku) selalu diperiksa ulang secara atomik di server saat checkout.",
      ],
      [
        "Batas waktu & pemulihan stok",
        "Stok buku dicadangkan saat pesanan dibuat. Jika pembayaran online kedaluwarsa atau pesanan dibatalkan sebelum dikirim, stok dan kuota voucher dipulihkan otomatis satu kali.",
      ],
      [
        "Mode Tes (jika aktif)",
        "Jika lingkungan Mode Tes Xendit diaktifkan untuk pengujian, transaksi sandbox disimpan terpisah di /pesanan-simulasi dan tidak pernah memengaruhi pesanan atau stok asli.",
      ],
    ],
  },
  pengembalian: {
    title: "Pengembalian pesanan",
    lead: "Ajukan melalui detail pesanan yang sudah berstatus Selesai.",
    sections: [
      [
        "Pengajuan",
        "Isi alasan 10–1.000 karakter pada pesanan berstatus Selesai. Pengajuan berlaku untuk seluruh pesanan; retur sebagian belum tersedia.",
      ],
      [
        "Pemeriksaan toko",
        "Admin dapat menolak pengajuan atau menerima setelah barang kembali. Penerimaan retur memulihkan stok secara atomik. Pengembalian dana ditangani toko secara terpisah.",
      ],
      [
        "Ketentuan",
        "Pastikan kesepakatan kondisi barang dan biaya pengembalian dengan toko melalui Chat CS. Semua perubahan status tercatat di riwayat pesanan.",
      ],
    ],
  },
  privasi: {
    title: "Privasi & penyimpanan data",
    lead: "Cara Fritzoria menyimpan dan melindungi data akun Anda.",
    sections: [
      [
        "Data akun",
        "Autentikasi ditangani Supabase. Profil, alamat, wishlist, pesanan, ulasan, progres baca, dan percakapan CS disimpan di database dengan Row Level Security ketat.",
      ],
      [
        "Data perangkat",
        "Browser menyimpan keranjang belanja dan sesi autentikasi. Data sensitif akun seperti profil dan alamat tidak disimpan dalam localStorage.",
      ],
      [
        "Pihak ketiga",
        "Supabase menyimpan data aplikasi, Cloudflare Turnstile melindungi formulir login/daftar dari bot, dan Xendit memproses pembayaran online tanpa menyimpan kartu/rekening Anda di server Fritzoria.",
      ],
      [
        "Menghapus data",
        "Menghapus data situs membersihkan keranjang dan sesi lokal, tetapi tidak menghapus riwayat pesanan di server. Hubungi CS untuk permintaan penghapusan data akun.",
      ],
    ],
  },
  syarat: {
    title: "Syarat penggunaan",
    lead: "Ketentuan transaksi dan penggunaan layanan Fritzoria.",
    sections: [
      [
        "Transaksi",
        "Periksa item, alamat, voucher, dan total sebelum mengonfirmasi pesanan. Pembuatan pesanan akan langsung mencadangkan stok buku di server.",
      ],
      [
        "Katalog",
        "Informasi edisi mengacu pada sumber katalog. Harga dan stok dikelola toko dan diverifikasi ulang saat checkout.",
      ],
      [
        "Konten & hak cipta",
        "Hanya unggah naskah yang berhak digunakan. Bacaan klasik domain publik tersedia gratis, sedangkan buku komersial hanya dijual sesuai izin yang berlaku.",
      ],
      [
        "Batas layanan",
        "Ketersediaan channel pembayaran online bergantung pada status aktivasi akun Xendit toko. Hubungi CS jika mengalami kendala transaksi.",
      ],
    ],
  },
};

const faqs = [
  [
    "Bagaimana memesan buku?",
    "Pilih buku di katalog, masukkan keranjang, masuk ke akun, pilih alamat & voucher (jika ada), lalu selesaikan lewat COD atau pembayaran online Xendit.",
  ],
  [
    "Apakah data saya tersinkron di perangkat lain?",
    "Ya. Profil, alamat, wishlist, pesanan, ulasan, progres baca/bookmark reader, dan percakapan CS tersimpan di akun Supabase Anda.",
  ],
  [
    "Bagaimana memakai voucher?",
    "Lihat kode voucher aktif di halaman Promo, lalu masukkan kode tersebut di kolom voucher pada halaman Checkout sebelum membuat pesanan.",
  ],
  [
    "Bagaimana melacak pengiriman pesanan?",
    "Setelah admin mengirim pesanan, nama ekspedisi dan nomor resi akan tampil otomatis pada halaman Detail Pesanan Anda.",
  ],
  [
    "Bagaimana membatalkan atau mengajukan retur?",
    "Batalkan melalui detail pesanan selama status masih Menunggu pembayaran. Untuk retur, gunakan tombol Ajukan pengembalian pada pesanan berstatus Selesai.",
  ],
  [
    "Apakah semua e-book bisa dibeli?",
    "Hanya e-book yang sudah memiliki naskah digital berizin di server yang dapat dibeli. Pride and Prejudice tetap tersedia gratis untuk semua pembaca.",
  ],
  [
    "Apakah semua buku memiliki ISBN dan informasi halaman?",
    "Tidak semua sumber menyediakan metadata lengkap. Lihat keterangan dan tautan sumber pada halaman detail buku.",
  ],
];

export function Info({ page }: { page: string }) {
  const data = content[page];
  if (!data) return null;
  return (
    <div className="wrap info-page">
      <Crumbs items={[[data.title, ""]]} />
      <nav className="info-mobile-nav" aria-label="Halaman informasi">
        {Object.entries(content).map(([s, p]) => (
          <Link className={s === page ? "active" : ""} key={s} href={`/${s}`}>
            {p.title}
          </Link>
        ))}
      </nav>
      <div className="info-layout">
        <aside>
          <p className="eyebrow">PANDUAN TOKO</p>
          <h3>Informasi Fritzoria</h3>
          {Object.entries(content).map(([s, p]) => (
            <Link className={s === page ? "active" : ""} key={s} href={`/${s}`}>
              {p.title}
            </Link>
          ))}
          <Link href="/kontak">Chat dengan CS</Link>
        </aside>
        <article>
          <PageHead title={data.title} description={data.lead} />
          {data.sections.map(([h, p], index) => (
            <section key={h}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h2>{h}</h2>
                <p>{p}</p>
              </div>
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}

export function Help() {
  return (
    <div className="wrap help-page">
      <Crumbs items={[["Bantuan", ""]]} />
      <section className="help-hero">
        <div>
          <p className="eyebrow">PUSAT BANTUAN</p>
          <h1>Ada yang ingin ditanyakan?</h1>
          <p>
            Temukan jawaban cepat atau lanjutkan langsung ke percakapan bersama
            CS Fritzoria.
          </p>
          <div className="help-links">
            <Go href="/kontak">
              Chat dengan CS <MessageSquare size={16} />
            </Go>
            <Go href="/pengiriman" outline>
              Informasi pengiriman
            </Go>
          </div>
        </div>
        <div className="help-quick-grid">
          <Link href="/pesanan">
            <strong>Pesanan</strong>
            <span>Lacak resi, status, dan kelola pembatalan</span>
          </Link>
          <Link href="/pembayaran">
            <strong>Pembayaran</strong>
            <span>COD dan Xendit (QRIS, VA, E-wallet)</span>
          </Link>
          <Link href="/pengembalian">
            <strong>Retur</strong>
            <span>Syarat dan proses pengembalian</span>
          </Link>
          <Link href="/kontak">
            <strong>Komplain</strong>
            <span>Sampaikan kendala kepada CS</span>
          </Link>
        </div>
      </section>
      <section className="help-faq">
        <div>
          <p className="eyebrow">JAWABAN CEPAT</p>
          <h2>Yang sering ditanyakan</h2>
          <p>Informasi singkat mengenai belanja dan akun Fritzoria.</p>
        </div>
        <Accordion type="single" collapsible>
          {faqs.map(([q, a], i) => (
            <AccordionItem value={String(i)} key={q}>
              <AccordionTrigger>{q}</AccordionTrigger>
              <AccordionContent>{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </div>
  );
}

export function Contact() {
  return (
    <div className="wrap support-page">
      <Crumbs
        items={[
          ["Bantuan", "/bantuan"],
          ["Chat CS", ""],
        ]}
      />
      <section className="support-page-intro">
        <div>
          <p className="eyebrow">LAYANAN PELANGGAN</p>
          <h1>Hubungi CS Fritzoria</h1>
          <p>
            Tanyakan produk, status pesanan, pembayaran, pengiriman, atau
            sampaikan komplain. Riwayat percakapan tersimpan di akun Anda dan
            dapat dibalas melalui Studio admin.
          </p>
        </div>
        <div className="support-promise">
          <MessageSquare size={23} />
          <strong>Percakapan tersimpan</strong>
          <span>Anda dapat kembali kapan saja untuk membaca balasan.</span>
        </div>
      </section>
      <CustomerSupport />
    </div>
  );
}

export function Promos() {
  const { books, state } = useStore();
  const activeVouchers = state.vouchers.filter((v) => isVoucherAvailable(v));
  return (
    <div className="wrap">
      <Crumbs items={[["Promo", ""]]} />
      <PageHead
        title="Harga pilihan hari ini"
        eyebrow="PROMO FRITZORIA"
        description="Gunakan kode voucher aktif saat checkout (COD maupun Xendit Online) atau nikmati harga promo katalog."
      />
      {activeVouchers.length > 0 && (
        <section className="panel" aria-label="Voucher aktif">
          <h2>
            <Tag size={20} /> Voucher tersedia
          </h2>
          <div className="voucher-list">
            {activeVouchers.map((v) => (
              <div className="voucher-admin" key={v.code}>
                <div>
                  <strong>{v.code}</strong>
                  <p>{v.description}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(v.code);
                      toast.success(`Voucher ${v.code} disalin.`);
                    } catch {
                      toast.info(`Masukkan kode ${v.code} saat checkout.`);
                    }
                  }}
                >
                  Salin voucher
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}
      <Grid
        books={books
          .filter((b) => !b.hidden && b.originalPrice > b.price)
          .slice(0, 12)}
      />
    </div>
  );
}

export function Sources() {
  const { books } = useStore();
  const visibleBooks = books.filter((b) => !b.hidden);
  return (
    <div className="wrap">
      <Crumbs items={[["Sumber katalog", ""]]} />
      <PageHead
        title="Sumber & identitas buku"
        eyebrow="KATALOG YANG DAPAT DITELUSURI"
        description={`Katalog saat ini: ${visibleBooks.length} buku. Metadata mengacu pada sumber; harga dan stok dikelola toko.`}
      />
      <p className="notice">
        Halaman sumber Cantik Itu Luka memuat detail edisi yang tidak seragam
        dengan sampul. ISBN dan jumlah halamannya sengaja tidak ditampilkan
        sampai edisi dipastikan. Metadata yang tidak tersedia di sumber tidak
        diisi dengan angka rekaan.
      </p>
      <div className="source-list">
        {visibleBooks.map((b) => (
          <div key={b.slug}>
            <Link href={`/buku/${b.slug}`}>
              <strong>{b.title}</strong>
              <small>{b.author}</small>
            </Link>
            <span>{b.isbn || "ISBN belum terverifikasi"}</span>
            <a href={b.source} target="_blank" rel="noreferrer">
              Sumber buku ↗
            </a>
          </div>
        ))}
      </div>
      <p className="muted">
        Bacaan klasik:{" "}
        <a
          className="text-link"
          href="https://www.gutenberg.org/ebooks/1342"
          target="_blank"
          rel="noreferrer"
        >
          Pride and Prejudice — Project Gutenberg
        </a>
        . File unduhan menyertakan teks sumber dan lisensinya.
      </p>
    </div>
  );
}
