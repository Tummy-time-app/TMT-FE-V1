import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { AdminRidersView } from "@/components/admin-portal/AdminRidersView";

export const metadata: Metadata = { title: "Riders · Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="riders">
      <AdminRidersView />
    </AdminPortalShell>
  );
}
