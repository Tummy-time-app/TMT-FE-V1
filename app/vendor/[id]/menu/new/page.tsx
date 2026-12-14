import type { Metadata } from "next";
import { VendorStoreShell } from "@/components/vendor-portal/VendorStoreShell";
import { StoreMenuNew } from "@/components/vendor-portal/StoreMenuNew";

export const metadata: Metadata = { title: "Add menu item" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <VendorStoreShell storeId={id} active="menu-new">
      <StoreMenuNew storeId={id} />
    </VendorStoreShell>
  );
}
