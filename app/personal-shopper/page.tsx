import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { PersonalShopperView } from "@/components/personalShopper/PersonalShopperView";

export const metadata: Metadata = { title: "Personal shopper" };

export default function PersonalShopperPage() {
  return (
    <CustomerShell>
      <PersonalShopperView />
    </CustomerShell>
  );
}
