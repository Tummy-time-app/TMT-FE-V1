import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { SecurityView } from "@/components/account/SecurityView";

export const metadata: Metadata = { title: "Sign-in & security" };

export default function Page() {
  return (
    <CustomerShell>
      <SecurityView />
    </CustomerShell>
  );
}
