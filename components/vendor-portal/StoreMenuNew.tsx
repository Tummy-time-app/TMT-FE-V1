"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useCreateCategoryMutation, useCreateMenuItemMutation, useGetCategoriesQuery } from "@/features/vendor/menuApi";
import { naira } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Spinner } from "@/components/ds/Feedback";
import { Notice, TextArea, TextInput } from "@/components/ds/Form";
import { ImageField } from "@/components/ds/ImageField";
import { useToast } from "@/components/ds/Toast";
import { Cover } from "@/components/discovery/Cover";

export function StoreMenuNew({ storeId }: { storeId: string }) {
  const router = useRouter();
  const toast = useToast();
  const { data: cats = [] } = useGetCategoriesQuery(storeId);
  const [createCategory, cc] = useCreateCategoryMutation();
  const [createItem, ci] = useCreateMenuItemMutation();
  const [f, setF] = useState({ name: "", description: "", price: "", category: "", imageUrl: "" });
  const [newCat, setNewCat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const submit = async (e: FormEvent, again = false) => {
    e.preventDefault();
    setError(null);
    if (!f.name.trim()) return setError("Name the dish.");
    if (!(Number(f.price) > 0)) return setError("Set a price above ₦0.");
    try {
      await createItem({ restaurantId: storeId, name: f.name.trim(), description: f.description || undefined, price: Number(f.price), category: f.category || undefined, imageUrl: f.imageUrl || undefined }).unwrap();
      toast.success(`${f.name} is on the menu`);
      if (again) setF({ name: "", description: "", price: "", category: f.category, imageUrl: "" });
      else router.push(`/vendor/${storeId}/menu`);
    } catch (err) {
      setError(normalizeApiError(err as never).message);
    }
  };

  return (
    <div className="grid gap-10 xl:grid-cols-[1fr_360px]">
      <form onSubmit={submit} className="space-y-6">
        <h1 className="t-display text-[clamp(32px,4vw,48px)]">Add an item</h1>
        <section className="panel space-y-4 p-6">
          <TextInput label="Name" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Smoky party jollof" autoFocus />
          <TextArea label="Description" rows={3} value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder="What’s in it, portion size, spice level" />
          <div className="field">
            <label className="field-label">Price</label>
            <div className="input-group max-w-xs"><span className="input-adorn t-num">₦</span><input className="input t-num !text-[20px]" inputMode="numeric" value={f.price} onChange={(e) => set({ price: e.target.value.replace(/\D/g, "") })} placeholder="3500" /></div>
          </div>
        </section>
        <section className="panel p-6">
          <p className="field-label mb-3">Category</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="chip" data-active={!f.category || undefined} onClick={() => set({ category: "" })}>None</button>
            {cats.map((c) => <button type="button" key={c.id} className="chip" data-active={f.category === c.name || undefined} onClick={() => set({ category: c.name })}>{c.name}</button>)}
          </div>
          <div className="mt-4 flex max-w-sm gap-2">
            <input className="input" placeholder="New category" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
            <button
              type="button"
              className="btn btn-ghost"
              disabled={!newCat.trim() || cc.isLoading}
              onClick={async () => {
                try {
                  await createCategory({ restaurantId: storeId, name: newCat.trim(), displayOrder: cats.length }).unwrap();
                  set({ category: newCat.trim() });
                  setNewCat("");
                } catch (err) {
                  toast.error("Couldn’t add category", normalizeApiError(err as never).message);
                }
              }}
            >
              <Icon name="plus" size={15} /> Add
            </button>
          </div>
        </section>
        <section className="panel p-6">
          <ImageField label="Photo" folder="menu-items" value={f.imageUrl} onChange={(u) => set({ imageUrl: u })} hint="Dishes with photos sell noticeably better." />
        </section>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-accent btn-lg" disabled={ci.isLoading}>{ci.isLoading ? <Spinner size={16} /> : "Add to menu"}</button>
          <button type="button" className="btn btn-ghost btn-lg" disabled={ci.isLoading} onClick={(e) => submit(e as unknown as FormEvent, true)}>Save & add another</button>
        </div>
        <p className="text-[13px] text-mute">Add sizes and add-ons after saving, from the item’s edit panel.</p>
      </form>

      <aside className="hidden xl:block">
        <div className="sticky top-[100px]">
          <p className="t-eyebrow mb-3">Customer preview</p>
          <div className="w-[260px]">
            <Cover src={f.imageUrl} name={f.name || "New dish"} className="aspect-square" rounded="rounded-[22px]" />
            <p className="mt-3 font-display text-[17px] font-bold">{f.name || "Dish name"}</p>
            <p className="line-clamp-2 text-[13px] text-mute">{f.description || "Description shows here."}</p>
            <p className="t-num mt-1 font-semibold">{f.price ? naira(Number(f.price)) : "₦0"}</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
