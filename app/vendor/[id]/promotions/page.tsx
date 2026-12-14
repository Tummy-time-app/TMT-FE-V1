import type { Metadata } from "next";
import { VendorStoreShell } from "@/components/vendor-portal/VendorStoreShell";
import { StorePromotions } from "@/components/vendor-portal/StorePromotions";

export const metadata: Metadata = { title: "Promotions" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <VendorStoreShell storeId={id} active="promotions">
      <StorePromotions storeId={id} />
    </VendorStoreShell>
  );
}
