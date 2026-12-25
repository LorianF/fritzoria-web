import { ImageResponse } from "next/og";

export const alt = "Fritzoria | Toko Buku Fisik & Bacaan Digital";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          backgroundColor: "#0F2340",
          color: "#FFFFFF",
          padding: "44px",
          fontFamily: "Georgia, serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            width: "14px",
            height: "100%",
            backgroundColor: "#1E4E8C",
          }}
        />
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            border: "1px solid rgba(255, 255, 255, 0.22)",
            padding: "52px 56px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "56px",
                height: "64px",
                backgroundColor: "#FFFFFF",
                color: "#0F2340",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "44px",
                fontStyle: "italic",
                fontWeight: 600,
                borderRadius: "3px",
              }}
            >
              f.
            </div>
            <div
              style={{
                fontSize: "38px",
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: "#FFFFFF",
              }}
            >
              Fritzoria
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "880px" }}>
            <div
              style={{
                fontSize: "62px",
                fontWeight: 500,
                lineHeight: 1.12,
                letterSpacing: "-0.025em",
                color: "#FFFFFF",
              }}
            >
              Toko Buku Fisik &amp; Bacaan Digital
            </div>
            <div
              style={{
                fontSize: "26px",
                lineHeight: 1.5,
                color: "#E8EEF5",
                fontFamily: "sans-serif",
              }}
            >
              Buku pilihan dari penerbit Indonesia dan terjemahan, lengkap dengan
              cuplikan halaman dan bacaan klasik gratis di browser.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "1px solid rgba(255, 255, 255, 0.18)",
              paddingTop: "22px",
              fontSize: "21px",
              color: "#B6C7DC",
              fontFamily: "sans-serif",
            }}
          >
            <span>fritzoria-web.vercel.app</span>
            <span>Pengiriman ke seluruh Indonesia</span>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
