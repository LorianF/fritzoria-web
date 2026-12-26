import type { Metadata } from "next";
import Storefront from "@/components/store/storefront";
import { buildStoreJsonLd, safeJsonLd } from "@/lib/seo/structured-data";
import { loadPublicStoreSettings } from "@/lib/supabase/public-settings";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default async function Page() {
  const settings = await loadPublicStoreSettings();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(buildStoreJsonLd(settings)),
        }}
      />
      <Storefront path={[]} />
    </>
  );
}
