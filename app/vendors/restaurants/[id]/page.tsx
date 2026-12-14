import { CustomerShell } from "@/components/shell/CustomerShell";
import { RestaurantView } from "@/components/restaurant/RestaurantView";

export default async function RestaurantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <CustomerShell className="!pt-6">
      <RestaurantView restaurantId={id} />
    </CustomerShell>
  );
}
