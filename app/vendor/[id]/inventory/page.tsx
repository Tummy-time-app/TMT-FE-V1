import type { Metadata } from "next";
import { VendorStoreShell } from "@/components/vendor-portal/VendorStoreShell";
import { StoreInventory } from "@/components/vendor-portal/StoreInventory";

export const metadata: Metadata = { title: "Inventory" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <VendorStoreShell storeId={id} active="inventory">
      <StoreInventory storeId={id} />
    </VendorStoreShell>
  );
}
