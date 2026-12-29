"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useAdminTotpVerifyMutation, type AdminLoginResult, type TotpSetup } from "@/features/admin/governanceApi";
import { setCredentials } from "@/features/auth/authSlice";
import type { User } from "@/features/auth/types";
import { deviceIdentity, titleCase } from "@/lib/format";
import { getErrorMessage } from "@/lib/utils/apiError";
import { useAppDispatch } from "@/store/hooks";
import { Notice, OtpInput } from "@/components/ds/Form";
import { Spinner } from "@/components/ds/Feedback";
import { Icon } from "@/components/ds/Icon";
import { useToast } from "@/components/ds/Toast";
import { AuthHeading } from "./AuthShell";

/** An admin whose password was accepted. `setup` is set the first time, to link an authenticator. */
export interface PendingAdmin {
  login: AdminLoginResult;
  setup: TotpSetup | null;
}

/** The authenticator code every admin session needs, whichever portal they sign in from. */
export function AdminCodeStep({ pending, onSignedIn, onCancel }: { pending: PendingAdmin; onSignedIn: (user: User) => void; onCancel: () => void }) {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const { login, setup } = pending;
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [verify, { isLoading: verifying }] = useAdminTotpVerifyMutation();

  const submitCode = async (value = code) => {
    if (value.length !== 6) return;
    setError(null);
    try {
      const r = await verify({ pendingToken: login.pendingToken, code: value, ...deviceIdentity() }).unwrap();
      dispatch(setCredentials(r));
      toast.success(`Welcome, ${r.user.name.split(" ")[0]}`, "Two-factor verified. Session is audited.");
      onSignedIn(r.user);
    } catch (e) {
      setError(getErrorMessage(e as never));
      setCode("");
    }
  };

  return (
    <>
      <AuthHeading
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
          <span className="font-semibold">{login.admin.name}</span>
          <span className="text-mute"> ({titleCase(login.admin.role)})</span>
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
      <button className="btn btn-bare mt-4 text-[14px] font-semibold" onClick={onCancel}>
        <Icon name="arrowLeft" size={15} /> Use another account
      </button>
    </>
  );
}
