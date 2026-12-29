"use client";

import { useState, type ReactNode } from "react";
import { useConfirmBankChangeMutation, useRequestBankChangeCodeMutation, type NewBank } from "@/features/account/accountApi";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Spinner } from "@/components/ds/Feedback";
import { Notice, OtpInput } from "@/components/ds/Form";
import { Modal } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";

interface Pending {
  bank: NewBank;
  email: string;
  /** Saves with the proof from the emailed code. */
  finish: (bankChangeToken: string) => Promise<void>;
  cancel: () => void;
}

const needsCode = (e: unknown) => (e as { data?: { code?: string } } | undefined)?.data?.code === "BANK_CODE_REQUIRED";

/**
 * Wraps a save that may change payout bank details. If the backend asks for
 * the emailed code, `dialog` collects it and the save runs again with the
 * proof. The returned promise settles once the save has finished or failed.
 */
export function useBankCode(): { withBankCode: <T>(bank: NewBank, save: (bankChangeToken?: string) => Promise<T>) => Promise<T>; dialog: ReactNode } {
  const [pending, setPending] = useState<Pending | null>(null);
  const [requestCode] = useRequestBankChangeCodeMutation();

  const withBankCode = async <T,>(bank: NewBank, save: (bankChangeToken?: string) => Promise<T>): Promise<T> => {
    try {
      return await save();
    } catch (e) {
      if (!needsCode(e)) throw e;
    }
    const { email } = await requestCode(bank).unwrap();
    return new Promise<T>((resolve, reject) => {
      setPending({
        bank,
        email,
        finish: (token) => save(token).then(resolve, reject).finally(() => setPending(null)),
        cancel: () => {
          setPending(null);
          reject({ status: "CUSTOM_ERROR", data: { message: "Your bank details weren’t changed. The code wasn’t entered." } });
        },
      });
    });
  };

  return { withBankCode, dialog: pending && <CodeDialog key={pending.bank.bankAccountNumber} pending={pending} /> };
}

function CodeDialog({ pending }: { pending: Pending }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, { isLoading }] = useConfirmBankChangeMutation();
  const [resend, { isLoading: resending }] = useRequestBankChangeCodeMutation();
  const toast = useToast();
  const busy = isLoading || saving;

  return (
    <Modal
      open
      onClose={() => !busy && pending.cancel()}
      size="sm"
      eyebrow="Confirm it’s you"
      title="Enter the code"
      footer={
        <button
          className="btn btn-primary btn-block"
          disabled={code.length < 6 || busy}
          onClick={async () => {
            setError(null);
            try {
              const { bankChangeToken } = await confirm({ ...pending.bank, code }).unwrap();
              setSaving(true);
              await pending.finish(bankChangeToken);
            } catch (e) {
              setCode("");
              setError(normalizeApiError(e as never).message);
            }
          }}
        >
          {busy ? <Spinner size={16} /> : "Confirm bank account"}
        </button>
      }
    >
      <div className="space-y-4">
        <p className="text-[14.5px] text-mute">
          To protect your money, we sent a 6-digit code to <b className="text-ink">{pending.email}</b>. Enter it to change your bank account to the one ending in{" "}
          <b className="t-num text-ink">{pending.bank.bankAccountNumber.slice(-4)}</b>.
        </p>
        <OtpInput value={code} onChange={setCode} invalid={!!error} />
        {error && <Notice tone="error">{error}</Notice>}
        <button
          className="t-link text-[13.5px] font-semibold"
          disabled={resending || busy}
          onClick={async () => {
            setError(null);
            try {
              await resend(pending.bank).unwrap();
              toast.success("New code sent");
            } catch (e) {
              setError(normalizeApiError(e as never).message);
            }
          }}
        >
          {resending ? "Sending…" : "Send a new code"}
        </button>
      </div>
    </Modal>
  );
}
