import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { BusinessView } from "@/components/marketing/Marketing";

export const metadata: Metadata = { title: "For business" };

export default function Page() {
  return (
    <CustomerShell>
      <BusinessView />
    </CustomerShell>
  );
}
