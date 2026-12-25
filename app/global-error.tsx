"use client";
import Link from "next/link";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          backgroundColor: "#FFFFFF",
          color: "#0D1B2A",
          fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
          padding: "32px 24px",
        }}
      >
        <main style={{ maxWidth: "760px", margin: "8vh auto 0" }}>
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "10px",
              color: "#0D1B2A",
              textDecoration: "none",
              fontFamily: "Georgia, Cambria, serif",
              fontSize: "26px",
              fontWeight: 600,
              marginBottom: "40px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                display: "inline-flex",
                width: "34px",
                height: "38px",
                backgroundColor: "#132B4C",
                color: "#FFFFFF",
                alignItems: "center",
                justifyContent: "center",
                fontStyle: "italic",
                fontSize: "28px",
                borderRadius: "2px",
              }}
            >
              f.
            </span>
            <span>Fritzoria</span>
          </Link>

          <h1
            style={{
              fontFamily: "Georgia, Cambria, serif",
              fontSize: "36px",
              lineHeight: 1.2,
              fontWeight: 500,
              margin: "0 0 16px",
              color: "#0D1B2A",
            }}
          >
            Halaman belum dapat dimuat
          </h1>
          <p
            style={{
              fontSize: "16px",
              lineHeight: 1.7,
              color: "#465569",
              margin: "0 0 28px",
              maxWidth: "56ch",
            }}
          >
            Muat ulang halaman ini untuk melanjutkan. Jika kendala terus muncul,
            buka beranda atau hubungi layanan pelanggan Fritzoria.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
            <button
              type="button"
              onClick={reset}
              style={{
                minHeight: "44px",
                padding: "10px 18px",
                borderRadius: "4px",
                border: "none",
                backgroundColor: "#132B4C",
                color: "#FFFFFF",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Coba muat ulang
            </button>
            <Link
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: "44px",
                padding: "10px 18px",
                borderRadius: "4px",
                border: "1px solid #66788F",
                backgroundColor: "#FFFFFF",
                color: "#0D1B2A",
                fontSize: "14px",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Kembali ke beranda
            </Link>
            <Link
              href="/kontak"
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: "44px",
                padding: "10px 12px",
                color: "#1E4E8C",
                fontSize: "14px",
                fontWeight: 600,
                textDecoration: "underline",
              }}
            >
              Hubungi CS
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
