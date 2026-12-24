import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/components/store/provider";
import { SupportWidget } from "@/components/store/support";

export const metadata: Metadata = {
  metadataBase: new URL("https://fritzoria-web.vercel.app"),
  title: "Fritzoria | Toko Buku Fisik & Digital",
  description:
    "Toko buku fisik dan e-book pilihan di Indonesia. Pembayaran COD dan Xendit (QRIS, VA, e-wallet).",
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Fritzoria",
    title: "Fritzoria | Toko Buku Fisik & Digital",
    description:
      "Toko buku fisik dan bacaan digital dengan pengiriman ke seluruh Indonesia.",
  },
  other:
    process.env.NODE_ENV === "development"
      ? { "codex-preview": "development" }
      : undefined,
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="antialiased">
        <StoreProvider>
          {children}
          <SupportWidget />
        </StoreProvider>
      </body>
    </html>
  );
}
