import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { AdminRewardsView } from "@/components/admin-portal/AdminRewardsView";

export const metadata: Metadata = { title: "Rewards · Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="rewards">
      <AdminRewardsView />
    </AdminPortalShell>
  );
}
