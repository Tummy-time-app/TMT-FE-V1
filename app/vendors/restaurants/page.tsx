import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { StorefrontDirectory } from "@/components/discovery/StorefrontDirectory";

export const metadata: Metadata = { title: "Kitchens near you" };

export default function RestaurantsPage() {
  return (
    <CustomerShell>
      <Suspense fallback={null}>
        <StorefrontDirectory
          businessType="restaurant"
          title="Every pot"
          accent="worth stirring."
          blurb="Buka favourites, grill spots, bakeries and continental kitchens. Open places first, sorted the way you like."
        />
      </Suspense>
    </CustomerShell>
  );
}
