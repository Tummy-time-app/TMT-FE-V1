import type { Metadata } from "next";
import { RiderPortalShell } from "@/components/rider-portal/RiderPortalShell";
import { RiderDeliveryDetail } from "@/components/rider-portal/RiderDeliveryDetail";

export const metadata: Metadata = { title: "Delivery" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RiderPortalShell active="deliveries">
      <RiderDeliveryDetail orderId={id} />
    </RiderPortalShell>
  );
}
