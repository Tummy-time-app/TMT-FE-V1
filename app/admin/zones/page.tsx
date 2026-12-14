import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { ZonesView } from "@/components/admin-portal/Platform";

export const metadata: Metadata = { title: "Delivery zones · Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="zones">
      <ZonesView />
    </AdminPortalShell>
  );
}
