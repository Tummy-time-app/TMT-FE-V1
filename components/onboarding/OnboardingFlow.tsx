"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useCheckCoverageMutation, useCreateAddressMutation, type CoverageResult } from "@/features/discovery/discoveryApi";
import { cuisineOptions, dietaryOptions } from "@/lib/foodPreferences";
import { emptyProfile, useProfile, type DeliveryAddress, type OnboardingDraft } from "@/lib/ProfileContext";
import { toggleValue } from "@/lib/utils/array";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Logo } from "@/components/ds/Layout";
import { Spinner } from "@/components/ds/Feedback";
import { Notice, TextInput } from "@/components/ds/Form";
import { CoverageVerdict } from "@/components/discovery/CoverageVerdict";

const LocationPickerMap = dynamic(() => import("@/components/maps/LocationPickerMap").then((m) => m.LocationPickerMap), {
  ssr: false,
  loading: () => <div className="skel h-[280px] rounded-[18px]" />,
});

type Step = 0 | 1 | 2 | 3;
const TITLES = ["About you", "Where to deliver", "How you eat"];

function Frame({ step, onBack, aside, children }: { step: Step; onBack?: () => void; aside: ReactNode; children: ReactNode }) {
  return (
    <div className="page-enter grid min-h-screen lg:grid-cols-[1fr_minmax(420px,40%)]">
      <div className="flex flex-col px-5 py-6 sm:px-12">
        <header className="flex items-center justify-between">
          <Logo />
          {step < 3 && <span className="t-num text-[13px] text-mute">{step + 1} / 3</span>}
        </header>
        {step < 3 && (
          <div className="mt-6 flex gap-1.5">
            {TITLES.map((t, i) => (
              <div key={t} className="flex-1">
                <div className={cn("h-1 rounded-full transition-colors duration-500", i <= step ? "bg-ink" : "bg-paper-3")} />
                <p className={cn("mt-2 hidden text-[12px] font-semibold sm:block", i === step ? "text-ink" : "text-mute-2")}>{t}</p>
              </div>
            ))}
          </div>
        )}
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center py-10">
          {onBack && (
            <button onClick={onBack} className="mb-6 inline-flex items-center gap-1.5 self-start text-[13px] font-semibold text-mute hover:text-ink">
              <Icon name="arrowLeft" size={15} /> Back
            </button>
          )}
          {children}
        </main>
      </div>
      <aside className="grain relative hidden overflow-hidden bg-ink text-paper lg:block">{aside}</aside>
    </div>
  );
}

function Art({ big, line }: { big: ReactNode; line: string }) {
  return (
    <div className="flex h-full flex-col justify-end p-12">
      <div className="pointer-events-none absolute -right-20 top-20 size-[420px] rounded-full bg-pepper/40 blur-[100px]" />
      <p className="t-display relative text-[clamp(56px,6vw,104px)]">{big}</p>
      <p className="relative mt-4 max-w-sm text-[16px] text-paper/60">{line}</p>
    </div>
  );
}

