import type { Metadata } from "next";
import { RiderPortalShell } from "@/components/rider-portal/RiderPortalShell";
import { RiderEarnings } from "@/components/rider-portal/RiderEarnings";

export const metadata: Metadata = { title: "Earnings" };

export default function Page() {
  return (
    <RiderPortalShell active="earnings">
      <RiderEarnings />
    </RiderPortalShell>
  );
}
