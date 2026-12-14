import type { Metadata } from "next";
import { RiderPortalShell } from "@/components/rider-portal/RiderPortalShell";
import { RiderDashboard } from "@/components/rider-portal/RiderDashboard";

export const metadata: Metadata = { title: "Rider" };

export default function Page() {
  return (
    <RiderPortalShell active="dashboard">
      <RiderDashboard />
    </RiderPortalShell>
  );
}
