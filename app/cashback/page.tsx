import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { CashbackView } from "@/components/rewards/RewardsViews";

export const metadata: Metadata = { title: "Cashback" };

export default function Page() {
  return (
    <CustomerShell>
      <CashbackView />
    </CustomerShell>
  );
}
