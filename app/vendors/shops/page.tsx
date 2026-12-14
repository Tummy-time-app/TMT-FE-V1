import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { StorefrontDirectory } from "@/components/discovery/StorefrontDirectory";

export const metadata: Metadata = { title: "Shops near you" };

export default function ShopsPage() {
  return (
    <CustomerShell>
      <Suspense fallback={null}>
        <StorefrontDirectory
          businessType="retail,other"
          eyebrow="Shops"
          title="The corner shop,"
          accent="at your door."
          blurb="Household bits, toiletries, cold drinks and the thing you forgot — from local businesses you already trust."
          noun="shop"
          emptyIcon="store"
        />
      </Suspense>
    </CustomerShell>
  );
}
