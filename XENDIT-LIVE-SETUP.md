# Xendit Live — Aktivasi Pembayaran Produksi Fritzoria

Panduan ini mengaktifkan pembayaran online **uang asli** di `/checkout` menggunakan API Xendit Payment Sessions tanpa merusak jalur **COD** maupun **Xendit Mode Tes (Sandbox)**.

## Cakupan

- **14 channel aktif:** **QRIS** (direkomendasikan, fee terendah), 6 e-wallet (DANA, OVO, ShopeePay, LinkAja, AstraPay, GoPay), dan 7 Virtual Account (BCA, BNI, BRI, Mandiri, Permata, CIMB, BSI).
- **Biaya admin pembeli:** `Rp0` (ditanggung toko).
- **Stok & pesanan asli:** Reservasi langsung memotong `books.stock` dan mencatat pesanan ke tabel `orders` (`/pesanan`).
- **Auto-restore stok & kuota voucher:** Jika pembayaran kedaluwarsa (`EXPIRED`), dibatalkan (`CANCELED`), atau ditolak definitif sebelum sesi terbentuk, stok buku dan kuota voucher dipulihkan otomatis tepat satu kali.
- **Keamanan:** Redirect browser tidak pernah dianggap bukti lunas. Webhook (`/api/payments/live-webhook`) memverifikasi `x-callback-token` dengan `timingSafeEqual` lalu mengambil ulang status sesi langsung dari API Xendit sebelum melunasi pesanan.

## Langkah Aktivasi (yang perlu dilakukan pemilik toko)

1. **Selesaikan KYC & aktifkan Live Mode di Dashboard Xendit**
   - Pastikan akun Xendit berstatus **Live** dan aktifkan channel pembayaran yang diinginkan (minimal **QRIS** + e-wallet / VA yang dipakai).
2. **Buat API Key Live di Dashboard Xendit (Mode Live)**
   - Buka **Settings → Developers → API Keys → Generate Secret Key**.
   - Beri izin **Money-In / Payments (Write)** dan **Payment Sessions (Write)**.
   - Salin key yang diawali `xnd_production_...`.
3. **Salin Webhook Verification Token & Daftarkan URL Webhook (Mode Live)**
   - Buka **Settings → Developers → Webhooks** pada **Mode Live**.
   - Salin **Webhook Verification Token**.
   - Daftarkan URL webhook **Payment Session** (`payment_session.completed`, `payment_session.expired`, `payment_session.canceled`) ke:
     ```
     https://fritzoria-web.vercel.app/api/payments/live-webhook
     ```
4. **Pasang Environment Variables di Vercel (`fritzoria-web`, target Production)**
   - `XENDIT_LIVE_SECRET_KEY` = `xnd_production_...` (Secret)
   - `XENDIT_LIVE_WEBHOOK_TOKEN` = token verifikasi webhook Live (Secret)
   - `XENDIT_LIVE_ENABLED` = `true`
   - *(Opsional)* Set `XENDIT_SANDBOX_ENABLED=false` jika tidak ingin menampilkan tombol Mode Tes di produksi setelah Live aktif.
5. **Redeploy di Vercel**
   - Perubahan environment variables baru aktif setelah deployment baru selesai.
6. **Uji Transaksi Kecil (Smoke Test Live)**
   - Login akun pelanggan, checkout 1 buku dengan **QRIS** (atau channel aktif), selesaikan pembayaran kecil, lalu pastikan status otomatis berubah dari **Menunggu pembayaran** → **Diproses** di `/pesanan` dan stok berkurang.

## Referensi

- `app/api/payments/live-orders/route.ts` — pembuatan pesanan & pemeriksaan status terautentikasi.
- `app/api/payments/live-webhook/route.ts` — penerima webhook Xendit Live.
- `supabase/migrations/202612240002_xendit_live_payments.sql` — fungsi atomik `reserve_xendit_order`, `reconcile_xendit_order`, dan `fail_xendit_order_setup`.
