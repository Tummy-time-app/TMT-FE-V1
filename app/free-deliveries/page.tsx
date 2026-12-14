import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { FreeDeliveryView } from "@/components/rewards/RewardsViews";

export const metadata: Metadata = { title: "Free deliveries" };

export default function Page() {
  return (
    <CustomerShell>
      <FreeDeliveryView />
    </CustomerShell>
  );
}
