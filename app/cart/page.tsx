import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { CartView } from "@/components/cart/CartView";

export const metadata: Metadata = { title: "Your bag" };

export default function CartPage() {
  return (
    <CustomerShell>
      <CartView />
    </CustomerShell>
  );
}
