import type { Metadata, Viewport } from "next";
import { Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { StoreProvider } from "@/components/store/provider";
import { SupportWidget } from "@/components/store/support";
import { LookInsideHost } from "@/components/store/look-inside";
import { SITE_URL } from "@/lib/seo/structured-data";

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

const SITE_DESCRIPTION =
  "Toko buku fisik dan bacaan digital pilihan di Indonesia dengan pengiriman ke seluruh Indonesia.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Fritzoria | Toko Buku Fisik & Digital",
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Fritzoria",
    url: SITE_URL,
    title: "Fritzoria | Toko Buku Fisik & Digital",
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Fritzoria | Toko Buku Fisik & Digital",
    description: SITE_DESCRIPTION,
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
        {process.env.VERCEL === "1" ? <Analytics /> : null}
      </body>
    </html>
  );
}
