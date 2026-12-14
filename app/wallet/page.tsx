import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { WalletView } from "@/components/rewards/RewardsViews";

export const metadata: Metadata = { title: "Wallet" };

export default function Page() {
  return (
    <CustomerShell>
      <WalletView />
    </CustomerShell>
  );
}
