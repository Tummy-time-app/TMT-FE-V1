import type { Metadata } from "next";
import { RiderPortalShell } from "@/components/rider-portal/RiderPortalShell";
import { RiderDeliveriesList } from "@/components/rider-portal/RiderJobs";

export const metadata: Metadata = { title: "Delivery jobs" };

export default function Page() {
  return (
    <RiderPortalShell active="deliveries">
      <RiderDeliveriesList />
    </RiderPortalShell>
  );
}
