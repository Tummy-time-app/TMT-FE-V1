"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useConfirmPasswordResetMutation, useRequestPasswordResetMutation } from "@/features/account/accountApi";
import { getErrorMessage } from "@/lib/utils/apiError";
import { Notice, OtpInput, PasswordInput, TextInput } from "@/components/ds/Form";
import { Spinner } from "@/components/ds/Feedback";
import { Icon } from "@/components/ds/Icon";
import { AuthHeading } from "./AuthShell";

/**
 * Non-enumerating password reset: request a 6-digit code by email or phone,
 * then set a new password. Confirming revokes every other session.
 */
export function ForgotPasswordFlow() {
  const router = useRouter();
  const [stage, setStage] = useState<"request" | "confirm">("request");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [request, { isLoading: requesting }] = useRequestPasswordResetMutation();
  const [confirm, { isLoading: confirming }] = useConfirmPasswordResetMutation();
  const isEmail = identifier.includes("@");

  const send = async () => {
    setError(null);
    if (identifier.trim().length < 5) {
      setError("Enter the email or phone number on your account.");
      return;
    }
    try {
      const r = await request({ identifier: identifier.trim(), channel: isEmail ? "email" : "sms" }).unwrap();
      setInfo(r.message);
      setStage("confirm");
    } catch (e) {
      setError(getErrorMessage(e as never));
    }
  };

  const submit = async () => {
    setError(null);
    if (code.length !== 6) return setError("Enter the 6-digit code.");
    if (pw.length < 8) return setError("Use at least 8 characters.");
    if (pw !== pw2) return setError("Passwords don’t match.");
    try {
      await confirm({ identifier: identifier.trim(), code, newPassword: pw }).unwrap();
      router.push("/login?reset=1");
    } catch (e) {
      setError(getErrorMessage(e as never));
    }
  };

  if (stage === "confirm") {
    return (
      <>
        <AuthHeading eyebrow="Step 2 of 2" title="New password" sub={info ?? "If that account exists, a code is on its way."} />
        <div className="space-y-5">
          <div>
            <p className="field-label mb-2">6-digit code sent to {isEmail ? "your email" : "your phone"}</p>
            <OtpInput value={code} onChange={setCode} invalid={!!error && code.length !== 6} />
          </div>
          <PasswordInput label="New password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="At least 8 characters" />
          <PasswordInput label="Confirm new password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          <Notice tone="info">Resetting signs you out on every other device.</Notice>
          {error && <Notice tone="error">{error}</Notice>}
          <button className="btn btn-primary btn-lg btn-block" onClick={submit} disabled={confirming}>
            {confirming ? <Spinner size={18} /> : "Update password"}
          </button>
          <button className="btn btn-bare text-[14px] font-semibold" onClick={() => setStage("request")}>
            <Icon name="arrowLeft" size={15} /> Use a different email or phone
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <AuthHeading eyebrow="Step 1 of 2" title="Forgot it? Happens." sub="Tell us the email or phone on your account and we’ll send a reset code." />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <TextInput
          label="Email or phone"
          icon={isEmail ? "mail" : "phone"}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="you@example.com or 0803…"
          autoComplete="username"
        />
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={requesting}>
          {requesting ? <Spinner size={18} /> : (<>Send reset code <Icon name="arrowRight" size={17} /></>)}
        </button>
      </form>
      <p className="mt-8 text-center text-[14px] text-mute">
        Remembered it?{" "}
        <Link href="/login" className="t-link font-semibold text-ink">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
