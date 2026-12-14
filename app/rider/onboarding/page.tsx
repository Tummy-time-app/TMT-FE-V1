import type { Metadata } from "next";
import { RiderOnboardingFlow } from "@/components/rider-portal/RiderOnboardingFlow";

export const metadata: Metadata = { title: "Rider application" };

export default function RiderOnboardingPage() {
  return <RiderOnboardingFlow />;
}
