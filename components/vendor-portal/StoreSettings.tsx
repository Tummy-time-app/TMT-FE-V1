"use client";

import { useState, type ReactNode } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useUpdateStoreProfileMutation } from "@/features/vendor/vendorApi";
import { useSaveOnboardingDraftMutation, useVerifyVendorBankMutation, type OnboardingRestaurant } from "@/features/vendor/vendorOpsApi";
import type { BusinessType, VendorRestaurant } from "@/features/vendor/types";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner } from "@/components/ds/Feedback";
import { Notice, Select, TextArea, TextInput } from "@/components/ds/Form";
import { ImageField } from "@/components/ds/ImageField";
import { PayoutAccount } from "@/components/account/PayoutAccount";
import { StateSelect } from "@/components/ds/StateSelect";
import { useToast } from "@/components/ds/Toast";
import { storePin } from "@/lib/deliveryFee";
import type { LatLng } from "@/components/maps/types";
import { StorePin } from "./StorePin";
import { useManagedStores } from "./useVendorGuard";

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const TYPES: { v: BusinessType; l: string }[] = [
  { v: "restaurant", l: "Restaurant" },
  { v: "grocery", l: "Grocery" },
  { v: "market", l: "Market stall" },
  { v: "retail", l: "Shop" },
  { v: "other", l: "Other" },
];

type Form = {
  name: string; businessType: BusinessType; businessCategory: string; ownerName: string; cuisine: string; description: string;
  address: string; landmark: string; city: string; state: string; pin: LatLng | null; additionalDirections: string; phone: string; email: string;
  logoUrl: string; coverImageUrl: string; averagePrepTime: string; minimumOrder: string; hours: Record<string, { open: boolean; from: string; to: string }>;
};

function parseHours(h?: Record<string, string> | null) {
  const out: Form["hours"] = {};
  for (const d of DAYS) {
    const v = h?.[d] ?? h?.[d.slice(0, 3)];
    const m = typeof v === "string" ? v.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/) : null;
    out[d] = m ? { open: true, from: m[1].padStart(5, "0"), to: m[2].padStart(5, "0") } : { open: !v || v.toLowerCase() !== "closed" ? !!v : false, from: "09:00", to: "21:00" };
  }
  return out;
}

function toForm(s: VendorRestaurant): Form {
  return {
    name: s.name, businessType: s.businessType ?? "restaurant", businessCategory: s.businessCategory ?? "", ownerName: s.ownerName ?? "", cuisine: s.cuisine ?? "",
    description: s.description ?? "", address: s.address, landmark: s.landmark ?? "", city: s.city ?? "", state: s.state ?? "", pin: storePin(s), additionalDirections: s.additionalDirections ?? "",
    phone: s.phone ?? "", email: s.email ?? "", logoUrl: s.logoUrl ?? "", coverImageUrl: s.coverImageUrl ?? s.imageUrl ?? "",
    averagePrepTime: s.averagePrepTime ? String(s.averagePrepTime) : "", minimumOrder: s.minimumOrder ? String(Number(s.minimumOrder)) : "", hours: parseHours(s.openingHours),
  };
}

