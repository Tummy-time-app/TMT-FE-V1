"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAddRoleMutation } from "@/features/auth/authApi";
import { setCredentials } from "@/features/auth/authSlice";
import { useAuth } from "@/features/auth/hooks";
import { canAddRoles } from "@/features/auth/roleHome";
import { normalizeApiError } from "@/lib/utils/apiError";
import { useAppDispatch } from "@/store/hooks";
import { Notice } from "@/components/ds/Form";
import { Spinner } from "@/components/ds/Feedback";
import { Icon } from "@/components/ds/Icon";
import { WrongRole } from "./PortalShell";

const COPY = {
  rider: {
    role: "rider",
    icon: "bike",
    title: "Ride with us?",
    body: "You’re signed in, but this account isn’t set up for riding yet. Add it now and keep the same email and password. We’ll review your details before your first delivery.",
    button: "Apply to be a rider",
    next: "/rider/onboarding",
    signup: "/rider/signup",
    wrong: "Not a rider account",
  },
  vendor: {
    role: "vendor_owner",
    icon: "store",
    title: "Open a store?",
    body: "You’re signed in, but this account doesn’t have a store yet. Add one now and keep the same email and password. We’ll review your store before it goes live.",
    button: "Set up my store",
    next: "/vendor/onboarding",
    signup: "/vendor/signup",
    wrong: "Not a vendor account",
  },
} as const;

/** Shown in the rider or vendor portal to someone signed in without that role: adds it to their account. */
export function JoinPortal({ accent }: { accent: "rider" | "vendor" }) {
  const copy = COPY[accent];
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, logout } = useAuth();
  const [addRole, { isLoading }] = useAddRoleMutation();
  const [error, setError] = useState<{ message: string; needsEmail: boolean } | null>(null);

  if (!canAddRoles(user))
    return (
      <WrongRole
        accent={accent}
        title={copy.wrong}
        body="Admin and store staff accounts are kept separate. Sign up with a different email to use this portal."
        cta={{ href: copy.signup, label: "Sign up" }}
      />
    );

  const join = async () => {
    setError(null);
    try {
      dispatch(setCredentials(await addRole({ role: copy.role }).unwrap()));
      router.push(copy.next);
    } catch (e) {
      const code = (e as { data?: { code?: string } } | undefined)?.data?.code;
      setError({ message: normalizeApiError(e as never).message, needsEmail: code === "EMAIL_NOT_VERIFIED" });
    }
  };

  return (
    <div data-accent={accent} className="grid min-h-screen place-items-center bg-paper px-6">
      <div className="max-w-md text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]">
          <Icon name={copy.icon} size={26} />
        </span>
        <h1 className="t-display mt-6 text-[44px]">{copy.title}</h1>
        <p className="mt-3 text-mute">{copy.body}</p>
        {error && (
          <Notice tone="error" className="mt-6 text-left">
            {error.message}
            {error.needsEmail && (
              <>
                {" "}
                <Link href="/profile/security" className="t-link font-semibold">Open your security settings</Link>
              </>
            )}
          </Notice>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <button className="btn btn-accent" onClick={join} disabled={isLoading}>
            {isLoading ? <Spinner size={18} /> : copy.button}
          </button>
          <Link href="/" className="btn btn-ghost">Order food instead</Link>
        </div>
        <p className="mt-6 text-[13px] text-mute">
          Signed in as {user?.email || user?.name}.{" "}
          <button
            className="t-link font-semibold text-ink"
            onClick={() => {
              logout();
              router.push(`/${accent}/login`);
            }}
          >
            Use another account
          </button>
        </p>
      </div>
    </div>
  );
}
