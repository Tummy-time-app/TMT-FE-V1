import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { ContactView } from "@/components/marketing/Marketing";

export const metadata: Metadata = { title: "Contact" };

export default function Page() {
  return (
    <CustomerShell>
      <ContactView />
    </CustomerShell>
  );
}
