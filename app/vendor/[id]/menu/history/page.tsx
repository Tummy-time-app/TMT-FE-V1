import type { Metadata } from "next";
import { VendorStoreShell } from "@/components/vendor-portal/VendorStoreShell";
import { StoreMenuHistory } from "@/components/vendor-portal/StoreMenuHistory";

export const metadata: Metadata = { title: "Menu history" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <VendorStoreShell storeId={id} active="menu-history">
      <StoreMenuHistory storeId={id} />
    </VendorStoreShell>
  );
}
