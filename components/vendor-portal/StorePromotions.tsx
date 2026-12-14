"use client";

import { useState } from "react";
import { useGetMenuQuery } from "@/features/restaurants/restaurantsApi";
import { useCreatePromotionMutation, useGetPromotionsQuery } from "@/features/vendor/promotionsApi";
import { useDeletePromotionMutation } from "@/features/vendor/vendorOpsApi";
import type { Promotion, PromotionDiscountType, PromotionStatus } from "@/features/vendor/types";
import { dateShort, naira } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner } from "@/components/ds/Feedback";
import { ConfirmDialog, Modal } from "@/components/ds/Modal";
import { Notice, TextInput } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";

const TYPES: { v: PromotionDiscountType; label: string; icon: IconName; needsAmount: "naira" | "pct" | null }[] = [
  { v: "percentage", label: "% off", icon: "percent", needsAmount: "pct" },
  { v: "discount", label: "₦ off", icon: "tag", needsAmount: "naira" },
  { v: "buy_one_get_one", label: "Buy 1 get 1", icon: "layers", needsAmount: null },
  { v: "free_item", label: "Free item", icon: "gift", needsAmount: null },
  { v: "free_delivery", label: "Free delivery", icon: "bike", needsAmount: null },
];

function headline(p: Pick<Promotion, "discountType" | "discountAmount">) {
  switch (p.discountType) {
    case "percentage": return `${Number(p.discountAmount)}% off`;
    case "discount": return `${naira(Number(p.discountAmount))} off`;
    case "buy_one_get_one": return "Buy one, get one";
    case "free_item": return "Free item";
    case "free_delivery": return "Free delivery";
  }
}

const TONE: Record<PromotionStatus, string> = { active: "bg-ink text-paper", scheduled: "bg-[var(--accent)] text-[var(--accent-ink)]", expired: "bg-paper-2 text-mute" };

