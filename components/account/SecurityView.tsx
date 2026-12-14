"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  useListSessionsQuery,
  useLogoutAllMutation,
  useRequestContactChangeMutation,
  useRevokeSessionMutation,
  useVerifyContactChangeMutation,
  type UserSession,
} from "@/features/account/accountApi";
import { useAuth } from "@/features/auth/hooks";
import type { User } from "@/features/auth/types";
import { dateTime, relativeTime } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "@/components/ds/Icon";
import { ErrorState, Spinner } from "@/components/ds/Feedback";
import { ConfirmDialog, Modal } from "@/components/ds/Modal";
import { Notice, OtpInput, PasswordInput, TextInput } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { AccountFrame, Section } from "./AccountFrame";

function deviceIcon(s: UserSession): IconName {
  const ua = (s.userAgent ?? s.deviceName ?? "").toLowerCase();
  return /iphone|android|mobile/.test(ua) ? "phone" : /ipad|tablet/.test(ua) ? "device" : "laptop";
}

function describe(s: UserSession) {
  if (s.deviceName) return s.deviceName;
  const ua = s.userAgent ?? "";
  const browser = /edg/i.test(ua) ? "Edge" : /chrome/i.test(ua) ? "Chrome" : /safari/i.test(ua) ? "Safari" : /firefox/i.test(ua) ? "Firefox" : "Browser";
  const os = /iphone|ipad/i.test(ua) ? "iOS" : /android/i.test(ua) ? "Android" : /mac/i.test(ua) ? "macOS" : /windows/i.test(ua) ? "Windows" : "";
  return [browser, os].filter(Boolean).join(" on ") || "Unknown device";
}

