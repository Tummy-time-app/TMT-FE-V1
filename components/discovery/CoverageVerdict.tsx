"use client";

import { useState } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useJoinWaitlistMutation, type CoverageResult } from "@/features/discovery/discoveryApi";
import { Icon } from "@/components/ds/Icon";
import { useToast } from "@/components/ds/Toast";
import { naira } from "@/lib/format";
import { cn } from "@/lib/utils/cn";
import { getErrorMessage } from "@/lib/utils/apiError";

/**
 * Renders the 4-state coverage result (inside / outside /
 * temporarily_unavailable / unsupported) and, when we don't deliver yet,
 * a one-field waitlist signup so the answer is never a dead end.
 */
export function CoverageVerdict({ result, address, lat, lng }: { result: CoverageResult; address?: string; lat?: number; lng?: number }) {
  const { user } = useAuth();
  const toast = useToast();
  const [contact, setContact] = useState(user?.email ?? "");
  const [joined, setJoined] = useState(false);
  const [join, { isLoading }] = useJoinWaitlistMutation();

  const tone = {
    inside: { bg: "bg-leaf text-paper", icon: "check" as const, label: "We deliver here" },
    temporarily_unavailable: { bg: "bg-palm text-ink", icon: "clock" as const, label: "Paused for now" },
    outside: { bg: "bg-ink text-paper", icon: "pin" as const, label: "Not here yet" },
    unsupported: { bg: "bg-paper-2 text-ink", icon: "alert" as const, label: "Can't read that spot" },
  }[result.status];

  const submit = async () => {
    if (!address || address.length < 3) {
      toast.error("Add an address first", "Drop a pin or pick a saved place.");
      return;
    }
    try {
      await join({
        userId: user?.id ?? null,
        email: contact.includes("@") ? contact : null,
        phone: contact && !contact.includes("@") ? contact : null,
        address,
        latitude: lat ?? null,
        longitude: lng ?? null,
        city: result.zone?.city ?? null,
      }).unwrap();
      setJoined(true);
    } catch (e) {
      toast.error("Couldn't join the waitlist", getErrorMessage(e as never));
    }
  };

  return (
    <div className={cn("grain overflow-hidden rounded-[18px] p-4", tone.bg)} style={{ animation: "rise .5s var(--ease-out-expo) both" }}>
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15">
          <Icon name={tone.icon} size={17} strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[18px] font-bold leading-tight">{tone.label}</p>
          <p className="mt-1 text-[13.5px] opacity-80">{result.message}</p>
          {result.status === "inside" && result.zone && (
            <div className="t-num mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] opacity-85">
              {result.pricing && <span>Delivery from {naira(result.pricing.baseFee)}</span>}
              <span>Service {naira(result.zone.serviceFee)}</span>
              {Number(result.zone.minimumOrder) > 0 && <span>Min. {naira(result.zone.minimumOrder)}</span>}
            </div>
          )}
        </div>
      </div>
      {(result.status === "outside" || result.status === "temporarily_unavailable") && (
        <div className="mt-4">
          {joined ? (
            <p className="flex items-center gap-2 text-[14px] font-semibold">
              <Icon name="check" size={16} /> You’re on the list. We’ll ping you the day we land.
            </p>
          ) : (
            <div className="flex gap-2">
              <input
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Email or phone"
                className="h-10 min-w-0 flex-1 rounded-full bg-white/15 px-4 text-[14px] placeholder:opacity-60 outline-none focus:bg-white/25"
              />
              <button onClick={submit} disabled={isLoading} className="btn btn-sm bg-paper text-ink hover:bg-white">
                {isLoading ? "Joining…" : "Notify me"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
