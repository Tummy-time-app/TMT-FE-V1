"use client";

import { useEffect, useState } from "react";
import { useResendVerificationMutation } from "@/features/auth/authApi";
import { getErrorMessage } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Notice } from "@/components/ds/Form";
import { Spinner } from "@/components/ds/Feedback";

/** Envelope card + resend with a cooldown so the button can't be hammered. */
export function ResendVerificationNotice({ email }: { email: string }) {
  const [resend, { isLoading }] = useResendVerificationMutation();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handle = async () => {
    setResult(null);
    try {
      const r = await resend({ email }).unwrap();
      setResult({ ok: true, message: r.message });
      setCooldown(45);
    } catch (err) {
      setResult({ ok: false, message: getErrorMessage(err as never) });
    }
  };

  return (
    <div className="space-y-4">
      <div className="ticket p-5 [--ticket-pad:20px]">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-pepper-soft text-pepper">
            <Icon name="mail" size={20} />
          </span>
          <div className="min-w-0">
            <p className="t-eyebrow">Sent to</p>
            <p className="truncate font-semibold">{email}</p>
          </div>
        </div>
        <div className="ticket-tear" />
        <p className="text-[13.5px] text-mute">Open the link on this device. It can take a minute, so check spam and promotions too.</p>
      </div>
      <button type="button" className="btn btn-ghost btn-block" onClick={handle} disabled={isLoading || cooldown > 0}>
        {isLoading ? <Spinner size={16} /> : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend verification email"}
      </button>
      {result && <Notice tone={result.ok ? "success" : "error"}>{result.message}</Notice>}
    </div>
  );
}