function Creator({ storeId, open, onClose }: { storeId: string; open: boolean; onClose: () => void }) {
  const { data: items = [] } = useGetMenuQuery(storeId);
  const [create, { isLoading }] = useCreatePromotionMutation();
  const toast = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ name: "", type: "percentage" as PromotionDiscountType, amount: "", start: today, end: "", minOrder: "", maxRedemptions: "", eligible: [] as string[] });
  const [error, setError] = useState<string | null>(null);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const t = TYPES.find((x) => x.v === f.type)!;

  const submit = async () => {
    setError(null);
    if (!f.name.trim()) return setError("Name the promotion.");
    if (t.needsAmount && !(Number(f.amount) > 0)) return setError("Set the discount amount.");
    if (t.needsAmount === "pct" && Number(f.amount) > 100) return setError("A percentage can’t be over 100.");
    if (!f.end || f.end < f.start) return setError("End date must be on or after the start date.");
    try {
      await create({
        restaurantId: storeId,
        name: f.name.trim(),
        discountType: f.type,
        discountAmount: Number(f.amount || 0),
        startDate: new Date(f.start).toISOString(),
        endDate: new Date(`${f.end}T23:59:59`).toISOString(),
        minOrderAmount: f.minOrder ? Number(f.minOrder) : undefined,
        maxRedemptions: f.maxRedemptions ? Number(f.maxRedemptions) : undefined,
        eligibleProductIds: f.eligible.length ? f.eligible : undefined,
      }).unwrap();
      toast.success("Promotion created");
      onClose();
    } catch (e) {
      setError(normalizeApiError(e as never).message);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" eyebrow="New promotion" title={f.name || "Create a promotion"} footer={<button className="btn btn-accent btn-block" disabled={isLoading} onClick={submit}>{isLoading ? <Spinner size={16} /> : "Create promotion"}</button>}>
      <div className="grid gap-6 md:grid-cols-[1fr_220px]">
        <div className="space-y-4">
          <TextInput label="Name" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Weekend jollof deal" />
          <div className="field">
            <span className="field-label">Type</span>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {TYPES.map((x) => (
                <button key={x.v} onClick={() => set({ type: x.v })} className={cn("flex flex-col items-center gap-1.5 rounded-[14px] border p-3 text-[12px] font-semibold transition-all", f.type === x.v ? "border-ink bg-ink text-paper" : "hairline bg-chalk hover:border-ink")}>
                  <Icon name={x.icon} size={18} /> {x.label}
                </button>
              ))}
            </div>
          </div>
          {t.needsAmount && (
            <div className="field">
              <span className="field-label">{t.needsAmount === "pct" ? "Percent off" : "Naira off"}</span>
              <div className="input-group max-w-[200px]"><span className="input-adorn t-num">{t.needsAmount === "pct" ? "%" : "₦"}</span><input className="input t-num" inputMode="numeric" value={f.amount} onChange={(e) => set({ amount: e.target.value.replace(/\D/g, "") })} /></div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Starts" type="date" value={f.start} min={today} onChange={(e) => set({ start: e.target.value })} />
            <TextInput label="Ends" type="date" value={f.end} min={f.start} onChange={(e) => set({ end: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Minimum order (₦)" inputMode="numeric" value={f.minOrder} onChange={(e) => set({ minOrder: e.target.value.replace(/\D/g, "") })} placeholder="none" />
            <TextInput label="Max redemptions" inputMode="numeric" value={f.maxRedemptions} onChange={(e) => set({ maxRedemptions: e.target.value.replace(/\D/g, "") })} placeholder="unlimited" />
          </div>
          {items.length > 0 && (
            <div className="field">
              <span className="field-label">Applies to <span className="text-mute">{f.eligible.length ? `${f.eligible.length} items` : "whole menu"}</span></span>
              <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                {items.map((i) => (
                  <button key={i.id} className="chip !h-8 !text-[12.5px]" data-active={f.eligible.includes(i.id) || undefined} onClick={() => set({ eligible: f.eligible.includes(i.id) ? f.eligible.filter((x) => x !== i.id) : [...f.eligible, i.id] })}>{i.name}</button>
                ))}
              </div>
            </div>
          )}
          {error && <Notice tone="error">{error}</Notice>}
        </div>
        <div className="hidden md:block">
          <p className="t-eyebrow mb-2">Preview</p>
          <div className="grain relative overflow-hidden rounded-[22px] bg-pepper p-5 text-paper">
            <p className="text-[12px] opacity-70">{f.name || "Promotion"}</p>
            <p className="t-display mt-6 text-[32px]">{headline({ discountType: f.type, discountAmount: f.amount || 0 })}</p>
            <p className="mt-3 text-[12px] opacity-70">{f.end ? `Until ${dateShort(f.end)}` : "Pick an end date"}</p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function StorePromotions({ storeId }: { storeId: string }) {
  const { data = [], isLoading, isError, error, refetch } = useGetPromotionsQuery(storeId);
  const [del, d] = useDeletePromotionMutation();
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<Promotion | null>(null);
  const [tab, setTab] = useState<PromotionStatus | "all">("all");
  const toast = useToast();
  const list = data.filter((p) => tab === "all" || p.status === tab);

  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="t-display text-[clamp(32px,4vw,48px)]">Promotions</h1>
        <button className="btn btn-accent" onClick={() => setCreating(true)}><Icon name="plus" size={16} /> New promotion</button>
      </div>
      <div className="tabs mb-6">
        {(["all", "active", "scheduled", "expired"] as const).map((t) => (
          <button key={t} data-active={tab === t || undefined} onClick={() => setTab(t)}>
            {t === "all" ? "All" : t[0].toUpperCase() + t.slice(1)} <span className="t-num ml-1 text-mute">{t === "all" ? data.length : data.filter((p) => p.status === t).length}</span>
          </button>
        ))}
      </div>
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-52 rounded-[22px]" />)}</div>
      ) : list.length === 0 ? (
        <Empty icon="tag" title="No promotions" body="A well-timed deal on a slow afternoon fills the kitchen." action={<button className="btn btn-accent" onClick={() => setCreating(true)}>Create one</button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <article key={p.id} className={cn("grain relative flex flex-col overflow-hidden rounded-[22px] p-6", TONE[p.status])}>
              <div className="flex items-start justify-between">
                <span className="t-eyebrow !text-current opacity-70">{p.status}</span>
                <button className="grid size-8 place-items-center rounded-full opacity-60 hover:bg-current/10 hover:opacity-100" aria-label="Delete" onClick={() => setToDelete(p)}><Icon name="trash" size={15} /></button>
              </div>
              <p className="t-display mt-4 text-[36px]">{headline(p)}</p>
              <p className="mt-1 font-semibold">{p.name}</p>
              <div className="mt-auto space-y-1 pt-6 text-[12.5px] opacity-75">
                <p className="t-num">{dateShort(p.startDate)} → {dateShort(p.endDate)}</p>
                <p>
                  {p.minOrderAmount ? `Min ${naira(Number(p.minOrderAmount))}` : "No minimum"}
                  {p.maxRedemptions ? ` · ${p.maxRedemptions} uses` : ""}
                  {p.eligibleProductIds?.length ? ` · ${p.eligibleProductIds.length} items` : " · whole menu"}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
      {creating && <Creator storeId={storeId} open onClose={() => setCreating(false)} />}
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        danger
        busy={d.isLoading}
        title={`Delete “${toDelete?.name}”?`}
        body="Customers stop seeing it immediately."
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await del({ restaurantId: storeId, promotionId: toDelete.id }).unwrap();
            setToDelete(null);
            refetch();
          } catch (e) {
            toast.error("Couldn’t delete", normalizeApiError(e as never).message);
          }
        }}
      />
    </div>
  );
}
