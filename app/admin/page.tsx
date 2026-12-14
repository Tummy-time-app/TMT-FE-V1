import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { AdminDashboard } from "@/components/admin-portal/AdminDashboard";

export const metadata: Metadata = { title: "Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="dashboard">
      <AdminDashboard />
    </AdminPortalShell>
  );
}
