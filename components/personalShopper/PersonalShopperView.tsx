"use client";

import { useRef, useState, type FormEvent } from "react";
import { useCreateShopperRequestMutation, useListMyShopperRequestsQuery } from "@/features/personalShopper/personalShopperApi";
import type { ShopperRequest, ShopperRequestStatus } from "@/features/personalShopper/types";
import type { User } from "@/features/auth/types";
import { useProfile } from "@/lib/ProfileContext";
import { dateShort, naira, shortId } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, Spinner, Stamp } from "@/components/ds/Feedback";
import { Notice, TextInput } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { AuthGate } from "@/components/shell/AuthGate";

const FLOW: ShopperRequestStatus[] = ["submitted", "assigned", "shopping", "completed"];
const LABEL: Record<ShopperRequestStatus, string> = { submitted: "Received", assigned: "Shopper assigned", shopping: "Shopping", completed: "Delivered", cancelled: "Cancelled" };

function RequestCard({ r, fresh }: { r: ShopperRequest; fresh: boolean }) {
  const idx = FLOW.indexOf(r.status);
  return (
    <article className={cn("ticket p-5", fresh && "ring-2 ring-pepper")}>
      <div className="flex items-start gap-4">
        {r.photoDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.photoDataUrl} alt="" className="size-14 rounded-[12px] object-cover" />
        ) : (
          <span className="grid size-14 place-items-center rounded-[12px] bg-paper-2"><Icon name="basket" size={22} /></span>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-display text-[18px] font-bold leading-tight">{r.quantity}× {r.itemName}</p>
          <p className="text-[13px] text-mute">{[r.preferredBrand, r.preferredStore].filter(Boolean).join(" · ") || "Any brand, any store"}</p>
          <p className="t-num mt-1 text-[12px] text-mute-2">{shortId(r.id)} · {dateShort(r.createdAt ?? "")}</p>
        </div>
        <Stamp status={r.status} live={r.status === "shopping"}>{LABEL[r.status]}</Stamp>
      </div>
      {r.status !== "cancelled" && (
        <div className="mt-4 flex gap-1">
          {FLOW.map((s, i) => <span key={s} className={cn("h-1 flex-1 rounded-full", i <= idx ? "bg-ink" : "bg-paper-3")} />)}
        </div>
      )}
      <div className="ticket-tear" />
      <div className="flex items-center justify-between text-[13px]">
        <span className="truncate text-mute"><Icon name="pin" size={13} className="mr-1 inline" />{r.deliveryAddress}</span>
        {r.budget ? <span className="t-num shrink-0 font-semibold">≤ {naira(Number(r.budget))}</span> : null}
      </div>
      {r.assignedShopperName && <p className="mt-2 text-[13px]">Shopper: <b>{r.assignedShopperName}</b></p>}
    </article>
  );
}

