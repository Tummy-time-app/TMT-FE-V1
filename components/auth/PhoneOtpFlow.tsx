"use client";

import { useEffect, useState } from "react";
import { useRequestOtpMutation, useVerifyOtpMutation, CURRENT_PRIVACY_VERSION, CURRENT_TERMS_VERSION, type OtpChannel } from "@/features/account/accountApi";
import type { AuthResponse } from "@/features/auth/types";
import { deviceIdentity } from "@/lib/format";
import { getErrorMessage } from "@/lib/utils/apiError";
import { Notice, OtpInput, TextInput } from "@/components/ds/Form";
import { Icon } from "@/components/ds/Icon";
import { Spinner } from "@/components/ds/Feedback";

/** Off for now: customers sign in and sign up with email or Google. Set to true to bring phone codes back. */
export const PHONE_CODES_ENABLED: boolean = false;

/**
 * Phone + OTP sign in / sign up (ONB-003..ONB-006). Nigerian numbers in any
 * common shape (080…, +234…) — the backend normalises them. A first-time
 * number is a sign-up, so we ask for a name and record consent.
 */
export function PhoneOtpFlow({ purpose = "login", onAuthenticated }: { purpose?: "login" | "register"; onAuthenticated: (r: AuthResponse) => void }) {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"phone" | "code">("phone");
  const [channel, setChannel] = useState<OtpChannel>("sms");
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [requestOtp, { isLoading: sending }] = useRequestOtpMutation();
  const [verifyOtp, { isLoading: verifying }] = useVerifyOtpMutation();

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async (via: OtpChannel = channel) => {
    setError(null);
    if (!/^[+\d][\d\s-]{7,}$/.test(phone.trim())) {
      setError("Enter a valid Nigerian phone number.");
      return;
    }
    if (purpose === "register" && name.trim().length < 2) {
      setError("Tell us your name first.");
      return;
    }
    try {
      const r = await requestOtp({ phone: phone.trim(), purpose, channel: via }).unwrap();
      setChannel(via);
      setCooldown(r.cooldownSeconds || 60);
      setStage("code");
      setCode("");
    } catch (e) {
      setError(getErrorMessage(e as never));
    }
  };

  const verify = async (value = code) => {
    if (value.length !== 6) return;
    setError(null);
    try {
      const r = await verifyOtp({
        phone: phone.trim(),
        code: value,
        purpose,
        ...(purpose === "register" ? { name: name.trim(), termsVersion: CURRENT_TERMS_VERSION, privacyVersion: CURRENT_PRIVACY_VERSION } : {}),
        ...deviceIdentity(),
      }).unwrap();
      onAuthenticated(r);
    } catch (e) {
      setError(getErrorMessage(e as never));
      setCode("");
    }
  };

  if (stage === "code") {
    return (
      <div className="space-y-5" style={{ animation: "rise .5s var(--ease-out-expo) both" }}>
        <div className="flex items-center justify-between rounded-[14px] bg-paper-2 px-4 py-3">
          <div>
            <p className="t-eyebrow">Code sent by {channel === "voice" ? "voice call" : channel === "messaging" ? "WhatsApp" : "SMS"} to</p>
            <p className="t-num font-semibold">{phone}</p>
          </div>
          <button className="btn btn-bare text-[13px] font-semibold" onClick={() => setStage("phone")}>
            Change
          </button>
        </div>
        <OtpInput
          value={code}
          invalid={!!error}
          onChange={(v) => {
            setCode(v);
            if (v.length === 6) void verify(v);
          }}
        />
        {error && <Notice tone="error">{error}</Notice>}
        <button className="btn btn-primary btn-lg btn-block" disabled={code.length !== 6 || verifying} onClick={() => verify()}>
          {verifying ? <Spinner size={18} /> : purpose === "register" ? "Create account" : "Sign in"}
        </button>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <span className="text-mute">Didn’t get it?</span>
          <div className="flex gap-1">
            {(["sms", "voice", "messaging"] as OtpChannel[]).map((c) => (
              <button
                key={c}
                disabled={cooldown > 0 || sending}
                onClick={() => send(c)}
                className="chip !h-8 !px-3 text-[12.5px] disabled:opacity-40"
              >
                {c === "sms" ? "Text" : c === "voice" ? "Call me" : "WhatsApp"}
              </button>
            ))}
          </div>
        </div>
        {cooldown > 0 && <p className="t-num text-center text-[12.5px] text-mute">You can resend in {cooldown}s</p>}
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      {purpose === "register" && <TextInput label="Your name" icon="user" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ada Obi" autoComplete="name" />}
      <TextInput
        label="Phone number"
        icon="phone"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="0803 123 4567"
        inputMode="tel"
        autoComplete="tel"
        hint="We’ll text a 6-digit code. Standard rates may apply."
      />
      {error && <Notice tone="error">{error}</Notice>}
      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={sending}>
        {sending ? <Spinner size={18} /> : (<>Send code <Icon name="arrowRight" size={17} /></>)}
      </button>
    </form>
  );
}
