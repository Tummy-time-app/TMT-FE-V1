import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { CareersView } from "@/components/marketing/Marketing";

export const metadata: Metadata = { title: "Careers" };

export default function Page() {
  return (
    <CustomerShell>
      <CareersView />
    </CustomerShell>
  );
}
