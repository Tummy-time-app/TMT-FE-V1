import type { Metadata } from "next";
import { VendorStoreShell } from "@/components/vendor-portal/VendorStoreShell";
import { StoreMenu } from "@/components/vendor-portal/StoreMenu";

export const metadata: Metadata = { title: "Menu" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <VendorStoreShell storeId={id} active="menu">
      <StoreMenu storeId={id} />
    </VendorStoreShell>
  );
}
