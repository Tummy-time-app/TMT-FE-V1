import type { Metadata } from "next";
import { VendorStoreShell } from "@/components/vendor-portal/VendorStoreShell";
import { StoreOverview } from "@/components/vendor-portal/StoreOverview";

export const metadata: Metadata = { title: "Store overview" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <VendorStoreShell storeId={id} active="overview">
      <StoreOverview storeId={id} />
    </VendorStoreShell>
  );
}
