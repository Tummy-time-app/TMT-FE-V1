import type { Metadata } from "next";
import { VendorStoreShell } from "@/components/vendor-portal/VendorStoreShell";
import { StoreSettings } from "@/components/vendor-portal/StoreSettings";

export const metadata: Metadata = { title: "Store settings" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <VendorStoreShell storeId={id} active="settings">
      <StoreSettings storeId={id} />
    </VendorStoreShell>
  );
}
