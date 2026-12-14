import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { LoyaltyView } from "@/components/rewards/RewardsViews";

export const metadata: Metadata = { title: "Loyalty points" };

export default function Page() {
  return (
    <CustomerShell>
      <LoyaltyView />
    </CustomerShell>
  );
}
