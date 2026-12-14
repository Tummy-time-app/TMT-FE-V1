import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { FoodDiscovery } from "@/components/food/FoodDiscovery";

export const metadata: Metadata = { title: "Dishes" };

export default function FoodsPage() {
  return (
    <CustomerShell>
      <FoodDiscovery />
    </CustomerShell>
  );
}