function Body({ user }: { user: User }) {
  const { profile } = useProfile();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ itemName: "", quantity: 1, preferredBrand: "", budget: "", preferredStore: "", deliveryAddress: profile.address.line1 ?? "", photoDataUrl: "" });
  const [error, setError] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [create, { isLoading }] = useCreateShopperRequestMutation();
  const { data = [], isLoading: loading } = useListMyShopperRequestsQuery(user.id);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!f.itemName.trim() || !f.deliveryAddress.trim()) return setError("Tell us the item and where to bring it.");
    try {
      const r = await create({
        customerId: user.id,
        itemName: f.itemName.trim(),
        quantity: f.quantity,
        preferredBrand: f.preferredBrand || undefined,
        budget: f.budget ? Number(f.budget) : undefined,
        preferredStore: f.preferredStore || undefined,
        deliveryAddress: f.deliveryAddress.trim(),
        photoDataUrl: f.photoDataUrl || undefined,
      }).unwrap();
      setFreshId(r.id);
      toast.success("Request sent", "We’ll assign a shopper shortly.");
      set({ itemName: "", quantity: 1, preferredBrand: "", budget: "", preferredStore: "", photoDataUrl: "" });
    } catch (err) {
      setError(normalizeApiError(err as never).message);
    }
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[1.05fr_1fr]">
      <form onSubmit={submit} className="panel space-y-4 p-6 sm:p-8">
        <p className="t-eyebrow">New request</p>
        <div className="grid grid-cols-[1fr_auto] items-end gap-3">
          <TextInput label="What do you need?" icon="basket" value={f.itemName} onChange={(e) => set({ itemName: e.target.value })} placeholder="Peak milk, 400g tin" />
          <div className="field">
            <label className="field-label">Qty</label>
            <div className="flex h-12 items-center gap-1 rounded-[14px] border hairline bg-chalk px-1">
              <button type="button" className="btn btn-icon btn-sm btn-bare" onClick={() => set({ quantity: Math.max(1, f.quantity - 1) })}><Icon name="minus" size={15} /></button>
              <span className="t-num w-6 text-center font-semibold">{f.quantity}</span>
              <button type="button" className="btn btn-icon btn-sm btn-bare" onClick={() => set({ quantity: f.quantity + 1 })}><Icon name="plus" size={15} /></button>
            </div>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextInput label="Brand (optional)" value={f.preferredBrand} onChange={(e) => set({ preferredBrand: e.target.value })} placeholder="Any" />
          <TextInput label="Store (optional)" icon="store" value={f.preferredStore} onChange={(e) => set({ preferredStore: e.target.value })} placeholder="Shoprite Lekki" />
        </div>
        <div className="field">
          <label className="field-label">Budget cap (optional)</label>
          <div className="input-group"><span className="input-adorn t-num">₦</span><input className="input t-num" inputMode="numeric" value={f.budget} onChange={(e) => set({ budget: e.target.value.replace(/\D/g, "") })} placeholder="5,000" /></div>
        </div>
        <TextInput label="Deliver to" icon="pin" value={f.deliveryAddress} onChange={(e) => set({ deliveryAddress: e.target.value })} />
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const file = e.target.files?.[0]; if (!file) return; const rd = new FileReader(); rd.onload = () => set({ photoDataUrl: rd.result as string }); rd.readAsDataURL(file); }} />
        <button type="button" onClick={() => fileRef.current?.click()} className="flex w-full items-center gap-3 rounded-[14px] border-2 border-dashed border-paper-3 p-3 text-left text-[14px] text-mute hover:border-ink">
          {f.photoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={f.photoDataUrl} alt="" className="size-12 rounded-[10px] object-cover" />
          ) : (
            <span className="grid size-12 place-items-center rounded-[10px] bg-paper-2"><Icon name="upload" size={18} /></span>
          )}
          {f.photoDataUrl ? "Photo attached. Tap to replace." : "Add a photo so the shopper gets the exact thing"}
        </button>
        {error && <Notice tone="error">{error}</Notice>}
        <button className="btn btn-primary btn-lg btn-block" disabled={isLoading}>{isLoading ? <Spinner size={16} /> : <>Send to a shopper <Icon name="arrowRight" size={18} /></>}</button>
      </form>

      <div>
        <h2 className="mb-4 text-[24px]">Your requests</h2>
        {loading ? (
          <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="skel h-40 rounded-[20px]" />)}</div>
        ) : data.length === 0 ? (
          <Empty compact icon="bag" title="No requests yet" body="Anything from a pharmacy run to a full market list." />
        ) : (
          <div className="space-y-4">{[...data].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).map((r) => <RequestCard key={r.id} r={r} fresh={r.id === freshId} />)}</div>
        )}
      </div>
    </div>
  );
}

export function PersonalShopperView() {
  return (
    <div>
      <p className="t-eyebrow">Personal shopper</p>
      <h1 className="t-display mt-2 max-w-4xl text-[clamp(48px,8vw,112px)]">
        Send a list. <span className="t-serif text-pepper">We’ll do the run.</span>
      </h1>
      <p className="mt-4 max-w-xl text-[16px] text-mute">A real person shops it, checks it, and brings it to your door. You pay for what’s bought.</p>
      <div className="mt-12"><AuthGate>{(u) => <Body user={u} />}</AuthGate></div>
    </div>
  );
}
