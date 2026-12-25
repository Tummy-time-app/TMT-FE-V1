"use client";

import { useMemo, useState } from "react";
import type { MenuItem } from "@/features/restaurants/types";
import type { MenuWithDetails } from "@/features/discovery/discoveryApi";
import { naira } from "@/lib/format";
import { cn } from "@/lib/utils/cn";
import { Modal } from "@/components/ds/Modal";
import { Stepper } from "@/components/ds/Stepper";
import { Icon } from "@/components/ds/Icon";
import { Cover } from "@/components/discovery/Cover";

type Detail = MenuWithDetails["menu"][number];

/**
 * Item sheet: variants (single-pick per group) and extras (multi-pick)
 * from the v1 nested menu, folded into one priced cart line.
 */
export function ItemSheet({
  item,
  detail,
  open,
  onClose,
  onAdd,
  canOrder,
}: {
  item: MenuItem | null;
  detail?: Detail;
  open: boolean;
  onClose: () => void;
  onAdd: (line: MenuItem, qty: number, note: string) => void;
  canOrder: boolean;
}) {
  const [qty, setQty] = useState(1);
  const [variantByGroup, setVariantByGroup] = useState<Record<string, string>>({});
  const [extras, setExtras] = useState<Set<string>>(new Set());
  const [note, setNote] = useState("");

  const variants = useMemo(() => (detail?.variants ?? []).filter((v) => v.available), [detail]);
  const extraOpts = useMemo(() => (detail?.extras ?? []).filter((e) => e.available), [detail]);
  const variantGroups = useMemo(() => {
    const g = new Map<string, typeof variants>();
    for (const v of variants) g.set(v.groupName, [...(g.get(v.groupName) ?? []), v]);
    return [...g.entries()];
  }, [variants]);

  if (!item) return null;

  const base = Number(item.discountPrice ?? item.price);
  const chosenVariants = variantGroups.map(([g, list]) => list.find((v) => v.id === variantByGroup[g])).filter(Boolean) as typeof variants;
  const chosenExtras = extraOpts.filter((e) => extras.has(e.id));
  // A chosen variant replaces the base price (Small/Medium/Large); extras add on top.
  const unit = (chosenVariants.length ? chosenVariants.reduce((s, v) => s + Number(v.price), 0) : base) + chosenExtras.reduce((s, e) => s + Number(e.price), 0);
  const missingRequired = variantGroups.some(([g, list]) => list.some((v) => v.isRequired) && !variantByGroup[g]);

  const add = () => {
    const parts = [...chosenVariants.map((v) => v.name), ...chosenExtras.map((e) => `+ ${e.name}`)];
    const custom = parts.length > 0;
    const line: MenuItem = custom
      ? {
          ...item,
          id: `${item.id}::${[...chosenVariants.map((v) => v.id), ...chosenExtras.map((e) => e.id)].sort().join(",")}`,
          baseId: item.id,
          variantIds: chosenVariants.map((v) => v.id),
          extraIds: chosenExtras.map((e) => e.id),
          name: `${item.name} (${parts.join(" ")})`,
          price: unit,
        }
      : { ...item, price: unit };
    onAdd(line, qty, note.trim());
    setQty(1);
    setVariantByGroup({});
    setExtras(new Set());
    setNote("");
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      footer={
        <div className="flex w-full items-center gap-3">
          <Stepper value={qty} min={1} onChange={setQty} />
          <button className="btn btn-accent btn-lg flex-1" disabled={!canOrder || !item.available || missingRequired} onClick={add}>
            {!canOrder ? "Kitchen is closed" : !item.available ? "Sold out" : missingRequired ? "Choose an option" : (
              <>
                Add <span className="t-num ml-1">{naira(unit * qty)}</span>
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="-mx-6 -mt-4 sm:-mx-7">
        <Cover src={item.imageUrl} name={item.name} className="aspect-[16/9]" rounded="rounded-none" />
      </div>
      <div className="pt-5">
        {item.category && <p className="t-eyebrow">{item.category}</p>}
        <h2 className="mt-1 text-[30px]">{item.name}</h2>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="t-num text-[20px] font-semibold">{naira(base)}</span>
          {item.discountPrice && <span className="t-num text-[14px] text-mute line-through">{naira(item.price)}</span>}
        </div>
        {item.description && <p className="mt-3 text-[15px] text-ink-3">{item.description}</p>}

        {variantGroups.map(([group, list]) => {
          const required = list.some((v) => v.isRequired);
          return (
            <fieldset key={group} className="mt-6">
              <legend className="mb-3 flex w-full items-center justify-between">
                <span className="font-display text-[17px] font-bold">{group}</span>
                <span className={cn("stamp", required ? "text-pepper" : "text-mute")}>{required ? "Required" : "Optional"}</span>
              </legend>
              <div className="space-y-2">
                {list.map((v) => {
                  const on = variantByGroup[group] === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVariantByGroup((s) => ({ ...s, [group]: v.id }))}
                      className={cn("flex w-full items-center gap-3 rounded-[14px] border px-4 py-3 text-left transition-colors", on ? "border-ink bg-paper" : "hairline hover:border-ink")}
                    >
                      <span className={cn("grid size-5 place-items-center rounded-full border-2", on ? "border-ink" : "border-[var(--hair-strong)]")}>
                        {on && <span className="size-2.5 rounded-full bg-ink" />}
                      </span>
                      <span className="flex-1 text-[14.5px] font-medium">{v.name}</span>
                      <span className="t-num text-[14px]">{naira(v.price)}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}

        {extraOpts.length > 0 && (
          <fieldset className="mt-6">
            <legend className="mb-3 font-display text-[17px] font-bold">Add extras</legend>
            <div className="space-y-2">
              {extraOpts.map((e) => {
                const on = extras.has(e.id);
                return (
                  <label key={e.id} className={cn("flex cursor-pointer items-center gap-3 rounded-[14px] border px-4 py-3 transition-colors", on ? "border-ink bg-paper" : "hairline hover:border-ink")}>
                    <input
                      type="checkbox"
                      className="check"
                      checked={on}
                      onChange={() =>
                        setExtras((s) => {
                          const n = new Set(s);
                          if (n.has(e.id)) n.delete(e.id);
                          else n.add(e.id);
                          return n;
                        })
                      }
                    />
                    <span className="flex-1 text-[14.5px] font-medium">{e.name}</span>
                    <span className="t-num text-[14px] text-mute">+{naira(e.price)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        <div className="mt-6">
          <label className="field-label mb-2 flex items-center gap-2">
            <Icon name="edit" size={14} /> Note for the kitchen
          </label>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} className="input !min-h-[72px]" placeholder="Less pepper, extra plantain if you have…" />
        </div>
      </div>
    </Modal>
  );
}
