"use client";

import { useState } from "react";
import type { NewBank } from "@/features/account/accountApi";
import { bankName, NIGERIAN_BANKS } from "@/features/rider/riderOnboardingApi";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Spinner, Stamp } from "@/components/ds/Feedback";
import { Notice, Select, TextInput } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { useBankCode } from "./BankCode";

/** Shows where a rider or store is paid, and lets them change it with an emailed code. */
export function PayoutAccount({
  bankCode,
  bankAccountNumber,
  bankAccountName,
  bankVerified,
  onSave,
  onVerify,
  readOnly = false,
}: {
  bankCode?: string | null;
  bankAccountNumber?: string | null;
  bankAccountName?: string | null;
  bankVerified?: boolean;
  onSave: (bank: NewBank & { bankChangeToken?: string }) => Promise<unknown>;
  /** Checks the saved account with the bank. */
  onVerify: () => Promise<unknown>;
  /** For an admin looking at someone else’s account: only its owner can change where they’re paid. */
  readOnly?: boolean;
}) {
  const { withBankCode, dialog } = useBankCode();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [bank, setBank] = useState<NewBank>({ bankCode: "", bankAccountNumber: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hasBank = !!bankCode && !!bankAccountNumber;

  const run = async (work: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await work();
    } catch (e) {
      setError(normalizeApiError(e as never).message);
    } finally {
      setBusy(false);
    }
  };

  const check = async () => {
    await onVerify();
    toast.success("Bank account verified");
  };

  const save = () =>
    run(async () => {
      await withBankCode(bank, (bankChangeToken) => onSave({ ...bank, bankChangeToken }));
      setEditing(false);
      await check();
    });

  return (
    <div className="space-y-4">
      {!editing && (
        <div className="flex flex-wrap items-center gap-4 rounded-[18px] border hairline bg-chalk p-5">
          <div className="min-w-0 flex-1">
            {hasBank ? (
              <>
                <p className="font-semibold">
                  {bankName(bankCode)} <span className="t-num">•••• {bankAccountNumber.slice(-4)}</span>
                </p>
                {bankAccountName && <p className="text-[13.5px] text-mute">{bankAccountName}</p>}
              </>
            ) : (
              <p className="text-mute">No bank account yet.</p>
            )}
          </div>
          {hasBank && <Stamp tone={bankVerified ? "leaf" : undefined}>{bankVerified ? "Verified" : "Not verified"}</Stamp>}
          {hasBank && !bankVerified && !readOnly && (
            <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(check)}>
              {busy ? <Spinner size={14} /> : "Verify"}
            </button>
          )}
          {!readOnly && (
            <button
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() => {
                setBank({ bankCode: "", bankAccountNumber: "" });
                setError(null);
                setEditing(true);
              }}
            >
              {hasBank ? "Change" : "Add"}
            </button>
          )}
        </div>
      )}
      {readOnly && <p className="text-[13.5px] text-mute">Only the store’s owner can {hasBank ? "change" : "add"} this. They need to sign in to their own account.</p>}
      {editing && (
        <div className="space-y-4 rounded-[18px] border hairline bg-chalk p-5">
          <Select label="Bank" value={bank.bankCode} onChange={(e) => setBank({ ...bank, bankCode: e.target.value })}>
            <option value="">Choose your bank</option>
            {NIGERIAN_BANKS.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </Select>
          <TextInput
            label="Account number"
            className="t-num tracking-[0.2em]"
            inputMode="numeric"
            maxLength={10}
            value={bank.bankAccountNumber}
            onChange={(e) => setBank({ ...bank, bankAccountNumber: e.target.value.replace(/\D/g, "") })}
            hint="We’ll email you a code to confirm the change."
          />
          <div className="flex gap-2">
            <button className="btn btn-accent" disabled={busy || !bank.bankCode || bank.bankAccountNumber.length !== 10} onClick={save}>
              {busy ? <Spinner size={16} /> : "Save bank account"}
            </button>
            <button className="btn btn-ghost" disabled={busy} onClick={() => { setEditing(false); setError(null); }}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {dialog}
    </div>
  );
}
