import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { MarketsIndex } from "@/components/discovery/MarketsIndex";

export const metadata: Metadata = { title: "Local markets" };

export default function MarketsPage() {
  return (
    <CustomerShell>
      <MarketsIndex />
    </CustomerShell>
  );
}
