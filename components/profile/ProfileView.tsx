"use client";

import Link from "next/link";
import { useState } from "react";
import type { User } from "@/features/auth/types";
import { useGetWalletQuery, useGetLoyaltyBalanceQuery } from "@/features/rewards/rewardsApi";
import { useListOrdersQuery } from "@/features/orders/ordersApi";
import { cuisineOptions, dietaryOptions } from "@/lib/foodPreferences";
import { useProfile, type UserProfile } from "@/lib/ProfileContext";
import { naira, num } from "@/lib/format";
import { toggleValue } from "@/lib/utils/array";
import { Icon } from "@/components/ds/Icon";
import { TextInput } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { AccountFrame, Section } from "@/components/account/AccountFrame";

function Body({ user }: { user: User }) {
  const { profile, isHydrated, updateProfile } = useProfile();
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [dirty, setDirty] = useState(false);
  const toast = useToast();
  const wallet = useGetWalletQuery(user.id);
  const pts = useGetLoyaltyBalanceQuery(user.id);
  const orders = useListOrdersQuery({ customerId: user.id });

  const [seen, setSeen] = useState(profile);
  if (seen !== profile) {
    setSeen(profile);
    if (!dirty) setDraft(profile);
  }

  const patch = (p: Partial<UserProfile>) => {
    setDraft((d) => ({ ...d, ...p }));
    setDirty(true);
  };
  const [first, ...rest] = user.name.split(" ");
  const delivered = (orders.data ?? []).filter((o) => o.status === "delivered").length;

  return (
    <div className="space-y-6">
      <div className="grain relative overflow-hidden rounded-[28px] bg-ink p-7 text-paper sm:p-9">
        <div className="pointer-events-none absolute -bottom-24 -right-10 size-72 rounded-full bg-pepper/25 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="t-eyebrow !text-paper/50">Member</p>
            <p className="t-display mt-2 text-[clamp(36px,5vw,60px)]">{draft.firstName || first} {draft.lastName || rest.join(" ")}</p>
            <p className="mt-1 text-paper/60">{user.email}{user.phone ? ` · ${user.phone}` : ""}</p>
          </div>
          <div className="grid grid-cols-3 gap-6 text-right">
            {[
              { k: "Orders", v: orders.data ? String(delivered) : "—" },
              { k: "Wallet", v: wallet.data ? naira(Number(wallet.data.balance)) : "—" },
              { k: "Points", v: pts.data ? num(pts.data.balance) : "—" },
            ].map((s) => (
              <div key={s.k}>
                <p className="t-num text-[24px] font-semibold">{s.v}</p>
                <p className="text-[12px] text-paper/50">{s.k}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Section title="Personal details" description="Used on your orders and receipts. Stored on this device.">
        {!isHydrated ? (
          <div className="skel h-40" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="First name" value={draft.firstName} placeholder={first} onChange={(e) => patch({ firstName: e.target.value })} />
            <TextInput label="Last name" value={draft.lastName} placeholder={rest.join(" ")} onChange={(e) => patch({ lastName: e.target.value })} />
            <TextInput label="Phone for riders" icon="phone" value={draft.phone} placeholder="0803 000 0000" onChange={(e) => patch({ phone: e.target.value })} />
            <TextInput label="Birthday" type="date" value={draft.dateOfBirth} onChange={(e) => patch({ dateOfBirth: e.target.value })} hint="We’ll send you something nice." />
          </div>
        )}
        <div className="mt-5 flex items-center gap-3 border-t hairline pt-5 text-[13.5px] text-mute">
          <Icon name="mail" size={16} /> Changing your sign-in email or phone?
          <Link href="/profile/security" className="t-link font-semibold text-ink">Do it securely</Link>
        </div>
      </Section>

      <Section title="How you eat" description="We use this to order what you see first.">
        <p className="field-label mb-2">Dietary needs</p>
        <div className="flex flex-wrap gap-2">
          {dietaryOptions.map((o) => (
            <button key={o} className="chip" data-active={draft.dietaryPreferences.includes(o) || undefined} onClick={() => patch({ dietaryPreferences: toggleValue(draft.dietaryPreferences, o) })}>
              {o}
            </button>
          ))}
        </div>
        <p className="field-label mb-2 mt-6">Favourite cuisines</p>
        <div className="flex flex-wrap gap-2">
          {cuisineOptions.map((o) => (
            <button key={o} className="chip" data-active={draft.favoriteCuisines.includes(o) || undefined} onClick={() => patch({ favoriteCuisines: toggleValue(draft.favoriteCuisines, o) })}>
              {o}
            </button>
          ))}
        </div>
      </Section>

      <div className={`sticky bottom-4 z-20 transition-all duration-300 ${dirty ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}>
        <div className="mx-auto flex max-w-md items-center gap-3 rounded-full bg-ink p-2 pl-5 text-paper shadow-2xl">
          <span className="flex-1 text-[14px]">Unsaved changes</span>
          <button className="btn btn-sm !text-paper/70 hover:!text-paper" onClick={() => { setDraft(profile); setDirty(false); }}>Discard</button>
          <button className="btn btn-accent btn-sm" onClick={() => { updateProfile({ ...draft, onboardingCompleted: true }); setDirty(false); toast.success("Profile saved"); }}>Save</button>
        </div>
      </div>
    </div>
  );
}

export function ProfileView() {
  return (
    <AccountFrame eyebrow="Account" title={<>Profile<span className="text-pepper">.</span></>}>
      {(u) => <Body user={u} />}
    </AccountFrame>
  );
}
