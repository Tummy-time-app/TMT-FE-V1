import type { CartLine } from "@/features/checkout/types";
import type { MenuWithDetails } from "@/features/discovery/discoveryApi";
import type { MenuItem } from "@/features/restaurants/types";
import type { CartEntry } from "@/lib/CartContext";

type Detail = MenuWithDetails["menu"][number];
type Option = Pick<Detail["variants"][number], "id" | "name" | "price">;

/** One bag line for a menu item with its chosen options. The same choices always give the same id. */
export function buildBagLine(item: MenuItem, variants: Option[], extras: Option[]): MenuItem {
  const sum = (options: Option[]) => options.reduce((s, o) => s + Number(o.price), 0);
  // A chosen variant replaces the base price (Small/Medium/Large); extras add on top.
  const price = (variants.length ? sum(variants) : Number(item.discountPrice ?? item.price)) + sum(extras);
  if (!variants.length && !extras.length) return { ...item, price };
  return {
    ...item,
    id: `${item.id}::${[...variants, ...extras].map((o) => o.id).sort().join(",")}`,
    baseId: item.id,
    variantIds: variants.map((v) => v.id),
    extraIds: extras.map((e) => e.id),
    name: `${item.name} (${[...variants.map((v) => v.name), ...extras.map((e) => `+ ${e.name}`)].join(" ")})`,
    price,
  };
}

/** Bag entries as order-service stores them. */
export function toCartLines(entries: CartEntry[]): CartLine[] {
  return entries.map((e) => ({
    menuItemId: e.item.baseId ?? e.item.id,
    quantity: e.qty,
    variantIds: e.item.variantIds,
    extraIds: e.item.extraIds,
    specialInstructions: e.note?.trim() || undefined,
  }));
}

/** Rebuilds a saved bag from today's menu. Lines that can no longer be ordered as chosen are left out. */
export function fromCartLines(lines: CartLine[], menu: Detail[]): CartEntry[] {
  return lines.flatMap((line) => {
    const detail = menu.find((m) => m.id === line.menuItemId);
    if (!detail?.available || detail.stockStatus === "OUT_OF_STOCK") return [];
    const pick = (ids: string[] | undefined, options: Detail["variants"]) => options.filter((o) => o.available && ids?.includes(o.id));
    const variants = pick(line.variantIds, detail.variants);
    const extras = pick(line.extraIds, detail.extras);
    if (variants.length !== (line.variantIds?.length ?? 0) || extras.length !== (line.extraIds?.length ?? 0)) return [];
    return [{ item: buildBagLine(detail, variants, extras), qty: line.quantity, note: line.specialInstructions }];
  });
}
