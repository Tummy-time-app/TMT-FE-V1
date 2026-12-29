import type { Order, OrderItem } from "./types";

/** "Jollof rice (Large, + Plantain)" */
export function itemLabel(item: OrderItem): string {
  const parts = [item.variantName, ...(item.selectedExtras ?? []).map((e) => `+ ${e.name}`)].filter(Boolean);
  return parts.length ? `${item.name} (${parts.join(", ")})` : item.name;
}

export function paymentLabel(order: Pick<Order, "paymentMethod">): string {
  return order.paymentMethod === "wallet" ? "Prepaid" : "On delivery";
}
