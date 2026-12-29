"use client";

import Link from "next/link";
import { useState } from "react";
import { useUpdateRiderProfileMutation } from "@/features/rider/riderProfileApi";
import { useGetRiderOnboardingQuery, useSaveRiderOnboardingDraftMutation, useVerifyRiderBankMutation } from "@/features/rider/riderOnboardingApi";
import type { VehicleType } from "@/features/rider/types";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner, Stamp } from "@/components/ds/Feedback";
import { TextInput } from "@/components/ds/Form";
import { Avatar } from "@/components/ds/Layout";
import { PayoutAccount } from "@/components/account/PayoutAccount";
import { StateSelect } from "@/components/ds/StateSelect";
import { useToast } from "@/components/ds/Toast";
import { useRiderGuard } from "./useRiderGuard";

export const VEHICLES: { v: VehicleType; label: string; icon: IconName }[] = [
  { v: "bicycle", label: "Bicycle", icon: "bike" },
  { v: "motorcycle", label: "Motorcycle", icon: "zap" },
  { v: "car", label: "Car", icon: "navigation" },
  { v: "van", label: "Van", icon: "box" },
];

function Payouts() {
  const { data: o, isError, refetch } = useGetRiderOnboardingQuery();
  const [save] = useSaveRiderOnboardingDraftMutation();
  const [verify] = useVerifyRiderBankMutation();
  if (isError) return <ErrorState message="We couldn’t load your bank account." onRetry={refetch} />;
  if (!o) return <div className="skel h-20 rounded-[18px]" />;
  return (
    <PayoutAccount
      {...o}
      onSave={(bank) => save(bank).unwrap()}
      onVerify={() => verify().unwrap()}
    />
  );
}

export function RiderProfileView() {
  const { user, isAdmin, riderProfile: p } = useRiderGuard();
  const toast = useToast();
  const [update, { isLoading }] = useUpdateRiderProfileMutation();
  const [vehicle, setVehicle] = useState<VehicleType>("motorcycle");
  const [plate, setPlate] = useState("");
  const [state, setState] = useState("");
  const [seen, setSeen] = useState<typeof p>(undefined);
  if (p && p !== seen) {
    setSeen(p);
    setVehicle(p.vehicleType);
    setPlate(p.plateNumber ?? "");
    setState(p.state ?? "");
  }
  if (isAdmin) return <Empty icon="user" title="No rider profile" body="Admin accounts don’t have one. Manage riders from the admin console." action={<Link href="/admin/riders" className="btn btn-primary">Open riders</Link>} />;
  if (!p || !user) return <div className="skel h-96 rounded-[24px]" />;
  const dirty = vehicle !== p.vehicleType || plate !== (p.plateNumber ?? "") || state !== (p.state ?? "");

  return (
    <div className="max-w-3xl space-y-6">
      <div className="panel-ink grain relative flex items-center gap-5 overflow-hidden p-7">
        <Avatar name={user.name} size={72} tone="accent" />
        <div className="flex-1">
          <p className="font-display text-[28px] font-bold">{user.name}</p>
          <p className="text-paper/60">{user.email}{user.phone ? `, ${user.phone}` : ""}</p>
        </div>
        <div className="text-right">
          <p className="t-num text-[36px] font-semibold leading-none">{Number(p.rating).toFixed(1)}</p>
          <p className="text-[12px] text-paper/50">rating</p>
        </div>
      </div>
      <section className="panel p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[22px]">Vehicle and area</h2>
          <Stamp status={p.verificationStatus}>{p.verificationStatus}</Stamp>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {VEHICLES.map((v) => (
            <button key={v.v} onClick={() => setVehicle(v.v)} className={cn("flex flex-col items-center gap-2 rounded-[16px] border p-4 text-[13.5px] font-semibold transition-all", vehicle === v.v ? "border-ink bg-ink text-paper" : "hairline bg-chalk hover:border-ink")}>
              <Icon name={v.icon} size={22} /> {v.label}
            </button>
          ))}
        </div>
        {vehicle !== "bicycle" && <TextInput label="Plate number" wrapperClassName="mt-4 max-w-xs" className="t-num uppercase" value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} placeholder="LAG 123 XY" />}
        <div className="mt-4 max-w-xs"><StateSelect label="State you ride in" value={state} onChange={setState} /></div>
        <p className="mt-2 text-[13px] text-mute">You’ll only be offered deliveries in this state.</p>
        <button
          className="btn btn-accent mt-5"
          disabled={!dirty || isLoading}
          onClick={async () => {
            try {
              await update({ userId: user.id, vehicleType: vehicle, plateNumber: plate || undefined, state: state || undefined }).unwrap();
              toast.success("Changes saved");
            } catch (e) {
              toast.error("Couldn’t save", normalizeApiError(e as never).message);
            }
          }}
        >
          {isLoading ? <Spinner size={14} /> : "Save changes"}
        </button>
      </section>
      <section className="panel p-6">
        <h2 className="mb-4 text-[22px]">Payout account</h2>
        <Payouts />
      </section>
      <section className="panel flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="text-[20px]">Documents</h2>
          <p className="text-[14px] text-mute">ID and emergency contact from your application.</p>
        </div>
        <Link href="/rider/onboarding" className="btn btn-ghost">Review application</Link>
      </section>
    </div>
  );
}
