import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { AboutView } from "@/components/marketing/Marketing";

export const metadata: Metadata = { title: "About" };

export default function Page() {
  return (
    <CustomerShell>
      <AboutView />
    </CustomerShell>
  );
}
