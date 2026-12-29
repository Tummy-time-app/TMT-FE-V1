"use client";

import { useEffect, useRef, useState } from "react";
import { goToGateway, type PendingPayment } from "@/lib/pendingPayment";
import { nairaExact } from "@/lib/format";
import { Icon } from "@/components/ds/Icon";
import { Spinner } from "@/components/ds/Feedback";
import { useToast } from "@/components/ds/Toast";

const POLL_MS = 10_000;

/** Bank details (when paying by transfer) plus a status check that repeats until the payment settles. */
export function PendingPaymentPanel({
  payment,
  check,
  onSwitch,
}: {
  payment: PendingPayment;
  /** Checks once; the parent moves on when the payment settles. */
  check: () => Promise<void>;
  onSwitch: () => void;
}) {
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const latestCheck = useRef(check);
  useEffect(() => {
    latestCheck.current = check;
  }, [check]);

  useEffect(() => {
    void latestCheck.current();
    const poll = setInterval(() => void latestCheck.current(), POLL_MS);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, []);

  const account = payment.virtualAccount;
  const left = account ? Math.max(0, Math.floor((new Date(account.expiresAt).getTime() - now) / 1000)) : 0;

  return (
    <div>
      <div className="ticket p-5 text-left [--ticket-pad:20px]">
        <div className="flex items-baseline justify-between">
          <span className="t-eyebrow">{account ? "Send exactly" : "Amount"}</span>
          <span className="t-num text-[26px] font-semibold">{nairaExact(payment.amount)}</span>
        </div>
        {account && (
          <>
            <div className="ticket-tear" />
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="t-num text-[24px] font-semibold tracking-wide">{account.accountNumber}</p>
                <p className="text-[13.5px] text-mute">{account.bankName}, {account.accountName}</p>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  navigator.clipboard
                    .writeText(account.accountNumber)
                    .then(() => toast.success("Account number copied"))
                    .catch(() => toast.error("Couldn’t copy", "Select the number and copy it instead."))
                }
              >
                <Icon name="copy" size={15} /> Copy
              </button>
            </div>
            <p className="mt-3 text-[13px] text-mute">
              {left > 0 ? (
                <>This account closes in <b className="t-num">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b>.</>
              ) : (
                "This account has closed. Don’t send money to it."
              )}
            </p>
          </>
        )}
      </div>
      <p className="mt-4 flex items-center justify-center gap-2 text-[13.5px] text-mute">
        <Spinner size={14} /> Waiting for your payment to be confirmed
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {payment.authorizationUrl && (
          <button className="btn btn-primary" onClick={() => goToGateway(payment.authorizationUrl!)}>
            Continue to payment <Icon name="arrowRight" size={16} />
          </button>
        )}
        <button
          className={payment.authorizationUrl ? "btn btn-ghost" : "btn btn-primary"}
          disabled={checking}
          onClick={async () => {
            setChecking(true);
            await check();
            setChecking(false);
          }}
        >
          {checking ? <Spinner size={16} /> : "I’ve paid, check now"}
        </button>
        <button className="btn btn-ghost" onClick={onSwitch}>Pay another way</button>
      </div>
      <p className="mt-3 text-center text-[12.5px] text-mute">Only pay another way if you haven’t sent the money yet.</p>
    </div>
  );
}
