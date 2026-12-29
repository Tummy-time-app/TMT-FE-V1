"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useCreateStoreMutation, useGetMyStoresQuery, useUpdateStoreProfileMutation } from "@/features/vendor/vendorApi";
import {
  useSaveOnboardingDraftMutation,
  useSubmitVendorOnboardingMutation,
  useVerifyVendorBankMutation,
  type OnboardingRestaurant,
  type VendorOnboardingStatus,
} from "@/features/vendor/vendorOpsApi";
import type { BusinessType } from "@/features/vendor/types";
import { NIGERIAN_BANKS } from "@/features/rider/riderOnboardingApi";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Spinner } from "@/components/ds/Feedback";
import { Notice, Select, TextArea, TextInput } from "@/components/ds/Form";
import { ImageField } from "@/components/ds/ImageField";
import { StateSelect } from "@/components/ds/StateSelect";
import { useToast } from "@/components/ds/Toast";
import { useBankCode } from "@/components/account/BankCode";
import { JoinPortal } from "@/components/shell/JoinPortal";
import { PortalLoading } from "@/components/shell/PortalShell";
import { StepHeader, WizardFrame } from "@/components/shell/WizardFrame";
import { storePin } from "@/lib/deliveryFee";
import { StorePin } from "../StorePin";
import { useVendorGuard } from "../useVendorGuard";

const STEPS = [
  { id: "business", label: "Your business" },
  { id: "location", label: "Location & contact" },
  { id: "brand", label: "Brand & hours" },
  { id: "documents", label: "Documents" },
  { id: "payouts", label: "Payouts" },
  { id: "review", label: "Review & submit" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const TYPES: { v: BusinessType; l: string; icon: "utensils" | "basket" | "store" | "leaf" | "box" }[] = [
  { v: "restaurant", l: "Restaurant / kitchen", icon: "utensils" },
  { v: "grocery", l: "Grocery / supermarket", icon: "basket" },
  { v: "market", l: "Market stall", icon: "leaf" },
  { v: "retail", l: "Shop / pharmacy", icon: "store" },
  { v: "other", l: "Something else", icon: "box" },
];

type Docs = { govId: string; regDoc: string; businessId: string };
type Hours = Record<string, { open: boolean; from: string; to: string }>;

const defaultHours = (): Hours => Object.fromEntries(DAYS.map((d) => [d, { open: d !== "sunday", from: "09:00", to: "21:00" }]));

/** Status page for a submitted application. */
function StatusView({ store }: { store: OnboardingRestaurant }) {
  const s = store.onboardingStatus as VendorOnboardingStatus;
  const map: Record<string, { title: string; body: string; tone: string; icon: "clock" | "check" | "alert" | "close" }> = {
    submitted: { title: "Application received.", body: "Our vendor team reviews new stores within 1–2 working days. We’ll email you.", tone: "bg-ink text-paper", icon: "clock" },
    under_review: { title: "We’re reviewing it.", body: "Someone is going through your documents now.", tone: "bg-ink text-paper", icon: "clock" },
    approved: { title: "You’re live.", body: "Customers can find and order from your store.", tone: "bg-leaf text-paper", icon: "check" },
    rejected: { title: "Not approved.", body: "We couldn’t approve this store. Contact vendor support for details.", tone: "bg-pepper text-paper", icon: "close" },
    suspended: { title: "Store suspended.", body: "Contact vendor support to resolve this.", tone: "bg-pepper text-paper", icon: "alert" },
  };
  const v = map[s] ?? map.submitted;
  return (
    <div data-accent="vendor" className="grid min-h-screen place-items-center bg-paper px-5 py-16">
      <div className="w-full max-w-xl">
        <div className={cn("grain relative overflow-hidden rounded-[32px] p-8 sm:p-12", v.tone)}>
          <span className="grid size-14 place-items-center rounded-full bg-paper/15"><Icon name={v.icon} size={26} /></span>
          <p className="t-eyebrow mt-8 !text-current opacity-60">{store.name}</p>
          <h1 className="t-display mt-2 text-[clamp(40px,6vw,64px)]">{v.title}</h1>
          <p className="mt-3 text-[16px] opacity-80">{v.body}</p>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href={`/vendor/${store.id}`} className="btn btn-primary btn-lg">Go to dashboard <Icon name="arrowRight" size={18} /></Link>
          <Link href={`/vendor/${store.id}/menu/new`} className="btn btn-ghost btn-lg">Build your menu</Link>
        </div>
      </div>
    </div>
  );
}

/** First step when the vendor has no store yet: create the record. */
function CreateStore({ ownerId, onCreated }: { ownerId: string; onCreated: (id: string) => void }) {
  const [create, { isLoading }] = useCreateStoreMutation();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <WizardFrame accent="vendor" title={<>Open your <span className="t-serif text-[var(--accent)]">store.</span></>} steps={STEPS.map((s) => ({ ...s }))} current="business" exit={{ href: "/", label: "Exit" }}>
      <StepHeader n={1} title="Let’s start with the name." sub="You can change everything later." />
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          if (!name.trim() || !address.trim()) return setError("Store name and address are both needed.");
          try {
            const s = await create({ ownerId, name: name.trim(), address: address.trim(), phone: phone || undefined }).unwrap();
            onCreated(s.id);
          } catch (err) {
            setError(normalizeApiError(err as never).message);
          }
        }}
      >
        <TextInput label="Store name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Mama Put Lekki" autoFocus />
        <TextInput label="Street address" icon="pin" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="12 Admiralty Way, Lekki Phase 1" />
        <TextInput label="Business phone" icon="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 000 0000" />
        {error && <Notice tone="error">{error}</Notice>}
        <button className="btn btn-accent btn-lg" disabled={isLoading}>{isLoading ? <Spinner size={16} /> : <>Create store <Icon name="arrowRight" size={18} /></>}</button>
      </form>
    </WizardFrame>
  );
}

