import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { BlogView } from "@/components/marketing/Marketing";

export const metadata: Metadata = { title: "Journal" };

export default function Page() {
  return (
    <CustomerShell>
      <BlogView />
    </CustomerShell>
  );
}
