import { CustomerShell } from "@/components/shell/CustomerShell";
import { OrderDetail } from "@/components/orders/OrderDetail";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <CustomerShell>
      <OrderDetail orderId={id} />
    </CustomerShell>
  );
}
