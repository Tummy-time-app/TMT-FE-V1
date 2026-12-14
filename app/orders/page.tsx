import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { OrdersList } from "@/components/orders/OrdersList";

export const metadata: Metadata = { title: "Your orders" };

export default function OrdersPage() {
  return (
    <CustomerShell width="medium">
      <OrdersList />
    </CustomerShell>
  );
}