export function OnboardingFlow() {
  const router = useRouter();
  const { user, isAuthenticated, isSessionLoading } = useAuth();
  const { completeOnboarding } = useProfile();
  const [step, setStep] = useState<Step>(0);
  const [d, setD] = useState<OnboardingDraft>(emptyProfile);
  const [verdict, setVerdict] = useState<CoverageResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [check, { isLoading: checking }] = useCheckCoverageMutation();
  const [createAddress, { isLoading: saving }] = useCreateAddressMutation();

  useEffect(() => {
    if (!isSessionLoading && !isAuthenticated) router.replace("/login?redirect=/onboarding");
  }, [isSessionLoading, isAuthenticated, router]);

  const [seededFor, setSeededFor] = useState<string | null>(null);
  if (user && seededFor !== user.id) {
    setSeededFor(user.id);
    const [firstName = "", ...rest] = user.name.trim().split(/\s+/);
    setD((p) => ({ ...p, firstName: p.firstName || firstName, lastName: p.lastName || rest.join(" "), phone: p.phone || user.phone || "" }));
  }

  const set = (p: Partial<OnboardingDraft>) => setD((x) => ({ ...x, ...p }));
  const setAddr = (p: Partial<DeliveryAddress>) => setD((x) => ({ ...x, address: { ...x.address, ...p } }));

  if (isSessionLoading || !isAuthenticated) return <div className="grid min-h-screen place-items-center"><Spinner size={28} /></div>;

  const finish = (final: OnboardingDraft) => {
    completeOnboarding(final);
    setD(final);
    setStep(3);
  };

  const nextFromAddress = async () => {
    setError(null);
    if (d.address.line1.trim().length < 4) return setError("Add a street address so riders can find you.");
    // Save to the account too, so checkout and other devices see it. Not fatal if it fails.
    try {
      await createAddress({
        label: d.address.label,
        address: [d.address.line1, d.address.city].filter(Boolean).join(", "),
        phone: d.phone || null,
        latitude: d.address.lat ?? null,
        longitude: d.address.lng ?? null,
        isDefault: true,
      }).unwrap();
    } catch {
      /* kept locally */
    }
    setStep(2);
  };

  if (step === 3) {
    return (
      <Frame step={3} aside={<Art big={<>Table’s <span className="t-serif text-palm">set.</span></>} line="Your first order earns cashback and points." />}>
        <span className="stamp rotate-[-4deg] self-start text-leaf">All set</span>
        <h1 className="t-display mt-6 text-[clamp(48px,7vw,84px)]">Welcome, {d.firstName || "friend"}.</h1>
        <p className="mt-3 text-[16px] text-mute">
          We’ll bring things to <b className="text-ink">{d.address.line1 || "your address"}</b>.
          {d.favoriteCuisines.length > 0 && <> {d.favoriteCuisines.slice(0, 2).join(" and ")} kitchens will show up first.</>}
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <button className="btn btn-primary btn-lg" onClick={() => router.push("/vendors/restaurants")}>Find food <Icon name="arrowRight" size={18} /></button>
          <Link href="/profile" className="btn btn-ghost btn-lg">View profile</Link>
        </div>
      </Frame>
    );
  }

  return (
    <Frame
      step={step}
      onBack={step > 0 ? () => setStep((s) => (s - 1) as Step) : undefined}
      aside={
        step === 0 ? (
          <Art big={<>Hello<span className="text-pepper">.</span></>} line="Three quick steps and the city’s kitchens are yours." />
        ) : step === 1 ? (
          <Art big={<>Where’s <span className="t-serif text-palm">home?</span></>} line="Drop a pin and we’ll tell you right away whether we deliver there." />
        ) : (
          <Art big={<>Jollof or <span className="t-serif text-palm">pasta?</span></>} line="No wrong answers. This just decides what you see first." />
        )
      }
    >
      {step === 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!d.firstName.trim()) return setError("What should we call you?");
            setError(null);
            setStep(1);
          }}
          className="space-y-4"
        >
          <h1 className="t-display text-[clamp(40px,5vw,60px)]">Let’s get you set up.</h1>
          <div className="grid grid-cols-2 gap-3 pt-4">
            <TextInput label="First name" value={d.firstName} onChange={(e) => set({ firstName: e.target.value })} autoFocus />
            <TextInput label="Last name" value={d.lastName} onChange={(e) => set({ lastName: e.target.value })} />
          </div>
          <TextInput label="Phone for riders" icon="phone" type="tel" value={d.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="0803 000 0000" />
          <TextInput label="Birthday (optional)" type="date" value={d.dateOfBirth} onChange={(e) => set({ dateOfBirth: e.target.value })} />
          {error && <Notice tone="error">{error}</Notice>}
          <button className="btn btn-primary btn-lg btn-block !mt-8">Continue</button>
        </form>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <h1 className="t-display text-[clamp(36px,4.5vw,56px)]">Where should we deliver?</h1>
          <div className="segmented w-full">
            {(["Home", "Work", "Other"] as const).map((l) => (
              <button key={l} className="flex-1" data-active={d.address.label === l || undefined} onClick={() => setAddr({ label: l })}>{l}</button>
            ))}
          </div>
          <LocationPickerMap
            value={d.address.lat != null && d.address.lng != null ? { lat: d.address.lat, lng: d.address.lng } : null}
            onChange={async (pos) => {
              setAddr({ lat: pos.lat, lng: pos.lng });
              try {
                setVerdict(await check({ latitude: pos.lat, longitude: pos.lng }).unwrap());
              } catch {
                setVerdict(null);
              }
            }}
            onAddressResolved={(a) => setAddr({ line1: d.address.line1 || a.line1, city: d.address.city || a.city })}
          />
          {checking && <p className="flex items-center gap-2 text-[13px] text-mute"><Spinner size={14} /> Checking coverage…</p>}
          {verdict && <CoverageVerdict result={verdict} address={d.address.line1} lat={d.address.lat} lng={d.address.lng} />}
          <div className="grid grid-cols-[1.6fr_1fr] gap-3">
            <TextInput label="Street address" icon="pin" value={d.address.line1} onChange={(e) => setAddr({ line1: e.target.value })} placeholder="12 Admiralty Way" />
            <TextInput label="City" value={d.address.city} onChange={(e) => setAddr({ city: e.target.value })} placeholder="Lagos" />
          </div>
          {error && <Notice tone="error">{error}</Notice>}
          <button className="btn btn-primary btn-lg btn-block !mt-6" disabled={saving} onClick={nextFromAddress}>
            {saving ? <Spinner size={16} /> : "Continue"}
          </button>
        </div>
      )}

      {step === 2 && (
        <div>
          <h1 className="t-display text-[clamp(36px,4.5vw,56px)]">How do you eat?</h1>
          <p className="field-label mb-3 mt-8">Dietary needs</p>
          <div className="flex flex-wrap gap-2">
            {dietaryOptions.map((o) => (
              <button key={o} className="chip" data-active={d.dietaryPreferences.includes(o) || undefined} onClick={() => set({ dietaryPreferences: toggleValue(d.dietaryPreferences, o) })}>{o}</button>
            ))}
          </div>
          <p className="field-label mb-3 mt-8">Cuisines you love</p>
          <div className="flex flex-wrap gap-2">
            {cuisineOptions.map((o) => (
              <button key={o} className="chip" data-active={d.favoriteCuisines.includes(o) || undefined} onClick={() => set({ favoriteCuisines: toggleValue(d.favoriteCuisines, o) })}>{o}</button>
            ))}
          </div>
          <div className="mt-10 flex gap-3">
            <button className="btn btn-ghost btn-lg" onClick={() => finish({ ...d, dietaryPreferences: [], favoriteCuisines: [] })}>Skip</button>
            <button className="btn btn-primary btn-lg flex-1" onClick={() => finish(d)}>Finish</button>
          </div>
        </div>
      )}
    </Frame>
  );
}
