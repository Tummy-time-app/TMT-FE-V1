"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CURRENT_PRIVACY_VERSION,
  CURRENT_TERMS_VERSION,
  useDeleteAccountMutation,
  useListConsentsQuery,
  useRecordConsentMutation,
} from "@/features/account/accountApi";
import { useAuth } from "@/features/auth/hooks";
import { dateTime } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { ErrorState, Spinner } from "@/components/ds/Feedback";
import { Modal } from "@/components/ds/Modal";
import { Notice, PasswordInput, Select } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { AccountFrame, Section } from "./AccountFrame";

function Consents() {
  const { data = [], isLoading, isError, error, refetch } = useListConsentsQuery();
  const [record, { isLoading: busy }] = useRecordConsentMutation();
  const toast = useToast();
  const current = data.some((c) => c.termsVersion === CURRENT_TERMS_VERSION && c.privacyVersion === CURRENT_PRIVACY_VERSION);

  return (
    <Section
      title="Terms & privacy"
      description={<>Current versions: terms <span className="t-num">{CURRENT_TERMS_VERSION}</span>, privacy <span className="t-num">{CURRENT_PRIVACY_VERSION}</span>.</>}
      aside={
        !isLoading && !isError && !current ? (
          <button
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={async () => {
              try {
                await record({ termsVersion: CURRENT_TERMS_VERSION, privacyVersion: CURRENT_PRIVACY_VERSION }).unwrap();
                toast.success("Thanks, you’re up to date");
              } catch (e) {
                toast.error("Couldn’t record", normalizeApiError(e as never).message);
              }
            }}
          >
            {busy ? <Spinner size={14} /> : "Accept latest"}
          </button>
        ) : current ? (
          <span className="stamp text-leaf">Up to date</span>
        ) : undefined
      }
    >
      {isError ? (
        <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />
      ) : isLoading ? (
        <div className="skel h-24" />
      ) : data.length === 0 ? (
        <p className="text-[14px] text-mute">No consent recorded yet.</p>
      ) : (
        <table className="dtable">
          <thead>
            <tr><th>Accepted</th><th>Terms</th><th>Privacy</th><th>From</th></tr>
          </thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id}>
                <td>{dateTime(c.acceptedAt)}</td>
                <td className="t-num">{c.termsVersion}</td>
                <td className="t-num">{c.privacyVersion}</td>
                <td className="t-num text-mute">{c.ipAddress ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Section>
  );
}

const REASONS = ["I don’t use it any more", "Too expensive", "Delivery didn’t meet expectations", "Privacy concerns", "I have another account", "Something else"];

function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState(REASONS[0]);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [del, { isLoading }] = useDeleteAccountMutation();
  const { logout } = useAuth();
  const router = useRouter();

  return (
    <section className="rounded-[20px] border-2 border-dashed border-pepper/40 p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-md">
          <h2 className="text-[22px] text-pepper">Delete account</h2>
          <p className="mt-1 text-[14px] text-mute">
            Your profile, addresses and saved places are erased. Order records we’re required to keep are anonymised. This can’t be undone.
          </p>
        </div>
        <button className="btn btn-danger" onClick={() => setOpen(true)}><Icon name="trash" size={16} /> Delete my account</button>
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        eyebrow="Permanent"
        title="Delete your account?"
        footer={
          <button
            className="btn btn-danger btn-block"
            disabled={typed !== "DELETE" || isLoading}
            onClick={async () => {
              setError(null);
              try {
                await del({ password: password || undefined, reason }).unwrap();
                logout();
                router.push("/?deleted=1");
              } catch (e) {
                setError(normalizeApiError(e as never).message);
              }
            }}
          >
            {isLoading ? <Spinner size={16} /> : "Delete forever"}
          </button>
        }
      >
        <div className="space-y-4">
          <Select label="Why are you leaving?" value={reason} onChange={(e) => setReason(e.target.value)}>
            {REASONS.map((r) => <option key={r}>{r}</option>)}
          </Select>
          <PasswordInput label="Password" value={password} onChange={(e) => setPassword(e.target.value)} hint="Leave empty if you sign in with a phone code." />
          <div className="field">
            <label className="field-label">Type <b className="t-num text-pepper">DELETE</b> to confirm</label>
            <input className="input t-num" value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase())} />
          </div>
          {error && <Notice tone="error">{error}</Notice>}
        </div>
      </Modal>
    </section>
  );
}

export function PrivacyView() {
  return (
    <AccountFrame eyebrow="Account" title={<>Privacy & data<span className="text-pepper">.</span></>}>
      {() => (
        <div className="space-y-6">
          <Consents />
          <Section title="What we keep" description="The short version.">
            <ul className="grid gap-3 text-[14px] sm:grid-cols-3">
              {[
                { i: "user" as const, t: "Account", b: "Name, email, phone, so you can sign in." },
                { i: "pin" as const, t: "Addresses", b: "Only the ones you save, to route riders." },
                { i: "receipt" as const, t: "Orders", b: "For receipts, refunds and rewards." },
              ].map((x) => (
                <li key={x.t} className="rounded-[16px] bg-paper p-4">
                  <Icon name={x.i} size={18} className="text-pepper" />
                  <p className="mt-2 font-semibold">{x.t}</p>
                  <p className="text-mute">{x.b}</p>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[13px] text-mute">Questions? <Link href="/contact" className="t-link text-ink">Talk to us</Link>.</p>
          </Section>
          <DeleteAccount />
        </div>
      )}
    </AccountFrame>
  );
}
