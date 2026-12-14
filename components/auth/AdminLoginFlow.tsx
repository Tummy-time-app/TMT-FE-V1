"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { setCredentials } from "@/features/auth/authSlice";
import {
  useAdminLoginMutation,
  useAdminTotpSetupMutation,
  useAdminTotpVerifyMutation,
  type AdminLoginResult,
  type TotpSetup,
} from "@/features/admin/governanceApi";
import { deviceIdentity, titleCase } from "@/lib/format";
import { getErrorMessage } from "@/lib/utils/apiError";
import { useAppDispatch } from "@/store/hooks";
import { Notice, OtpInput, PasswordInput, TextInput } from "@/components/ds/Form";
import { Spinner } from "@/components/ds/Feedback";
import { Icon } from "@/components/ds/Icon";
import { useToast } from "@/components/ds/Toast";
import { AuthHeading } from "./AuthShell";

/**
 * RBA-003: password → pending token → TOTP. First-time admins enrol an
 * authenticator (QR rendered locally — the secret never leaves the page).
 */
export function AdminLoginFlow() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState<AdminLoginResult | null>(null);
  const [setup, setSetup] = useState<TotpSetup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [login, { isLoading: loggingIn }] = useAdminLoginMutation();
  const [enrol, { isLoading: enrolling }] = useAdminTotpSetupMutation();
  const [verify, { isLoading: verifying }] = useAdminTotpVerifyMutation();

  const submitPassword = async () => {
    setError(null);
    try {
      const r = await login({ email: email.trim(), password }).unwrap();
      setPending(r);
      if (!r.totpEnrolled) setSetup(await enrol({ pendingToken: r.pendingToken }).unwrap());
    } catch (e) {
      setError(getErrorMessage(e as never));
    }
  };

  const submitCode = async (value = code) => {
    if (!pending || value.length !== 6) return;
    setError(null);
    try {
      const r = await verify({ pendingToken: pending.pendingToken, code: value, ...deviceIdentity() }).unwrap();
      dispatch(setCredentials(r));
      toast.success(`Welcome, ${r.user.name.split(" ")[0]}`, "Two-factor verified. Session is audited.");
      router.push("/admin");
    } catch (e) {
      setError(getErrorMessage(e as never));
      setCode("");
    }
  };

  if (pending) {
    return (
      <>
        <AuthHeading
          eyebrow={setup ? "Set up two-factor" : "Two-factor"}
          title={setup ? "Link your authenticator" : "Enter your code"}
          sub={
            setup
              ? "Scan with Google Authenticator, 1Password or Authy, then enter the 6-digit code to finish."
              : "Open your authenticator app for TummyTime Admin."
          }
        />
        <div className="mb-5 flex items-center gap-3 rounded-[14px] bg-paper-2 px-4 py-3">
          <Icon name="shield" size={18} className="text-sky" />
          <div className="min-w-0 flex-1 text-[13.5px]">
            <span className="font-semibold">{pending.admin.name}</span>
            <span className="text-mute"> · {titleCase(pending.admin.role)}</span>
          </div>
        </div>
        {setup && (
          <div className="ticket mb-6 p-5 [--ticket-pad:20px]">
            <div className="mx-auto w-fit rounded-[14px] bg-white p-3">
              <QRCodeSVG value={setup.otpAuthUri} size={168} bgColor="#ffffff" fgColor="#15110e" level="M" />
            </div>
            <div className="ticket-tear" />
            <p className="t-eyebrow">Can’t scan? Enter this key</p>
            <button
              className="t-num mt-1.5 flex w-full items-center justify-between gap-2 break-all rounded-[10px] bg-paper px-3 py-2 text-left text-[13px] hover:bg-paper-2"
              onClick={() => {
                void navigator.clipboard?.writeText(setup.manualEntryKey);
                toast.show("Key copied");
              }}
            >
              {setup.manualEntryKey}
              <Icon name="copy" size={15} className="shrink-0 text-mute" />
            </button>
          </div>
        )}
        <OtpInput
          value={code}
          invalid={!!error}
          onChange={(v) => {
            setCode(v);
            if (v.length === 6) void submitCode(v);
          }}
        />
        {error && <Notice tone="error" className="mt-4">{error}</Notice>}
        <button className="btn btn-accent btn-lg btn-block mt-6" disabled={code.length !== 6 || verifying} onClick={() => submitCode()}>
          {verifying ? <Spinner size={18} /> : "Verify & enter"}
        </button>
        <button
          className="btn btn-bare mt-4 text-[14px] font-semibold"
          onClick={() => {
            setPending(null);
            setSetup(null);
            setCode("");
          }}
        >
          <Icon name="arrowLeft" size={15} /> Use another account
        </button>
      </>
    );
  }

  return (
    <>
      <AuthHeading eyebrow="Staff only" title="Admin sign in" sub="Password, then a code from your authenticator. Every action is audited." />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submitPassword();
        }}
      >
        <TextInput label="Work email" icon="mail" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@tummytime.ng" />
        <PasswordInput label="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" className="btn btn-accent btn-lg btn-block !mt-6" disabled={loggingIn || enrolling || !email || !password}>
          {loggingIn || enrolling ? <Spinner size={18} /> : (<>Continue <Icon name="arrowRight" size={17} /></>)}
        </button>
      </form>
    </>
  );
}
