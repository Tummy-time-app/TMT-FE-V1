import type { Metadata } from "next";
import { VendorStoreShell } from "@/components/vendor-portal/VendorStoreShell";
import { StoreStaff } from "@/components/vendor-portal/StoreStaff";

export const metadata: Metadata = { title: "Staff" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <VendorStoreShell storeId={id} active="staff">
      <StoreStaff storeId={id} />
    </VendorStoreShell>
  );
}
