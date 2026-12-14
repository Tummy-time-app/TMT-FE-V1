import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { SynonymsView } from "@/components/admin-portal/Platform";

export const metadata: Metadata = { title: "Search synonyms · Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="synonyms">
      <SynonymsView />
    </AdminPortalShell>
  );
}
