import type { Metadata } from "next";
import { Suspense } from "react";
import { VendorOnboardingFlow } from "@/components/vendor-portal/onboarding/VendorOnboardingFlow";

export const metadata: Metadata = { title: "Set up your store" };

export default function VendorOnboardingPage() {
  return (
    <Suspense fallback={null}>
      <VendorOnboardingFlow />
    </Suspense>
  );
}
