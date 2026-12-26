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
import { isVoucherAvailable, money } from "@/lib/store/logic";
import {
  buildGeneralWhatsAppUrl,
  formatWhatsAppDisplay,
} from "@/lib/store/contact";
import { CustomerSupport } from "./support";
import { SocialLinks, WhatsAppIcon } from "./social-links";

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
        "Stok buku dicadangkan saat pesanan dibuat. Pesanan COD dapat dibatalkan sendiri selama status masih Menunggu pembayaran, sedangkan sesi pembayaran online Xendit yang tidak dibayar akan kedaluwarsa otomatis setelah 30 menit dan memulihkan stok serta kuota voucher satu kali.",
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
    "Bagaimana cara memesan buku?",
    "Pilih buku di katalog, masukkan ke keranjang, masuk ke akun, pilih alamat serta voucher bila ada, lalu selesaikan lewat COD atau pembayaran online Xendit.",
  ],
  [
    "Berapa ongkir dan kapan gratis ongkir berlaku?",
    "Pengiriman reguler Rp18.000 dan ekspres Rp30.000. Ongkir otomatis gratis jika total belanja setelah diskon voucher mencapai minimal Rp250.000.",
  ],
  [
    "Bagaimana cara memakai voucher?",
    "Salin kode voucher aktif di halaman Promo atau klik chip voucher di halaman Checkout sebelum mengonfirmasi pesanan.",
  ],
  [
    "Bagaimana cara melacak pengiriman pesanan?",
    "Buka menu Pesanan saya. Setelah paket dikirim, nama ekspedisi dan nomor resi tampil langsung di halaman detail pesanan dan bisa disalin.",
  ],
  [
    "Bagaimana syarat pembatalan dan retur?",
    "Pesanan COD dapat dibatalkan sendiri selama status masih Menunggu pembayaran (stok kembali otomatis). Pesanan pembayaran online Xendit kedaluwarsa otomatis setelah 30 menit jika tidak dibayar dan memulihkan stok serta voucher. Retur diajukan dari detail pesanan berstatus Selesai dengan alasan 10 sampai 1.000 karakter.",
  ],
  [
    "E-book apa saja yang bisa langsung dibaca?",
    "Pride and Prejudice (61 bab) tersedia gratis untuk semua pembaca. E-book berbayar hanya dibuka untuk judul yang sudah memiliki naskah berizin di server.",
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
  const { state } = useStore();
  const waUrl = buildGeneralWhatsAppUrl(state.settings.whatsapp);
  const waDisplay = formatWhatsAppDisplay(state.settings.whatsapp);
  return (
    <div className="wrap help-page">
      <Crumbs items={[["Bantuan", ""]]} />
      <section className="help-hero">
        <div>
          <h1>Pusat bantuan</h1>
          <p>
            Cari jawaban soal pesanan, ongkir, voucher, atau langsung hubungi
            tim CS Fritzoria melalui WhatsApp maupun chat akun.
          </p>
          <div className="help-links">
            <Button asChild>
              <a href={waUrl} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={16} /> Chat WhatsApp ({waDisplay})
              </a>
            </Button>
            <Go href="/kontak" outline>
              <MessageSquare size={16} aria-hidden="true" /> Chat dengan CS
            </Go>
            <Go href="/lacak" outline>
              Lacak pesanan
            </Go>
          </div>
        </div>
        <div className="help-quick-grid">
          <Link href="/lacak">
            <strong>Lacak pesanan</strong>
            <span>Cek status dan nomor resi secara langsung</span>
          </Link>
          <Link href="/pembayaran">
            <strong>Pembayaran</strong>
            <span>COD dan Xendit (QRIS, VA, e-wallet)</span>
          </Link>
          <Link href="/pengembalian">
            <strong>Retur</strong>
            <span>Syarat dan alur pengembalian</span>
          </Link>
          <Link href="/kontak">
            <strong>Komplain & CS</strong>
            <span>Hubungi CS melalui WhatsApp atau chat akun</span>
          </Link>
        </div>
      </section>
      <section className="contact-direct-panel" aria-label="Saluran resmi Fritzoria">
        <div className="contact-direct-head">
          <div>
            <h2>Hubungi atau ikuti Fritzoria</h2>
            <p>
              Layanan WhatsApp CS aktif di {waDisplay}
              {state.settings.hours ? ` · ${state.settings.hours}` : ""}.
            </p>
          </div>
        </div>
        <SocialLinks variant="surface" />
      </section>
      <section className="help-faq">
        <div>
          <h2>Pertanyaan yang sering diajukan</h2>
          <p>Jawaban singkat tentang pemesanan, pengiriman, dan e-book.</p>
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
  const { state } = useStore();
  const waUrl = buildGeneralWhatsAppUrl(state.settings.whatsapp);
  const waDisplay = formatWhatsAppDisplay(state.settings.whatsapp);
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
          <h1>Hubungi CS Fritzoria</h1>
          <p>
            Tanyakan stok buku, status pesanan, pembayaran, pengiriman, atau
            sampaikan komplain langsung lewat WhatsApp atau chat akun.
          </p>
        </div>
        <div className="support-promise">
          <MessageSquare size={21} aria-hidden="true" />
          <strong>Percakapan tersimpan</strong>
          <span>Buka kembali halaman ini kapan saja untuk membaca balasan.</span>
        </div>
      </section>
      <section
        className="contact-direct-panel"
        aria-label="Kontak langsung dan media sosial Fritzoria"
      >
        <div className="contact-direct-head">
          <div>
            <h2>WhatsApp CS langsung</h2>
            <p>
              Nomor resmi {waDisplay}
              {state.settings.hours ? ` · ${state.settings.hours}` : ""}.
              Tersedia tanpa perlu masuk akun.
            </p>
          </div>
          <Button asChild>
            <a href={waUrl} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon size={16} /> Chat WhatsApp ({waDisplay})
            </a>
          </Button>
        </div>
        <div className="contact-direct-channels">
          <p className="contact-direct-label">Media sosial & saluran resmi</p>
          <SocialLinks variant="surface" />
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
        description="Gunakan kode voucher aktif saat checkout atau pilih buku dengan harga promo."
      />
      {activeVouchers.length > 0 && (
        <section className="promo-vouchers" aria-label="Voucher aktif">
          <h2>
            <Tag size={18} aria-hidden="true" /> Voucher aktif
          </h2>
          <div className="voucher-list promo-voucher-grid">
            {activeVouchers.map((v) => (
              <div className="voucher-admin promo-voucher-tile" key={v.code}>
                <div>
                  <div className="promo-voucher-head">
                    <strong>{v.code}</strong>
                    <span className="small-tag">Diskon {v.percent}%</span>
                  </div>
                  <p>{v.description}</p>
                  <small className="muted">
                    Min. belanja {money(v.min)} · Maks. potongan {money(v.max)}
                  </small>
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
        description={`Katalog saat ini memuat ${visibleBooks.length} judul. Metadata mengacu pada sumber penerbit; harga dan stok dikelola toko.`}
      />
      <div className="source-list">
        {visibleBooks.map((b) => (
          <div key={b.slug}>
            <Link href={`/buku/${b.slug}`}>
              <strong>{b.title}</strong>
              <small>{b.author}</small>
            </Link>
            <span>{b.isbn || "-"}</span>
            <a href={b.source} target="_blank" rel="noreferrer">
              Sumber buku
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
          Pride and Prejudice (Project Gutenberg)
        </a>
        . File unduhan menyertakan teks sumber dan lisensinya.
      </p>
    </div>
  );
}
