"use client";

import Link from "next/link";
import { useState } from "react";
import {
  NIGERIAN_BANKS,
  useGetRiderOnboardingQuery,
  useSaveRiderOnboardingDraftMutation,
  useSubmitRiderOnboardingMutation,
  useVerifyRiderBankMutation,
  type EmploymentType,
  type RiderOnboarding,
  type VehicleType,
} from "@/features/rider/riderOnboardingApi";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { ErrorState, Spinner } from "@/components/ds/Feedback";
import { Notice, Select, TextInput } from "@/components/ds/Form";
import { ImageField } from "@/components/ds/ImageField";
import { StateSelect } from "@/components/ds/StateSelect";
import { useToast } from "@/components/ds/Toast";
import { useBankCode } from "@/components/account/BankCode";
import { JoinPortal } from "@/components/shell/JoinPortal";
import { PortalLoading } from "@/components/shell/PortalShell";
import { StepHeader, WizardFrame } from "@/components/shell/WizardFrame";
import { VEHICLES } from "./RiderProfileView";
import { useRiderGuard } from "./useRiderGuard";

const STEPS = [
  { id: "vehicle", label: "Vehicle" },
  { id: "work", label: "How you’ll work" },
  { id: "identity", label: "Identity" },
  { id: "emergency", label: "Emergency contact" },
  { id: "payouts", label: "Payouts" },
  { id: "review", label: "Submit" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

const ID_TYPES = ["NIN", "Driver’s licence", "International passport", "Voter’s card"];

function Status({ o }: { o: RiderOnboarding }) {
  const map: Record<string, { t: string; b: string; tone: string }> = {
    submitted: { t: "Application in.", b: "We review rider applications within 1–2 working days.", tone: "bg-ink text-paper" },
    under_review: { t: "Being reviewed.", b: "Someone is checking your documents now.", tone: "bg-ink text-paper" },
    approved: { t: "You’re approved.", b: "Go online and start taking jobs.", tone: "bg-leaf text-paper" },
    rejected: { t: "Not approved.", b: "We couldn’t approve this application. Contact rider support.", tone: "bg-pepper text-paper" },
    suspended: { t: "Account suspended.", b: "Contact rider support to resolve this.", tone: "bg-pepper text-paper" },
  };
  const v = map[o.onboardingStatus] ?? map.submitted;
  return (
    <div data-accent="rider" className="grid min-h-screen place-items-center bg-paper px-5">
      <div className="w-full max-w-xl">
        <div className={cn("grain relative overflow-hidden rounded-[32px] p-10", v.tone)}>
          <span className="stamp rotate-[-4deg] !border-current !text-current">{o.onboardingStatus.replace(/_/g, " ")}</span>
          <h1 className="t-display mt-8 text-[clamp(44px,6vw,68px)]">{v.t}</h1>
          <p className="mt-3 text-[16px] opacity-80">{v.b}</p>
        </div>
        <div className="mt-6 flex gap-2">
          {o.onboardingStatus === "approved" ? <Link href="/rider" className="btn btn-accent btn-lg">Open rider app <Icon name="arrowRight" size={18} /></Link> : <Link href="/" className="btn btn-ghost btn-lg">Back to TummyTime</Link>}
        </div>
      </div>
    </div>
  );
}

function Wizard({ o }: { o: RiderOnboarding }) {
  const toast = useToast();
  const [save, sv] = useSaveRiderOnboardingDraftMutation();
  const [verify, vb] = useVerifyRiderBankMutation();
  const { withBankCode, dialog } = useBankCode();
  const [submit, sb] = useSubmitRiderOnboardingMutation();
  const notes = o.correctionNotes ?? {};
  const docs = o.identityDocs ?? {};
  const [step, setStep] = useState<StepId>("vehicle");
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    vehicleType: o.vehicleType ?? ("motorcycle" as VehicleType),
    plateNumber: o.plateNumber ?? "",
    state: o.state ?? "",
    employmentType: (o.employmentType ?? "independent") as EmploymentType,
    idType: docs.idType ?? ID_TYPES[0],
    idNumber: docs.idNumber ?? "",
    idImage: docs.idImage ?? "",
    selfie: docs.selfie ?? "",
    emergencyContactName: o.emergencyContactName ?? "",
    emergencyContactPhone: o.emergencyContactPhone ?? "",
    bankCode: o.bankCode ?? "",
    bankAccountNumber: o.bankAccountNumber ?? "",
  });
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const i = STEPS.findIndex((s) => s.id === step);
  const done: Record<StepId, boolean> = {
    vehicle: !!f.vehicleType && (f.vehicleType === "bicycle" || !!f.plateNumber),
    work: !!f.employmentType && !!f.state,
    identity: !!f.idNumber,
    emergency: !!f.emergencyContactName && !!f.emergencyContactPhone,
    payouts: o.bankVerified,
    review: false,
  };

  const persist = () => withBankCode({ bankCode: f.bankCode, bankAccountNumber: f.bankAccountNumber }, saveDraft);

  const saveDraft = (bankChangeToken?: string) =>
    save({
      vehicleType: f.vehicleType,
      plateNumber: f.plateNumber || null,
      state: f.state || undefined,
      employmentType: f.employmentType,
      identityDocs: Object.fromEntries(Object.entries({ idType: f.idType, idNumber: f.idNumber, idImage: f.idImage, selfie: f.selfie }).filter(([, v]) => v)),
      emergencyContactName: f.emergencyContactName || null,
      emergencyContactPhone: f.emergencyContactPhone || null,
      bankCode: f.bankCode || null,
      bankAccountNumber: f.bankAccountNumber || null,
      bankChangeToken,
    }).unwrap();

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

  return (
    <WizardFrame
      accent="rider"
      title={<>Ride with <span className="t-serif text-[var(--accent)]">us.</span></>}
      steps={STEPS.map((s) => ({ ...s, done: done[s.id], flagged: Object.keys(notes).some((k) => k.toLowerCase().includes(s.id === "identity" ? "identity" : s.id === "payouts" ? "bank" : s.id === "work" ? "state" : s.id)) }))}
      current={step}
      onStep={(id) => setStep(id as StepId)}
      exit={{ href: "/", label: "Save & exit" }}
    >
      {Object.keys(notes).length > 0 && (
        <Notice tone="warn" title="Please fix the following" className="mb-8">
          <ul className="mt-1 list-disc pl-4">{Object.entries(notes).map(([k, v]) => <li key={k}><b>{k}</b>: {v}</li>)}</ul>
        </Notice>
      )}

      {step === "vehicle" && (
        <>
          <StepHeader n={1} title="What do you ride?" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {VEHICLES.map((v) => (
              <button key={v.v} onClick={() => set({ vehicleType: v.v })} className={cn("flex aspect-square flex-col items-center justify-center gap-3 rounded-[20px] border text-[15px] font-semibold transition-all", f.vehicleType === v.v ? "border-ink bg-ink text-paper" : "hairline bg-chalk hover:border-ink")}>
                <Icon name={v.icon} size={30} /> {v.label}
              </button>
            ))}
          </div>
          {f.vehicleType !== "bicycle" && <TextInput label="Plate number" wrapperClassName="mt-6 max-w-xs" className="t-num uppercase" value={f.plateNumber} onChange={(e) => set({ plateNumber: e.target.value.toUpperCase() })} placeholder="LAG 123 XY" />}
        </>
      )}

      {step === "work" && (
        <>
          <StepHeader n={2} title="Where and how will you work?" />
          <div className="mb-6 max-w-xs"><StateSelect label="State you’ll ride in" value={f.state} onChange={(state) => set({ state })} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              { v: "independent", t: "Independent", b: "Your own bike, your own hours. Paid per delivery." },
              { v: "company_supported", t: "Fleet-supported", b: "You ride for a logistics partner that works with TummyTime." },
            ] as const).map((x) => (
              <button key={x.v} onClick={() => set({ employmentType: x.v })} className={cn("rounded-[20px] border p-6 text-left transition-all", f.employmentType === x.v ? "border-ink bg-ink text-paper" : "hairline bg-chalk hover:border-ink")}>
                <p className="font-display text-[22px] font-bold">{x.t}</p>
                <p className="mt-2 text-[14px] opacity-70">{x.b}</p>
              </button>
            ))}
          </div>
        </>
      )}

      {step === "identity" && (
        <>
          <StepHeader n={3} title="Confirm who you are." sub="Customers trust riders who’ve been verified. Only our team sees this." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="ID type" value={f.idType} onChange={(e) => set({ idType: e.target.value })}>{ID_TYPES.map((t) => <option key={t}>{t}</option>)}</Select>
            <TextInput label="ID number" className="t-num" value={f.idNumber} onChange={(e) => set({ idNumber: e.target.value })} />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <ImageField label="Photo of the ID" folder="verification-docs" aspect="aspect-[4/3]" value={f.idImage} onChange={(u) => set({ idImage: u })} />
            <ImageField label="Clear selfie" folder="verification-docs" aspect="aspect-[4/3]" value={f.selfie} onChange={(u) => set({ selfie: u })} />
          </div>
        </>
      )}

      {step === "emergency" && (
        <>
          <StepHeader n={4} title="Who should we call in an emergency?" />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Full name" value={f.emergencyContactName} onChange={(e) => set({ emergencyContactName: e.target.value })} />
            <TextInput label="Phone" icon="phone" value={f.emergencyContactPhone} onChange={(e) => set({ emergencyContactPhone: e.target.value })} />
          </div>
        </>
      )}

      {step === "payouts" && (
        <>
          <StepHeader n={5} title="Where do your earnings go?" sub="Use an account in your own name. We check it with your bank." />
          <div className="space-y-4">
            <Select label="Bank" value={f.bankCode} onChange={(e) => set({ bankCode: e.target.value })}>
              <option value="">Choose your bank</option>
              {NIGERIAN_BANKS.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
            </Select>
            <TextInput label="Account number" className="t-num tracking-[0.2em]" inputMode="numeric" maxLength={10} value={f.bankAccountNumber} onChange={(e) => set({ bankAccountNumber: e.target.value.replace(/\D/g, "") })} />
            {o.bankVerified && o.bankCode === f.bankCode && o.bankAccountNumber === f.bankAccountNumber ? (
              <div className="flex items-center gap-3 rounded-[16px] bg-leaf p-4 text-paper"><Icon name="check" size={20} /><div><p className="text-[12px] opacity-70">Verified</p><p className="font-semibold">{o.bankAccountName}</p></div></div>
            ) : (
              <button
                className="btn btn-primary"
                disabled={!f.bankCode || f.bankAccountNumber.length !== 10 || vb.isLoading}
                onClick={async () => {
                  setError(null);
                  try {
                    await persist();
                    await verify().unwrap();
                    toast.success("Bank account verified");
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
          <StepHeader n={6} title="All set to submit?" />
          <ul className="panel divide-y divide-[var(--line)]">
            {STEPS.slice(0, 5).map((s) => (
              <li key={s.id} className="flex items-center gap-4 px-5 py-4">
                <span className={cn("grid size-8 place-items-center rounded-full", done[s.id] ? "bg-leaf text-paper" : "bg-paper-2 text-mute")}><Icon name={done[s.id] ? "check" : "alert"} size={15} /></span>
                <span className="flex-1 font-semibold">{s.label}</span>
                <button className="t-link text-[13px]" onClick={() => setStep(s.id)}>{done[s.id] ? "Edit" : "Finish"}</button>
              </li>
            ))}
          </ul>
          <button
            className="btn btn-accent btn-lg mt-8 w-full"
            disabled={sb.isLoading || !STEPS.slice(0, 5).every((s) => done[s.id])}
            onClick={async () => {
              setError(null);
              try {
                await persist();
                await submit().unwrap();
                toast.success("Application submitted");
              } catch (e) {
                setError(normalizeApiError(e as never).message);
              }
            }}
          >
            {sb.isLoading ? <Spinner size={16} /> : "Submit application"}
          </button>
        </>
      )}

      {error && <Notice tone="error" className="mt-6">{error}</Notice>}
      {dialog}
      <div className="mt-10 flex items-center gap-3 border-t hairline pt-6">
        {i > 0 && <button className="btn btn-ghost btn-lg" onClick={() => setStep(STEPS[i - 1].id)}>Back</button>}
        <span className="flex-1 text-[12.5px] text-mute">{sv.isLoading ? "Saving…" : "Progress saves as you go."}</span>
        {step !== "review" && <button className="btn btn-accent btn-lg" disabled={sv.isLoading} onClick={next}>{sv.isLoading ? <Spinner size={16} /> : <>Continue <Icon name="arrowRight" size={18} /></>}</button>}
      </div>
    </WizardFrame>
  );
}

export function RiderOnboardingFlow() {
  const { isReady, isSessionLoading, isRider, isAdmin } = useRiderGuard();
  const { data, isLoading, isError, error, refetch } = useGetRiderOnboardingQuery(undefined, { skip: !isReady || !isRider || isAdmin });
  if (isSessionLoading || !isReady || isLoading) return <PortalLoading />;
  if (!isRider || isAdmin) return <JoinPortal accent="rider" />;
  if (isError || !data)
    return (
      <div data-accent="rider" className="grid min-h-screen place-items-center bg-paper px-6">
        <div className="max-w-md"><ErrorState title="Couldn’t load your application" message={normalizeApiError(error as never).message} onRetry={refetch} /></div>
      </div>
    );
  if (!["draft", "requires_correction"].includes(data.onboardingStatus)) return <Status o={data} />;
  return <Wizard o={data} />;
}