function Block({ id, title, sub, children }: { id: string; title: string; sub?: string; children: ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-24 gap-6 border-t hairline py-10 first:border-0 first:pt-0 lg:grid-cols-[260px_1fr]">
      <div>
        <h2 className="text-[20px]">{title}</h2>
        {sub && <p className="mt-1 text-[13.5px] text-mute">{sub}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Operations({ store }: { store: OnboardingRestaurant }) {
  const [save, { isLoading }] = useSaveOnboardingDraftMutation();
  const toast = useToast();
  const [busy, setBusy] = useState(!!store.busyMode);
  const [busyPrep, setBusyPrep] = useState(store.busyPrepTime ?? 45);
  const [hide, setHide] = useState(!!store.hideOutOfStock);
  const apply = async (draft: { busyMode?: boolean; busyPrepTime?: number | null; hideOutOfStock?: boolean }, msg: string) => {
    try {
      await save({ restaurantId: store.id, draft }).unwrap();
      toast.success(msg);
    } catch (e) {
      toast.error("Couldn’t save", normalizeApiError(e as never).message);
    }
  };
  return (
    <div className="space-y-3">
      <div className={cn("rounded-[18px] border p-5 transition-colors", busy ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "hairline bg-chalk")}>
        <label className="flex items-start gap-4">
          <input type="checkbox" className="switch mt-1" checked={busy} disabled={isLoading} onChange={(e) => { setBusy(e.target.checked); void apply({ busyMode: e.target.checked, busyPrepTime: e.target.checked ? busyPrep : null }, e.target.checked ? "Busy mode on" : "Busy mode off"); }} />
          <span className="flex-1">
            <span className="block font-semibold">Busy mode</span>
            <span className="text-[13.5px] text-mute">Keep taking orders but tell customers to expect a longer wait.</span>
          </span>
        </label>
        {busy && (
          <div className="mt-4 flex flex-wrap items-center gap-2 pl-14">
            <span className="text-[13px] text-mute">Quoted prep time</span>
            {[30, 45, 60, 90].map((m) => (
              <button key={m} className="chip !h-8" data-active={busyPrep === m || undefined} onClick={() => { setBusyPrep(m); void apply({ busyMode: true, busyPrepTime: m }, `Quoting ${m} minutes`); }}>{m} min</button>
            ))}
          </div>
        )}
      </div>
      <label className="flex items-start gap-4 rounded-[18px] border hairline bg-chalk p-5">
        <input type="checkbox" className="switch mt-1" checked={hide} disabled={isLoading} onChange={(e) => { setHide(e.target.checked); void apply({ hideOutOfStock: e.target.checked }, e.target.checked ? "Sold-out items hidden" : "Sold-out items shown"); }} />
        <span>
          <span className="block font-semibold">Hide sold-out items</span>
          <span className="text-[13.5px] text-mute">Otherwise they show greyed out as “Sold out”.</span>
        </span>
      </label>
    </div>
  );
}

function Payouts({ store }: { store: OnboardingRestaurant }) {
  const [save] = useSaveOnboardingDraftMutation();
  const [verify] = useVerifyVendorBankMutation();
  const { user } = useAuth();
  return (
    <PayoutAccount
      {...store}
      readOnly={store.ownerId !== user?.id}
      onSave={(draft) => save({ restaurantId: store.id, draft }).unwrap()}
      onVerify={() => verify(store.id).unwrap()}
    />
  );
}

export function StoreSettings({ storeId }: { storeId: string }) {
  const { data: stores, isError, error: loadError, refetch } = useManagedStores();
  const store = stores?.find((s) => s.id === storeId);
  const [update, { isLoading: saving }] = useUpdateStoreProfileMutation();
  const toast = useToast();
  const [f, setF] = useState<Form | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [seen, setSeen] = useState<typeof store>(undefined);
  if (store && store !== seen) {
    setSeen(store);
    if (!dirty || !f) setF(toForm(store));
  }

  if (!store && isError) return <ErrorState message={normalizeApiError(loadError as never).message} onRetry={refetch} />;
  if (stores && !store) return <Empty icon="store" title="Store not found" body="This account can’t open that store’s settings." />;
  if (!f || !store) return <div className="skel h-[70vh] rounded-[24px]" />;
  const set = (p: Partial<Form>) => { setF((x) => (x ? { ...x, ...p } : x)); setDirty(true); };
  const setDay = (d: string, p: Partial<Form["hours"][string]>) => set({ hours: { ...f.hours, [d]: { ...f.hours[d], ...p } } });

  const save = async () => {
    setError(null);
    if (!f.name.trim() || !f.address.trim()) return setError("Store name and address are required.");
    const openingHours = Object.fromEntries(DAYS.map((d) => [d, f.hours[d].open ? `${f.hours[d].from}-${f.hours[d].to}` : "closed"]));
    try {
      await update({
        id: storeId,
        patch: {
          name: f.name.trim(), businessType: f.businessType, businessCategory: f.businessCategory || undefined, ownerName: f.ownerName || undefined, cuisine: f.cuisine || undefined,
          description: f.description || undefined, address: f.address.trim(), landmark: f.landmark || undefined, city: f.city || undefined, state: f.state || undefined, latitude: f.pin?.lat, longitude: f.pin?.lng,
          additionalDirections: f.additionalDirections || undefined, phone: f.phone || undefined, email: f.email || undefined, logoUrl: f.logoUrl || undefined,
          coverImageUrl: f.coverImageUrl || undefined, averagePrepTime: f.averagePrepTime ? Number(f.averagePrepTime) : undefined,
          minimumOrder: f.minimumOrder ? Number(f.minimumOrder) : undefined, openingHours,
        },
      }).unwrap();
      setDirty(false);
      toast.success("Settings saved");
    } catch (e) {
      setError(normalizeApiError(e as never).message);
    }
  };

  return (
    <div className="max-w-5xl pb-28">
      <h1 className="t-display mb-10 text-[clamp(32px,4vw,48px)]">Settings</h1>

      <Block id="ops" title="Kitchen controls" sub="Changes apply instantly.">
        <Operations store={store as OnboardingRestaurant} />
      </Block>

      <Block id="payouts" title="Payout account" sub="Where we send your earnings.">
        <Payouts store={store as OnboardingRestaurant} />
      </Block>

      <Block id="profile" title="Store profile" sub="What customers see on your page.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Store name" value={f.name} onChange={(e) => set({ name: e.target.value })} />
          <TextInput label="Owner name" value={f.ownerName} onChange={(e) => set({ ownerName: e.target.value })} />
          <Select label="Business type" value={f.businessType} onChange={(e) => set({ businessType: e.target.value as BusinessType })}>{TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</Select>
          <TextInput label={f.businessType === "market" ? "Market name" : "Category"} value={f.businessCategory} onChange={(e) => set({ businessCategory: e.target.value })} placeholder={f.businessType === "market" ? "Mile 12 Market" : "Fast food"} />
          <TextInput label="Cuisine" value={f.cuisine} onChange={(e) => set({ cuisine: e.target.value })} placeholder="Nigerian, Grills" wrapperClassName="sm:col-span-2" />
        </div>
        <TextArea label="Description" rows={3} value={f.description} onChange={(e) => set({ description: e.target.value })} />
      </Block>

      <Block id="brand" title="Branding">
        <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
          <ImageField label="Logo" folder="vendor-logos" aspect="aspect-square" value={f.logoUrl} onChange={(u) => set({ logoUrl: u })} />
          <ImageField label="Cover photo" folder="vendor-covers" value={f.coverImageUrl} onChange={(u) => set({ coverImageUrl: u })} />
        </div>
      </Block>

      <Block id="location" title="Location & contact" sub="Riders use this to find you.">
        <TextInput label="Street address" icon="pin" value={f.address} onChange={(e) => set({ address: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextInput label="Landmark" value={f.landmark} onChange={(e) => set({ landmark: e.target.value })} />
          <TextInput label="City" value={f.city} onChange={(e) => set({ city: e.target.value })} />
          <StateSelect value={f.state} onChange={(state) => set({ state })} />
        </div>
        {!storePin(store) && !f.pin && <Notice tone="warn" title="Your store isn’t on the map yet">Until it is, customers pay a flat delivery fee instead of one based on how close they are to you.</Notice>}
        <StorePin value={f.pin} state={f.state} onChange={(pin) => set({ pin })} />
        <TextArea label="Directions for riders" rows={2} value={f.additionalDirections} onChange={(e) => set({ additionalDirections: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Phone" icon="phone" value={f.phone} onChange={(e) => set({ phone: e.target.value })} />
          <TextInput label="Email" icon="mail" type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} />
        </div>
      </Block>

      <Block id="hours" title="Opening hours" sub="Outside these hours customers can browse but not order.">
        <div className="panel divide-y divide-[var(--line)]">
          {DAYS.map((d) => (
            <div key={d} className="flex flex-wrap items-center gap-4 px-4 py-3">
              <label className="flex w-36 items-center gap-3">
                <input type="checkbox" className="switch" checked={f.hours[d].open} onChange={(e) => setDay(d, { open: e.target.checked })} />
                <span className="font-semibold capitalize">{d.slice(0, 3)}</span>
              </label>
              {f.hours[d].open ? (
                <div className="flex items-center gap-2">
                  <input type="time" className="input t-num !h-10 w-32" value={f.hours[d].from} onChange={(e) => setDay(d, { from: e.target.value })} />
                  <span className="text-mute">to</span>
                  <input type="time" className="input t-num !h-10 w-32" value={f.hours[d].to} onChange={(e) => setDay(d, { to: e.target.value })} />
                </div>
              ) : (
                <span className="text-[13.5px] text-mute">Closed</span>
              )}
            </div>
          ))}
        </div>
      </Block>

      <Block id="orders" title="Ordering">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Usual prep time (minutes)" inputMode="numeric" value={f.averagePrepTime} onChange={(e) => set({ averagePrepTime: e.target.value.replace(/\D/g, "") })} />
          <TextInput label="Minimum order (₦)" inputMode="numeric" value={f.minimumOrder} onChange={(e) => set({ minimumOrder: e.target.value.replace(/\D/g, "") })} />
        </div>
      </Block>

      <div className={cn("fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 transition-all duration-300 lg:pl-[264px]", dirty ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0")}>
        <div className="flex w-full max-w-xl items-center gap-3 rounded-full bg-ink p-2 pl-5 text-paper shadow-2xl">
          <span className="flex-1 truncate text-[14px]">{error ? <span className="text-pepper-soft">{error}</span> : "Unsaved changes"}</span>
          <button className="btn btn-sm !text-paper/70" onClick={() => { setF(toForm(store)); setDirty(false); setError(null); }}>Discard</button>
          <button className="btn btn-accent btn-sm" disabled={saving} onClick={save}>{saving ? <Spinner size={14} /> : <><Icon name="check" size={14} /> Save</>}</button>
        </div>
      </div>
      {error && !dirty && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
