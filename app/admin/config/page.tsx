import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { ConfigView } from "@/components/admin-portal/Platform";

export const metadata: Metadata = { title: "Configuration - Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="config">
      <ConfigView />
    </AdminPortalShell>
  );
}
