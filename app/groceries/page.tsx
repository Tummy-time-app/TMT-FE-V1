import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { StorefrontDirectory } from "@/components/discovery/StorefrontDirectory";

export const metadata: Metadata = { title: "Groceries" };

export default function GroceriesPage() {
  return (
    <CustomerShell>
      <Suspense fallback={null}>
        <StorefrontDirectory
          businessType="grocery"
          eyebrow="Groceries"
          title="Fill the fridge"
          accent="without the traffic."
          blurb="Supermarket staples from stores near you — rice, oil, noodles, nappies, the lot."
          noun="grocery store"
          emptyIcon="basket"
        />
      </Suspense>
    </CustomerShell>
  );
}
