import type { Metadata } from "next";
import { Suspense } from "react";
import { VendorStoreShell } from "@/components/vendor-portal/VendorStoreShell";
import { StoreOrders } from "@/components/vendor-portal/StoreOrders";

export const metadata: Metadata = { title: "Orders" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <VendorStoreShell storeId={id} active="orders">
      <Suspense fallback={null}>
        <StoreOrders storeId={id} />
      </Suspense>
    </VendorStoreShell>
  );
}
