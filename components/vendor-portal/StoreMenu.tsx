"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useGetMenuQuery } from "@/features/restaurants/restaurantsApi";
import type { MenuItem } from "@/features/restaurants/types";
import { useCreateExtraMutation, useCreateVariantMutation, useGetCategoriesQuery } from "@/features/vendor/menuApi";
import { useUpdateStockMutation } from "@/features/vendor/inventoryApi";
import { useBulkUpdatePricesMutation, useDeleteExtraMutation, useDeleteMenuItemMutation, useDeleteVariantMutation, useUpdateMenuItemMutation } from "@/features/vendor/vendorOpsApi";
import { useGetMenuDetailsQuery } from "@/features/discovery/discoveryApi";
import { naira } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner } from "@/components/ds/Feedback";
import { ConfirmDialog, Modal } from "@/components/ds/Modal";
import { Notice, Select, TextArea, TextInput } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { Cover } from "@/components/discovery/Cover";

function Options({ storeId, item }: { storeId: string; item: MenuItem }) {
  const details = useGetMenuDetailsQuery(storeId);
  const full = details.data?.menu.find((m) => m.id === item.id);
  const [createVariant, cv] = useCreateVariantMutation();
  const [createExtra, ce] = useCreateExtraMutation();
  const [delVariant] = useDeleteVariantMutation();
  const [delExtra] = useDeleteExtraMutation();
  const [kind, setKind] = useState<"variant" | "extra">("variant");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [required, setRequired] = useState(false);
  const toast = useToast();

  const add = async () => {
    if (!name.trim()) return;
    try {
      if (kind === "variant") await createVariant({ menuItemId: item.id, name: name.trim(), price: Number(price || 0) }).unwrap();
      else await createExtra({ menuItemId: item.id, name: name.trim(), price: Number(price || 0), isRequired: required }).unwrap();
      toast.success(`${kind === "variant" ? "Size" : "Add-on"} added`);
      setName("");
      setPrice("");
      details.refetch();
    } catch (e) {
      toast.error("Couldn’t add", normalizeApiError(e as never).message);
    }
  };

  const rows = [
    ...(full?.variants ?? []).map((v) => ({ ...v, kind: "variant" as const })),
    ...(full?.extras ?? []).map((x) => ({ ...x, kind: "extra" as const })),
  ];

  return (
    <div className="space-y-3">
      <p className="field-label">Sizes & add-ons</p>
      {details.isError ? (
        <p className="text-[13px] text-mute">Existing options can’t be listed without the menu service. You can still add new ones.</p>
      ) : rows.length === 0 ? (
        <p className="text-[13px] text-mute">None yet. Add a size (e.g. Large) or an add-on (e.g. Extra plantain).</p>
      ) : (
        <ul className="divide-y divide-[var(--line)] rounded-[14px] border hairline">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2 text-[14px]">
              <span className="t-eyebrow w-14">{r.kind === "variant" ? "Size" : "Add-on"}</span>
              <span className="flex-1">{r.name}{r.isRequired && <span className="ml-1 text-[11px] text-pepper">required</span>}</span>
              <span className="t-num">{naira(Number(r.price))}</span>
              <button
                className="btn btn-icon btn-sm btn-bare text-pepper"
                aria-label="Remove"
                onClick={async () => {
                  try {
                    await (r.kind === "variant" ? delVariant(r.id) : delExtra(r.id)).unwrap();
                    details.refetch();
                  } catch (e) {
                    toast.error("Couldn’t remove", normalizeApiError(e as never).message);
                  }
                }}
              >
                <Icon name="trash" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="rounded-[14px] bg-paper p-3">
        <div className="segmented mb-3">
          <button data-active={kind === "variant" || undefined} onClick={() => setKind("variant")}>Size</button>
          <button data-active={kind === "extra" || undefined} onClick={() => setKind("extra")}>Add-on</button>
        </div>
        <div className="flex gap-2">
          <input className="input flex-1" placeholder={kind === "variant" ? "Large" : "Extra meat"} value={name} onChange={(e) => setName(e.target.value)} />
          <div className="input-group w-32"><span className="input-adorn">₦</span><input className="input t-num" inputMode="numeric" placeholder="0" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} /></div>
          <button className="btn btn-primary" onClick={add} disabled={cv.isLoading || ce.isLoading}>Add</button>
        </div>
        {kind === "extra" && (
          <label className="mt-2 flex items-center gap-2 text-[13px]"><input type="checkbox" className="check" checked={required} onChange={(e) => setRequired(e.target.checked)} /> Customer must choose this</label>
        )}
      </div>
    </div>
  );
}

function ItemEditor({ storeId, item, onClose }: { storeId: string; item: MenuItem; onClose: () => void }) {
  const { data: cats = [] } = useGetCategoriesQuery(storeId);
  const [update, { isLoading }] = useUpdateMenuItemMutation();
  const toast = useToast();
  const [f, setF] = useState({
    name: item.name,
    description: item.description ?? "",
    price: String(Number(item.price)),
    discountPrice: item.discountPrice != null ? String(Number(item.discountPrice)) : "",
    category: item.category ?? "",
    imageUrl: item.imageUrl ?? "",
    reason: "",
  });
  const [error, setError] = useState<string | null>(null);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const priceChanged = Number(f.price) !== Number(item.price);

  const save = async () => {
    setError(null);
    if (!f.name.trim()) return setError("Give the item a name.");
    if (!(Number(f.price) > 0)) return setError("Price must be more than ₦0.");
    if (f.discountPrice && Number(f.discountPrice) >= Number(f.price)) return setError("Sale price must be lower than the regular price.");
    if (priceChanged && !f.reason.trim()) return setError("Say why the price changed. It’s kept in the change history.");
    try {
      await update({
        restaurantId: storeId,
        menuItemId: item.id,
        patch: {
          name: f.name.trim(),
          description: f.description || null,
          price: Number(f.price),
          discountPrice: f.discountPrice ? Number(f.discountPrice) : null,
          category: f.category || undefined,
          imageUrl: f.imageUrl || null,
          reason: f.reason || undefined,
        },
      }).unwrap();
      toast.success("Item updated");
      onClose();
    } catch (e) {
      setError(normalizeApiError(e as never).message);
    }
  };

  return (
    <Modal
      open
      side
      onClose={onClose}
      eyebrow="Edit item"
      title={item.name}
      footer={
        <div className="flex w-full gap-2">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-accent flex-1" onClick={save} disabled={isLoading}>{isLoading ? <Spinner size={16} /> : "Save changes"}</button>
        </div>
      }
    >
      <div className="space-y-4">
        <Cover src={f.imageUrl} name={f.name} className="aspect-[16/9]" />
        <TextInput label="Name" value={f.name} onChange={(e) => set({ name: e.target.value })} />
        <TextArea label="Description" rows={3} value={f.description} onChange={(e) => set({ description: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="Price (₦)" inputMode="numeric" className="t-num" value={f.price} onChange={(e) => set({ price: e.target.value.replace(/\D/g, "") })} />
          <TextInput label="Sale price (₦)" inputMode="numeric" className="t-num" placeholder="none" value={f.discountPrice} onChange={(e) => set({ discountPrice: e.target.value.replace(/\D/g, "") })} />
        </div>
        {priceChanged && <TextInput label="Reason for price change" value={f.reason} onChange={(e) => set({ reason: e.target.value })} placeholder="Supplier price went up" />}
        <Select label="Category" value={f.category} onChange={(e) => set({ category: e.target.value })}>
          <option value="">Uncategorised</option>
          {cats.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
        </Select>
        <TextInput label="Image URL" icon="upload" value={f.imageUrl} onChange={(e) => set({ imageUrl: e.target.value })} placeholder="https://…" />
        {error && <Notice tone="error">{error}</Notice>}
        <div className="border-t hairline pt-5"><Options storeId={storeId} item={item} /></div>
      </div>
    </Modal>
  );
}

function BulkPrice({ storeId, open, onClose }: { storeId: string; open: boolean; onClose: () => void }) {
  const { data: cats = [] } = useGetCategoriesQuery(storeId);
  const [run, { isLoading }] = useBulkUpdatePricesMutation();
  const toast = useToast();
  const [mode, setMode] = useState<"percentage" | "fixed">("percentage");
  const [amount, setAmount] = useState("");
  const [down, setDown] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const n = Number(amount || 0) * (down ? -1 : 1);

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Bulk change"
      title="Adjust prices"
      footer={
        <button
          className="btn btn-accent btn-block"
          disabled={isLoading || !amount}
          onClick={async () => {
            setError(null);
            if (!reason.trim()) return setError("Add a reason. It’s recorded against every item changed.");
            try {
              const r = await run({ restaurantId: storeId, mode, amount: n, categoryId: categoryId || undefined, reason: reason.trim() }).unwrap();
              toast.success(`Updated ${r.updatedCount} items`);
              onClose();
            } catch (e) {
              setError(normalizeApiError(e as never).message);
            }
          }}
        >
          {isLoading ? <Spinner size={16} /> : `Apply ${mode === "percentage" ? `${n > 0 ? "+" : ""}${n}%` : `${n > 0 ? "+" : "−"}${naira(Math.abs(n))}`}`}
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex gap-2">
          <div className="segmented">
            <button data-active={!down || undefined} onClick={() => setDown(false)}>Raise</button>
            <button data-active={down || undefined} onClick={() => setDown(true)}>Lower</button>
          </div>
          <div className="segmented">
            <button data-active={mode === "percentage" || undefined} onClick={() => setMode("percentage")}>By %</button>
            <button data-active={mode === "fixed" || undefined} onClick={() => setMode("fixed")}>By ₦</button>
          </div>
        </div>
        <div className="input-group">
          <span className="input-adorn t-num">{mode === "percentage" ? "%" : "₦"}</span>
          <input className="input t-num !text-[24px]" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} placeholder="10" autoFocus />
        </div>
        <Select label="Apply to" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">Every item</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <TextInput label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Market prices up this month" />
        {error && <Notice tone="error">{error}</Notice>}
      </div>
    </Modal>
  );
}

export function StoreMenu({ storeId }: { storeId: string }) {
  const { data: items = [], isLoading, isError, error, refetch } = useGetMenuQuery(storeId);
  const { data: cats = [] } = useGetCategoriesQuery(storeId);
  const [updateStock] = useUpdateStockMutation();
  const [del, { isLoading: deleting }] = useDeleteMenuItemMutation();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [toDelete, setToDelete] = useState<MenuItem | null>(null);
  const [bulk, setBulk] = useState(false);

  const groups = useMemo(() => {
    const n = q.trim().toLowerCase();
    const list = items.filter((i) => (cat === "all" || (i.category ?? "Uncategorised") === cat) && (!n || i.name.toLowerCase().includes(n)));
    const order = [...cats.map((c) => c.name), "Uncategorised"];
    const by = new Map<string, MenuItem[]>();
    for (const i of list) {
      const k = i.category || "Uncategorised";
      by.set(k, [...(by.get(k) ?? []), i]);
    }
    return [...by.entries()].sort((a, b) => (order.indexOf(a[0]) + 1 || 999) - (order.indexOf(b[0]) + 1 || 999));
  }, [items, cats, q, cat]);

  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="t-display text-[clamp(32px,4vw,48px)]">Menu</h1>
          <p className="text-mute">{items.length} items · {items.filter((i) => i.available).length} available</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/vendor/${storeId}/menu/history`} className="btn btn-ghost"><Icon name="history" size={16} /> History</Link>
          <button className="btn btn-ghost" onClick={() => setBulk(true)}><Icon name="percent" size={16} /> Bulk price</button>
          <Link href={`/vendor/${storeId}/menu/new`} className="btn btn-accent"><Icon name="plus" size={16} /> Add item</Link>
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        <div className="input-group w-full sm:w-72"><span className="input-adorn"><Icon name="search" size={16} /></span><input className="input" placeholder="Find an item" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="scroll-x flex gap-2">
          <button className="chip" data-active={cat === "all" || undefined} onClick={() => setCat("all")}>All</button>
          {cats.map((c) => <button key={c.id} className="chip" data-active={cat === c.name || undefined} onClick={() => setCat(c.name)}>{c.name}</button>)}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-20 rounded-[16px]" />)}</div>
      ) : items.length === 0 ? (
        <Empty icon="utensils" title="Your menu is empty" body="Add your first dish. Customers can’t order until there’s something to order." action={<Link href={`/vendor/${storeId}/menu/new`} className="btn btn-accent">Add an item</Link>} />
      ) : (
        <div className="space-y-8">
          {groups.map(([name, list]) => (
            <section key={name}>
              <h2 className="t-eyebrow mb-3">{name} · {list.length}</h2>
              <ul className="panel divide-y divide-[var(--line)] overflow-hidden">
                {list.map((i) => {
                  const sale = i.discountPrice != null && Number(i.discountPrice) > 0 && Number(i.discountPrice) < Number(i.price);
                  return (
                    <li key={i.id} className={cn("flex items-center gap-4 p-3 pr-4 transition-colors hover:bg-paper/60", !i.available && "opacity-60")}>
                      <Cover src={i.imageUrl} name={i.name} className="size-14 shrink-0" rounded="rounded-[12px]" dim={!i.available} />
                      <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(i)}>
                        <p className="truncate font-semibold">{i.name}</p>
                        <p className="truncate text-[13px] text-mute">{i.description || "No description"}</p>
                      </button>
                      <div className="text-right">
                        <p className="t-num font-semibold">{naira(sale ? Number(i.discountPrice) : Number(i.price))}</p>
                        {sale && <s className="t-num text-[12px] text-mute-2">{naira(Number(i.price))}</s>}
                      </div>
                      <label className="flex items-center gap-2 text-[12.5px] text-mute" title={i.available ? "Available" : "Hidden from customers"}>
                        <input
                          type="checkbox"
                          className="switch"
                          checked={i.available}
                          onChange={async () => {
                            try {
                              await updateStock({ menuItemId: i.id, available: !i.available }).unwrap();
                              refetch();
                            } catch (e) {
                              toast.error("Couldn’t update", normalizeApiError(e as never).message);
                            }
                          }}
                        />
                      </label>
                      <button className="btn btn-icon btn-sm btn-bare" aria-label="Edit" onClick={() => setEditing(i)}><Icon name="edit" size={16} /></button>
                      <button className="btn btn-icon btn-sm btn-bare text-pepper" aria-label="Delete" onClick={() => setToDelete(i)}><Icon name="trash" size={16} /></button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {editing && <ItemEditor storeId={storeId} item={editing} onClose={() => { setEditing(null); refetch(); }} />}
      <BulkPrice storeId={storeId} open={bulk} onClose={() => { setBulk(false); refetch(); }} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        danger
        busy={deleting}
        title={`Delete ${toDelete?.name}?`}
        body="It disappears from your menu straight away. Past orders keep their record."
        confirmLabel="Delete item"
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await del({ restaurantId: storeId, menuItemId: toDelete.id }).unwrap();
            setToDelete(null);
            refetch();
            toast.success("Item deleted");
          } catch (e) {
            toast.error("Couldn’t delete", normalizeApiError(e as never).message);
          }
        }}
      />
    </div>
  );
}
