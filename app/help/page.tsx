import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { HelpCentreView } from "@/components/marketing/Marketing";

export const metadata: Metadata = { title: "Help centre" };

export default function Page() {
  return (
    <CustomerShell>
      <HelpCentreView />
    </CustomerShell>
  );
}
