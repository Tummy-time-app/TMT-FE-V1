"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getErrorMessage } from "@/lib/utils/apiError";
import { Notice, PasswordInput, TextInput } from "@/components/ds/Form";
import { Spinner } from "@/components/ds/Feedback";
import { Icon } from "@/components/ds/Icon";
import { AdminCodeStep } from "./AdminCodeStep";
import { AuthHeading } from "./AuthShell";
import { useAdminSignIn } from "./useAdminSignIn";

/**
 * RBA-003: password → pending token → TOTP. First-time admins enrol an
 * authenticator (QR rendered locally — the secret never leaves the page).
 */
export function AdminLoginFlow() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { pending, start, cancel, isLoading } = useAdminSignIn();

  const submitPassword = async () => {
    setError(null);
    try {
      await start({ email: email.trim(), password });
    } catch (e) {
      setError(getErrorMessage(e as never));
    }
  };

  if (pending) return <AdminCodeStep pending={pending} onSignedIn={() => router.push("/admin")} onCancel={cancel} />;

  return (
    <>
      <AuthHeading title="Admin sign in" sub="Password, then a code from your authenticator. Every action is audited." />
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
        <button type="submit" className="btn btn-accent btn-lg btn-block !mt-6" disabled={isLoading || !email || !password}>
          {isLoading ? <Spinner size={18} /> : (<>Continue <Icon name="arrowRight" size={17} /></>)}
        </button>
      </form>
    </>
  );
}
