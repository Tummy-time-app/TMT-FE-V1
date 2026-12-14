import type { Metadata } from "next";
import { VendorStoreShell } from "@/components/vendor-portal/VendorStoreShell";
import { StoreEarnings } from "@/components/vendor-portal/StoreEarnings";

export const metadata: Metadata = { title: "Earnings" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <VendorStoreShell storeId={id} active="earnings">
      <StoreEarnings storeId={id} />
    </VendorStoreShell>
  );
}
