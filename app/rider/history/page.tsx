import type { Metadata } from "next";
import { RiderPortalShell } from "@/components/rider-portal/RiderPortalShell";
import { RiderHistory } from "@/components/rider-portal/RiderEarnings";

export const metadata: Metadata = { title: "Delivery history" };

export default function Page() {
  return (
    <RiderPortalShell active="history">
      <RiderHistory />
    </RiderPortalShell>
  );
}
