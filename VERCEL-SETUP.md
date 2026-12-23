# Deploy Fritzoria ke Vercel

Proyek menggunakan Next.js standar: `npm run build` menghasilkan `.next`, dengan region fungsi di `sin1` (Singapore) agar dekat dengan database Supabase `ap-southeast-1`.
Konfigurasi Cloudflare/Vinext lama masih disimpan, tetapi tidak digunakan oleh build Vercel.

1. Import repository GitHub `LorianF/fritzoria-web` ke Vercel.
2. Pilih framework Next.js dan root directory `./`.
3. Gunakan build command `npm run build`, output `.next` (atau default Next.js), dan Node.js 22.x/24.x.
4. Tambahkan environment variables berikut di Vercel Project Settings → Environment Variables:
   - **Production & Preview:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
   - **Mode Tes (Sandbox):** `XENDIT_SECRET_KEY` (`xnd_development_...`), `XENDIT_WEBHOOK_TOKEN`, `XENDIT_SANDBOX_ENABLED=true` (jika ingin sandbox terbuka di domain produksi).
   - **Mode Live (Produksi):** `XENDIT_LIVE_ENABLED=false` (ubah ke `true` setelah KYC Xendit aktif), `XENDIT_LIVE_SECRET_KEY` (`xnd_production_...`), `XENDIT_LIVE_WEBHOOK_TOKEN`. Lihat [XENDIT-LIVE-SETUP.md](./XENDIT-LIVE-SETUP.md).
5. Deploy commit terbaru. Jika sebelumnya ada override build `vinext build` atau output `dist` di dashboard, hapus override tersebut.
6. Di Supabase Authentication → URL Configuration, atur Site URL ke `https://fritzoria-web.vercel.app` dan tambahkan URL redirect `https://fritzoria-web.vercel.app/**` (pertahankan `http://127.0.0.1:5173/**` untuk development).

Jangan upload `.env.local` atau `recovery-codes.txt`. Perubahan environment memerlukan deployment baru.
Development lokal tetap di port 5173 melalui `npm run dev`; produksi lokal dapat diuji dengan `npm start`.
