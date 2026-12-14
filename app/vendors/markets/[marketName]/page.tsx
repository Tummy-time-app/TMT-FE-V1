import { Suspense } from "react";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { StorefrontDirectory } from "@/components/discovery/StorefrontDirectory";

export default async function MarketDetailPage({ params }: { params: Promise<{ marketName: string }> }) {
  const { marketName } = await params;
  const name = decodeURIComponent(marketName);
  return (
    <CustomerShell>
      <Suspense fallback={null}>
        <StorefrontDirectory
          businessType="market"
          businessCategory={name}
          eyebrow="Market"
          title={name}
          accent="stall by stall."
          blurb="Pick a stall, fill your bag, and a rider brings it over."
          noun="stall"
          emptyIcon="store"
        />
      </Suspense>
    </CustomerShell>
  );
}