function Sessions() {
  const { data = [], isLoading, isError, error, refetch } = useListSessionsQuery();
  const [revoke, { isLoading: revoking, originalArgs }] = useRevokeSessionMutation();
  const [logoutAll, { isLoading: allBusy }] = useLogoutAllMutation();
  const [confirmAll, setConfirmAll] = useState(false);
  const { logout } = useAuth();
  const router = useRouter();
  const toast = useToast();

  return (
    <Section
      title="Where you’re signed in"
      description="Anything you don’t recognise, sign it out."
      aside={data.length > 1 ? <button className="btn btn-ghost btn-sm" onClick={() => setConfirmAll(true)}>Sign out everywhere</button> : undefined}
    >
      {isError ? (
        <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />
      ) : isLoading ? (
        <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="skel h-16" />)}</div>
      ) : (
        <ul className="divide-y divide-[var(--line)]">
          {[...data].sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent)).map((s) => (
            <li key={s.id} className="flex items-center gap-4 py-4">
              <span className={cn("grid size-11 place-items-center rounded-[14px]", s.isCurrent ? "bg-leaf text-paper" : "bg-paper-2")}>
                <Icon name={deviceIcon(s)} size={19} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {describe(s)} {s.isCurrent && <span className="ml-1 text-[12px] font-bold uppercase tracking-wider text-leaf">This device</span>}
                </p>
                <p className="t-num truncate text-[12.5px] text-mute" title={`Signed in ${dateTime(s.createdAt)}`}>
                  {s.ipAddress ?? "IP unknown"} · active {relativeTime(s.lastUsedAt)}
                </p>
              </div>
              {!s.isCurrent && (
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={revoking && originalArgs === s.id}
                  onClick={async () => {
                    try {
                      await revoke(s.id).unwrap();
                      toast.success("Signed out that device");
                    } catch (e) {
                      toast.error("Couldn’t sign out", normalizeApiError(e as never).message);
                    }
                  }}
                >
                  {revoking && originalArgs === s.id ? <Spinner size={14} /> : "Sign out"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={confirmAll}
        onClose={() => setConfirmAll(false)}
        danger
        busy={allBusy}
        title="Sign out of every device?"
        body="Including this one. You’ll need to sign in again everywhere."
        confirmLabel="Sign out everywhere"
        onConfirm={async () => {
          try {
            await logoutAll().unwrap();
          } catch {
            /* still clear locally */
          }
          logout();
          router.push("/login");
        }}
      />
    </Section>
  );
}

function ContactChange({ user }: { user: User }) {
  // Arriving from a Google sign-up (/profile/security?addPhone=1) opens "Add phone" straight away.
  const [type, setType] = useState<"email" | "phone" | null>(() =>
    typeof window !== "undefined" && !user.phone && new URLSearchParams(window.location.search).get("addPhone") === "1"
      ? "phone"
      : null,
  );
  const [value, setValue] = useState("");
  const [password, setPassword] = useState("");
  const [requestId, setRequestId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [request, r] = useRequestContactChangeMutation();
  const [verify, v] = useVerifyContactChangeMutation();
  const toast = useToast();

  const close = () => {
    setType(null);
    setValue("");
    setPassword("");
    setRequestId(null);
    setCode("");
    setError(null);
  };

  return (
    <Section title="Sign-in details" description="Changes are confirmed with a one-time code sent to the new address or number.">
      <div className="grid gap-3 sm:grid-cols-2">
        {([
          { t: "email" as const, icon: "mail" as const, label: "Email", v: user.email },
          { t: "phone" as const, icon: "phone" as const, label: "Phone", v: user.phone },
        ]).map((row) => (
          <div key={row.t} className="flex items-center gap-4 rounded-[16px] bg-paper p-4">
            <Icon name={row.icon} size={18} className="text-mute" />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] text-mute">{row.label}</p>
              <p className="truncate font-semibold">{row.v || "Not set"}</p>
            </div>
            <button className="btn btn-soft btn-sm" onClick={() => setType(row.t)}>{row.v ? "Change" : "Add"}</button>
          </div>
        ))}
      </div>

      <Modal
        open={!!type}
        onClose={close}
        size="sm"
        eyebrow="Verify it’s you"
        title={requestId ? "Enter the code" : `New ${type}`}
        footer={
          requestId ? (
            <button
              className="btn btn-primary btn-block"
              disabled={code.length < 6 || v.isLoading}
              onClick={async () => {
                setError(null);
                try {
                  await verify({ requestId, code }).unwrap();
                  toast.success(`${type === "email" ? "Email" : "Phone"} updated`);
                  close();
                } catch (e) {
                  setError(normalizeApiError(e as never).message);
                }
              }}
            >
              {v.isLoading ? <Spinner size={16} /> : "Confirm change"}
            </button>
          ) : (
            <button
              className="btn btn-primary btn-block"
              disabled={!value || r.isLoading}
              onClick={async () => {
                setError(null);
                try {
                  const res = await request({ contactType: type!, newValue: value.trim(), currentPassword: password || undefined }).unwrap();
                  setRequestId(res.requestId);
                } catch (e) {
                  setError(normalizeApiError(e as never).message);
                }
              }}
            >
              {r.isLoading ? <Spinner size={16} /> : "Send code"}
            </button>
          )
        }
      >
        {requestId ? (
          <div className="space-y-4">
            <p className="text-[14.5px] text-mute">We sent a 6-digit code to <b className="text-ink">{value}</b>.</p>
            <OtpInput value={code} onChange={setCode} invalid={!!error} />
          </div>
        ) : (
          <div className="space-y-4">
            <TextInput
              label={type === "email" ? "New email" : "New phone number"}
              icon={type === "email" ? "mail" : "phone"}
              type={type === "email" ? "email" : "tel"}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={type === "email" ? "you@example.com" : "+234 803 000 0000"}
              autoFocus
            />
            <PasswordInput label="Current password" value={password} onChange={(e) => setPassword(e.target.value)} hint="Skip if you signed up with a phone code or Google." />
          </div>
        )}
        {error && <Notice tone="error" className="mt-4">{error}</Notice>}
      </Modal>
    </Section>
  );
}

export function SecurityView() {
  return (
    <AccountFrame eyebrow="Account" title={<>Sign-in & security<span className="text-pepper">.</span></>}>
      {(u) => (
        <div className="space-y-6">
          <ContactChange user={u} />
          <Sessions />
          <Section title="Password" description="Forgot it, or want a new one? We’ll send you a reset code.">
            <a href="/forgot-password" className="btn btn-ghost"><Icon name="key" size={16} /> Reset password</a>
          </Section>
        </div>
      )}
    </AccountFrame>
  );
}