function Wizard({ store }: { store: OnboardingRestaurant }) {
  const toast = useToast();
  const router = useRouter();
  const [save, sv] = useSaveOnboardingDraftMutation();
  const [updateProfile] = useUpdateStoreProfileMutation();
  const [verify, vb] = useVerifyVendorBankMutation();
  const { withBankCode, dialog } = useBankCode();
  const [submit, sb] = useSubmitVendorOnboardingMutation();
  const notes = store.correctionNotes ?? {};
  const docs0 = (store.verificationDocs ?? {}) as Partial<Docs>;
  const [step, setStep] = useState<StepId>("business");
  const [error, setError] = useState<string | null>(null);
  const [bankName, setBankName] = useState<string | null>(store.bankVerified ? store.bankAccountName ?? null : null);
  const [f, setF] = useState({
    name: store.name ?? "",
    businessType: (store.businessType ?? "restaurant") as BusinessType,
    businessCategory: store.businessCategory ?? "",
    cuisine: store.cuisine ?? "",
    description: store.description ?? "",
    address: store.address ?? "",
    city: store.city ?? "",
    state: store.state ?? "",
    pin: storePin(store),
    phone: store.phone ?? "",
    email: store.email ?? "",
    logoUrl: store.logoUrl ?? "",
    coverImageUrl: store.coverImageUrl ?? "",
    hours: defaultHours(),
    docs: { govId: docs0.govId ?? "", regDoc: docs0.regDoc ?? "", businessId: docs0.businessId ?? "" } as Docs,
    bankCode: store.bankCode ?? "",
    bankAccountNumber: store.bankAccountNumber ?? "",
  });
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const i = STEPS.findIndex((s) => s.id === step);

  const done: Record<StepId, boolean> = {
    business: !!f.name && !!f.description,
    location: !!f.address && !!f.phone && !!f.state && !!f.pin,
    brand: !!f.logoUrl || !!f.coverImageUrl,
    documents: !!f.docs.govId && !!f.docs.regDoc,
    payouts: !!bankName,
    review: false,
  };
  const flagged = (id: StepId) => Object.keys(notes).some((k) => ({ business: ["name", "description"], location: ["address", "state", "mapPin", "phone", "email"], brand: ["logoUrl", "coverImageUrl", "openingHours"], documents: ["verificationDocs"], payouts: ["bank", "bankAccountNumber"], review: [] })[id].some((x) => k.includes(x)));

  const persist = async () => {
    await withBankCode({ bankCode: f.bankCode, bankAccountNumber: f.bankAccountNumber }, saveDraft);
    // Fields the draft endpoint doesn't take go through the profile endpoint.
    await updateProfile({ id: store.id, patch: { businessType: f.businessType, businessCategory: f.businessCategory || undefined, cuisine: f.cuisine || undefined, city: f.city || undefined, state: f.state || undefined } })
      .unwrap()
      .catch(() => undefined);
  };

  const saveDraft = (bankChangeToken?: string) => {
    const openingHours = Object.fromEntries(DAYS.map((d) => [d, f.hours[d].open ? `${f.hours[d].from}-${f.hours[d].to}` : "closed"]));
    return save({
      restaurantId: store.id,
      draft: {
        name: f.name || undefined,
        description: f.description || undefined,
        address: f.address || undefined,
        latitude: f.pin?.lat,
        longitude: f.pin?.lng,
        phone: f.phone || undefined,
        email: f.email || undefined,
        logoUrl: f.logoUrl || undefined,
        coverImageUrl: f.coverImageUrl || undefined,
        openingHours,
        verificationDocs: Object.values(f.docs).some(Boolean) ? f.docs : undefined,
        bankCode: f.bankCode || undefined,
        bankAccountNumber: f.bankAccountNumber || undefined,
        bankChangeToken,
      },
    }).unwrap();
  };

  const next = async () => {
    setError(null);
    try {
      await persist();
      setStep(STEPS[Math.min(i + 1, STEPS.length - 1)].id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(normalizeApiError(e as never).message);
    }
  };

  const nav = (
    <div className="mt-10 flex items-center gap-3 border-t hairline pt-6">
      {i > 0 && <button className="btn btn-ghost btn-lg" onClick={() => setStep(STEPS[i - 1].id)}>Back</button>}
      <span className="flex-1 text-[12.5px] text-mute">{sv.isLoading ? "Saving…" : "Progress saves as you go."}</span>
      {step !== "review" && <button className="btn btn-accent btn-lg" disabled={sv.isLoading} onClick={next}>{sv.isLoading ? <Spinner size={16} /> : <>Continue <Icon name="arrowRight" size={18} /></>}</button>}
    </div>
  );

  return (
    <WizardFrame
      accent="vendor"
      title={<>{store.name}</>}
      steps={STEPS.map((s) => ({ ...s, done: done[s.id], flagged: flagged(s.id) }))}
      current={step}
      onStep={(id) => setStep(id as StepId)}
      exit={{ href: `/vendor/${store.id}`, label: "Save & exit" }}
    >
      {Object.keys(notes).length > 0 && (
        <Notice tone="warn" title="Our team asked for a few changes" className="mb-8">
          <ul className="mt-1 list-disc space-y-0.5 pl-4">{Object.entries(notes).map(([k, v]) => <li key={k}><b className="capitalize">{k.replace(/([A-Z])/g, " $1")}</b>: {v}</li>)}</ul>
        </Notice>
      )}

      {step === "business" && (
        <>
          <StepHeader n={1} title="Tell us about the business." />
          <div className="space-y-5">
            <TextInput label="Store name" value={f.name} onChange={(e) => set({ name: e.target.value })} />
            <div className="field">
              <span className="field-label">What do you sell?</span>
              <div className="grid gap-2 sm:grid-cols-3">
                {TYPES.map((t) => (
                  <button key={t.v} onClick={() => set({ businessType: t.v })} className={cn("flex items-center gap-3 rounded-[14px] border p-3.5 text-left text-[14px] font-semibold transition-all", f.businessType === t.v ? "border-ink bg-ink text-paper" : "hairline bg-chalk hover:border-ink")}>
                    <Icon name={t.icon} size={18} /> {t.l}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput label={f.businessType === "market" ? "Market name" : "Category"} value={f.businessCategory} onChange={(e) => set({ businessCategory: e.target.value })} placeholder={f.businessType === "market" ? "Mile 12 Market" : "Fast casual"} />
              <TextInput label="Cuisine / speciality" value={f.cuisine} onChange={(e) => set({ cuisine: e.target.value })} placeholder="Nigerian, Grills" />
            </div>
            <TextArea label="Describe it in a sentence or two" rows={3} value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder="Smoky party jollof and peppered turkey, cooked fresh since 2015." />
          </div>
        </>
      )}

      {step === "location" && (
        <>
          <StepHeader n={2} title="Where are you, and how do we reach you?" />
          <div className="space-y-4">
            <TextInput label="Street address" icon="pin" value={f.address} onChange={(e) => set({ address: e.target.value })} />
            <div className="grid grid-cols-2 gap-4">
              <TextInput label="City" value={f.city} onChange={(e) => set({ city: e.target.value })} />
              <StateSelect value={f.state} onChange={(state) => set({ state })} />
            </div>
            <StorePin value={f.pin} state={f.state} onChange={(pin) => set({ pin })} onAddressResolved={(a) => setF((x) => (x.address ? x : { ...x, address: a.line1 }))} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput label="Business phone" icon="phone" value={f.phone} onChange={(e) => set({ phone: e.target.value })} />
              <TextInput label="Business email" icon="mail" type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} />
            </div>
          </div>
        </>
      )}

      {step === "brand" && (
        <>
          <StepHeader n={3} title="Make it look like you." sub="A good cover photo is the single biggest thing customers notice." />
          <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
            <ImageField label="Logo" folder="vendor-logos" aspect="aspect-square" value={f.logoUrl} onChange={(u) => set({ logoUrl: u })} />
            <ImageField label="Cover photo" folder="vendor-covers" value={f.coverImageUrl} onChange={(u) => set({ coverImageUrl: u })} />
          </div>
          <p className="field-label mb-2 mt-8">Opening hours</p>
          <div className="panel divide-y divide-[var(--line)]">
            {DAYS.map((d) => (
              <div key={d} className="flex flex-wrap items-center gap-4 px-4 py-2.5">
                <label className="flex w-28 items-center gap-3">
                  <input type="checkbox" className="switch" checked={f.hours[d].open} onChange={(e) => set({ hours: { ...f.hours, [d]: { ...f.hours[d], open: e.target.checked } } })} />
                  <span className="font-semibold capitalize">{d.slice(0, 3)}</span>
                </label>
                {f.hours[d].open ? (
                  <div className="flex items-center gap-2">
                    <input type="time" className="input t-num !h-9 w-28" value={f.hours[d].from} onChange={(e) => set({ hours: { ...f.hours, [d]: { ...f.hours[d], from: e.target.value } } })} />
                    <span className="text-mute">–</span>
                    <input type="time" className="input t-num !h-9 w-28" value={f.hours[d].to} onChange={(e) => set({ hours: { ...f.hours, [d]: { ...f.hours[d], to: e.target.value } } })} />
                  </div>
                ) : <span className="text-[13px] text-mute">Closed</span>}
              </div>
            ))}
          </div>
        </>
      )}

      {step === "documents" && (
        <>
          <StepHeader n={4} title="Verify the business." sub="Seen only by our vendor team. Clear photos or scans are fine." />
          <div className="grid gap-4 sm:grid-cols-2">
            <ImageField label="Owner’s government ID" folder="verification-docs" aspect="aspect-[4/3]" value={f.docs.govId} onChange={(u) => set({ docs: { ...f.docs, govId: u } })} hint="NIN slip, driver’s licence, passport or voter’s card" />
            <ImageField label="CAC registration" folder="verification-docs" aspect="aspect-[4/3]" value={f.docs.regDoc} onChange={(u) => set({ docs: { ...f.docs, regDoc: u } })} hint="Certificate or business name registration" />
          </div>
          <TextInput label="CAC / RC number (optional)" wrapperClassName="mt-4" value={f.docs.businessId} onChange={(e) => set({ docs: { ...f.docs, businessId: e.target.value } })} placeholder="RC 1234567" />
        </>
      )}

      {step === "payouts" && (
        <>
          <StepHeader n={5} title="Where should we pay you?" sub="Use an account in your store’s name or your own. We check it with your bank." />
          <div className="space-y-4">
            <Select label="Bank" value={f.bankCode} onChange={(e) => { set({ bankCode: e.target.value }); setBankName(null); }}>
              <option value="">Choose your bank</option>
              {NIGERIAN_BANKS.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
            </Select>
            <TextInput label="Account number" className="t-num tracking-[0.2em]" inputMode="numeric" maxLength={10} value={f.bankAccountNumber} onChange={(e) => { set({ bankAccountNumber: e.target.value.replace(/\D/g, "") }); setBankName(null); }} placeholder="0123456789" />
            {bankName ? (
              <div className="flex items-center gap-3 rounded-[16px] bg-leaf p-4 text-paper">
                <Icon name="check" size={20} strokeWidth={2.6} />
                <div><p className="text-[12px] opacity-70">Account verified</p><p className="font-semibold">{bankName}</p></div>
              </div>
            ) : (
              <button
                className="btn btn-primary"
                disabled={!f.bankCode || f.bankAccountNumber.length !== 10 || vb.isLoading || sv.isLoading}
                onClick={async () => {
                  setError(null);
                  try {
                    await persist();
                    const r = await verify(store.id).unwrap();
                    if (r.verification.verified) {
                      setBankName(r.verification.resolvedAccountName ?? r.restaurant.bankAccountName ?? "Verified");
                      toast.success("Bank account verified");
                    } else setError("We couldn’t verify that account. Check the number and bank.");
                  } catch (e) {
                    setError(normalizeApiError(e as never).message);
                  }
                }}
              >
                {vb.isLoading ? <Spinner size={16} /> : <><Icon name="shield" size={16} /> Verify account</>}
              </button>
            )}
          </div>
        </>
      )}

      {step === "review" && (
        <>
          <StepHeader n={6} title="Ready to send?" sub="Our team reviews every new store, usually within 1–2 working days." />
          <ul className="panel divide-y divide-[var(--line)]">
            {STEPS.slice(0, 5).map((s) => (
              <li key={s.id} className="flex items-center gap-4 px-5 py-4">
                <span className={cn("grid size-8 place-items-center rounded-full", done[s.id] ? "bg-leaf text-paper" : "bg-paper-2 text-mute")}>
                  <Icon name={done[s.id] ? "check" : "alert"} size={15} />
                </span>
                <span className="flex-1 font-semibold">{s.label}</span>
                <button className="t-link text-[13px]" onClick={() => setStep(s.id)}>{done[s.id] ? "Edit" : "Finish"}</button>
              </li>
            ))}
          </ul>
          <button
            className="btn btn-accent btn-lg mt-8 w-full"
            disabled={sb.isLoading || !STEPS.slice(0, 5).every((s) => s.id === "brand" || done[s.id])}
            onClick={async () => {
              setError(null);
              try {
                await persist();
                await submit(store.id).unwrap();
                toast.success("Submitted for review");
                router.refresh();
              } catch (e) {
                setError(normalizeApiError(e as never).message);
              }
            }}
          >
            {sb.isLoading ? <Spinner size={16} /> : <>Submit for review <Icon name="arrowRight" size={18} /></>}
          </button>
        </>
      )}

      {error && <Notice tone="error" className="mt-6">{error}</Notice>}
      {dialog}
      {nav}
    </WizardFrame>
  );
}

export function VendorOnboardingFlow() {
  const { user, isReady, isSessionLoading, isVendor } = useVendorGuard();
  const params = useSearchParams();
  const { data: stores = [], isLoading, refetch } = useGetMyStoresQuery(user?.id ?? "", { skip: !isReady || !isVendor });
  const [createdId, setCreatedId] = useState<string | null>(null);
  const wantNew = params.get("new") === "1";

  const target = useMemo(() => {
    const list = stores as OnboardingRestaurant[];
    const byParam = list.find((s) => s.id === (createdId ?? params.get("store")));
    if (byParam) return byParam;
    if (wantNew) return null;
    return list.find((s) => !s.onboardingStatus || ["draft", "requires_correction"].includes(s.onboardingStatus)) ?? list[0] ?? null;
  }, [stores, createdId, params, wantNew]);

  useEffect(() => {
    if (createdId) void refetch();
  }, [createdId, refetch]);

  if (isSessionLoading || !isReady || isLoading) return <PortalLoading />;
  if (!isVendor) return <JoinPortal accent="vendor" />;
  if (!target) return <CreateStore ownerId={user!.id} onCreated={setCreatedId} />;
  if (target.onboardingStatus && !["draft", "requires_correction"].includes(target.onboardingStatus)) return <StatusView store={target} />;
  return <Wizard key={target.id} store={target} />;
}
