# Fritzoria

Toko buku fisik dan digital bertema navy & putih, dibangun dengan Next.js 16, React 19, TypeScript, Tailwind CSS / Shadcn, Supabase, dan Xendit.

## Menjalankan dan memeriksa

- `npm run dev` — jalankan server development di `http://127.0.0.1:5173`.
- `npm run check:frontend` — pemeriksaan tipe TypeScript frontend.
- `npm run lint` — pemeriksaan ESLint.
- `npm run build` — build produksi Next.js (`.next`).
- `npm test` — build + seluruh automated tests (logika toko, DB PGlite, API Xendit Sandbox & Live, UI Playwright).

## Fitur Utama (Terhubung Penuh ke Supabase)

- **Katalog & Pencarian:** Beranda dinamis (`store_settings`), katalog dengan filter/sorting/pagination, detail `/buku/:slug` dengan metadata SEO & HTTP 404 asli, halaman penulis, wishlist, dan sumber katalog `/sumber`.
- **Akun & Keamanan:** Supabase Auth (daftar, masuk, keluar, pemulihan sandi, proteksi Cloudflare Turnstile), profil, alamat atomik (`replace_my_addresses`), serta RLS ketat pada seluruh tabel.
- **Checkout, Voucher & Operasional Pesanan:**
  - Checkout **COD** dan **Pembayaran Online Xendit Live** (QRIS, 6 e-wallet, 7 VA, biaya admin Rp0 bagi pembeli, di belakang flag `XENDIT_LIVE_ENABLED`) serta jalur **Xendit Mode Tes** terpisah (`/pesanan-simulasi`).
  - **Voucher server-side** (`public.vouchers`) dengan validasi minimum belanja, maksimum potongan, kuota, dan masa berlaku secara atomik di PostgreSQL.
  - **Operasional pesanan & resi:** Admin dapat memproses pesanan, mengisi ekspedisi & nomor resi, menyetujui/menolak retur dengan pemulihan stok & kuota voucher atomik, dan pelanggan dapat mencetak invoice asli di `/invoice/:id`.
- **Ulasan Terverifikasi & Newsletter:** Hanya pembeli dengan transaksi terkonfirmasi yang dapat menulis ulasan (dijaga RLS), dapat dimoderasi admin, serta pendaftaran newsletter tersimpan aman di `newsletter_subscribers`.
- **Rak Digital & Reader:** Bacaan klasik gratis *Pride and Prejudice* (61 bab, Project Gutenberg) dengan progres & bookmark tersinkron lintas perangkat (`reader_states`), plus dukungan unggah naskah e-book privat `.txt` (bucket privat `ebook-manuscripts`, diakses via `/api/reader/[slug]` khusus pemilik/admin).
- **Layanan Pelanggan (CS):** Chat real-time tersimpan di Supabase (`support_threads` & `support_messages`) dengan rate limit server.

## Panduan Konfigurasi

- Database & Auth: [SUPABASE-SETUP.md](./SUPABASE-SETUP.md)
- Deploy Vercel: [VERCEL-SETUP.md](./VERCEL-SETUP.md)
- Xendit Mode Tes (Sandbox): [XENDIT-TEST-SETUP.md](./XENDIT-TEST-SETUP.md)
- Xendit Mode Live (Produksi): [XENDIT-LIVE-SETUP.md](./XENDIT-LIVE-SETUP.md)
