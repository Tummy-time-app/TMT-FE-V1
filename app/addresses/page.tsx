import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { AddressesView } from "@/components/account/AddressesView";

export const metadata: Metadata = { title: "Addresses" };

export default function AddressesPage() {
  return (
    <CustomerShell>
      <AddressesView />
    </CustomerShell>
  );
}
