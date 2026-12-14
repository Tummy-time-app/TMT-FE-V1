import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { PrivacyView } from "@/components/account/PrivacyView";

export const metadata: Metadata = { title: "Privacy & data" };

export default function Page() {
  return (
    <CustomerShell>
      <PrivacyView />
    </CustomerShell>
  );
}
