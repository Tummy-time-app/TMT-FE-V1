import type { Metadata } from "next";
import { VendorStoreShell } from "@/components/vendor-portal/VendorStoreShell";
import { StoreMenuEdit } from "@/components/vendor-portal/StoreMenuEdit";

export const metadata: Metadata = { title: "Categories" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <VendorStoreShell storeId={id} active="menu-edit">
      <StoreMenuEdit storeId={id} />
    </VendorStoreShell>
  );
}
