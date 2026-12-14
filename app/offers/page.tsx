import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { OffersView } from "@/components/offers/OffersView";

export const metadata: Metadata = { title: "Offers" };

export default function OffersPage() {
  return (
    <CustomerShell>
      <OffersView />
    </CustomerShell>
  );
}
