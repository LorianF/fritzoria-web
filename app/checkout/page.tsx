import type { Metadata } from "next";
import { Checkout } from "@/components/store/checkout";
import { Shell } from "@/components/store/shared";
import { testEnvironmentEnabled } from "@/lib/payments/xendit-test";
import { liveEnvironmentEnabled } from "@/lib/payments/xendit-live";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Checkout | Fritzoria",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Shell>
      <Checkout
        testEnabled={testEnvironmentEnabled()}
        liveEnabled={liveEnvironmentEnabled()}
      />
    </Shell>
  );
}
