import type { Metadata, Viewport } from "next";
import { Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/store/provider";
import { SupportWidget } from "@/components/store/support";
import { LookInsideHost } from "@/components/store/look-inside";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#0F2340",
};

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
    <html
      lang="id"
      className={`${newsreader.variable} ${plusJakarta.variable}`}
    >
      <body className="antialiased">
        <StoreProvider>
          {children}
          <LookInsideHost />
          <SupportWidget />
        </StoreProvider>
      </body>
    </html>
  );
}
