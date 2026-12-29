import type { Order, OrderItem } from "./types";

/** "Jollof rice (Large, + Plantain)" */
export function itemLabel(item: OrderItem): string {
  const parts = [item.variantName, ...(item.selectedExtras ?? []).map((e) => `+ ${e.name}`)].filter(Boolean);
  return parts.length ? `${item.name} (${parts.join(", ")})` : item.name;
}

/**
 * There is no pay on delivery: checkout only creates an order once it is paid
 * for, whatever the method. Only orders from before online checkout can be unpaid.
 */
export function isPrepaid(order: Pick<Order, "paymentMethod" | "paymentStatus">): boolean {
  return order.paymentMethod === "wallet" && order.paymentStatus !== "pending";
}

/** What a store sees for an order: its food only, without fees or VAT. */
export function storeAmount(order: Pick<Order, "foodSales" | "totalAmount">): number {
  return Number(order.foodSales ?? order.totalAmount);
}

export function paymentLabel(order: Pick<Order, "paymentMethod" | "paymentStatus">): string {
  return isPrepaid(order) ? "Prepaid" : "Not paid";
}
