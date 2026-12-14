"use client";

import { useState } from "react";
import { useGetMenuQuery } from "@/features/restaurants/restaurantsApi";
import { useCreateCategoryMutation, useGetCategoriesQuery } from "@/features/vendor/menuApi";
import { useDeleteCategoryMutation } from "@/features/vendor/vendorOpsApi";
import type { Category } from "@/features/vendor/types";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Empty, Spinner } from "@/components/ds/Feedback";
import { ConfirmDialog } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";

/** Categories: create, see item counts, delete. */
export function StoreMenuEdit({ storeId }: { storeId: string }) {
  const { data: cats = [], isLoading } = useGetCategoriesQuery(storeId);
  const { data: items = [] } = useGetMenuQuery(storeId);
  const [create, c] = useCreateCategoryMutation();
  const [del, d] = useDeleteCategoryMutation();
  const [name, setName] = useState("");
  const [toDelete, setToDelete] = useState<Category | null>(null);
  const toast = useToast();
  const count = (n: string) => items.filter((i) => i.category === n).length;

  return (
    <div className="max-w-3xl">
      <h1 className="t-display text-[clamp(32px,4vw,48px)]">Categories</h1>
      <p className="mt-1 text-mute">The sections customers scroll through on your menu, in this order.</p>

      <form
        className="mt-8 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          try {
            await create({ restaurantId: storeId, name: name.trim(), displayOrder: cats.length }).unwrap();
            setName("");
          } catch (err) {
            toast.error("Couldn’t add", normalizeApiError(err as never).message);
          }
        }}
      >
        <input className="input" placeholder="e.g. Rice dishes, Soups & swallow, Drinks" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-accent" disabled={c.isLoading}>{c.isLoading ? <Spinner size={14} /> : <><Icon name="plus" size={16} /> Add</>}</button>
      </form>

      <div className="mt-6">
        {isLoading ? (
          <div className="skel h-48 rounded-[20px]" />
        ) : cats.length === 0 ? (
          <Empty compact icon="layers" title="No categories yet" body="Group your menu so customers find things quickly." />
        ) : (
          <ol className="panel divide-y divide-[var(--line)]">
            {[...cats].sort((a, b) => a.displayOrder - b.displayOrder).map((cat, i) => (
              <li key={cat.id} className="flex items-center gap-4 px-5 py-4">
                <span className="t-num w-6 text-[13px] text-mute">{String(i + 1).padStart(2, "0")}</span>
                <span className="flex-1 font-semibold">{cat.name}</span>
                <span className="text-[13px] text-mute">{count(cat.name)} items</span>
                <button className="btn btn-icon btn-sm btn-bare text-pepper" aria-label={`Delete ${cat.name}`} onClick={() => setToDelete(cat)}><Icon name="trash" size={15} /></button>
              </li>
            ))}
          </ol>
        )}
      </div>

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        danger
        busy={d.isLoading}
        title={`Delete “${toDelete?.name}”?`}
        body={toDelete && count(toDelete.name) ? `${count(toDelete.name)} items in it become uncategorised. They stay on your menu.` : "It’s empty, nothing else changes."}
        confirmLabel="Delete category"
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await del({ restaurantId: storeId, categoryId: toDelete.id }).unwrap();
            setToDelete(null);
          } catch (err) {
            toast.error("Couldn’t delete", normalizeApiError(err as never).message);
          }
        }}
      />
    </div>
  );
}
