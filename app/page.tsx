import type { Metadata } from "next";
import Storefront from "@/components/store/storefront";
import { buildStoreJsonLd, safeJsonLd } from "@/lib/seo/structured-data";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(buildStoreJsonLd()) }}
      />
      <Storefront path={[]} />
    </>
  );
}
