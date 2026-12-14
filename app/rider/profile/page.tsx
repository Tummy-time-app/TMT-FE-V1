import type { Metadata } from "next";
import { RiderPortalShell } from "@/components/rider-portal/RiderPortalShell";
import { RiderProfileView } from "@/components/rider-portal/RiderProfileView";

export const metadata: Metadata = { title: "Rider profile" };

export default function Page() {
  return (
    <RiderPortalShell active="profile">
      <RiderProfileView />
    </RiderPortalShell>
  );
}
