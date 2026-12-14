"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { env } from "@/config/env";
import { isDevMode } from "@/lib/dev/devMode";
import { CURRENT_PRIVACY_VERSION, CURRENT_TERMS_VERSION } from "@/features/account/accountApi";
import { useGoogleSignInMutation, type GooglePortal } from "@/features/auth/authApi";
import type { AuthResponse } from "@/features/auth/types";
import { deviceIdentity } from "@/lib/format";
import { getErrorMessage } from "@/lib/utils/apiError";
import { Notice } from "@/components/ds/Form";
import { Spinner } from "@/components/ds/Feedback";

/** The slice of Google Identity Services (accounts.google.com/gsi/client) used here. */
interface GoogleIdApi {
  initialize(config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    ux_mode?: "popup" | "redirect";
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: {
      type?: "standard" | "icon";
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      logo_alignment?: "left" | "center";
      width?: number;
    },
  ): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

const GSI_SRC = "https://accounts.google.com/gsi/client";
let gsiLoader: Promise<GoogleIdApi> | null = null;

/** Loads Google's script once per page, however many buttons mount. */
function loadGoogleIdentity(): Promise<GoogleIdApi> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (!gsiLoader) {
    gsiLoader = new Promise<GoogleIdApi>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = GSI_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () =>
        window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error("Google sign-in failed to load."));
      script.onerror = () => {
        gsiLoader = null;
        reject(new Error("Couldn’t reach Google. Check your connection and try again."));
      };
      document.head.appendChild(script);
    });
  }
  return gsiLoader;
}

export type GoogleSignInResult = AuthResponse & { isNewUser: boolean; requiresPhone: boolean };

/**
 * Where to go after a Google sign-in. Google accounts arrive without a phone
 * number; customers are sent to add one (it's needed for deliveries), with the
 * add-phone dialog already open. Vendors and riders collect it during onboarding.
 */
export function googleSignInDestination(result: GoogleSignInResult, fallback: string): string {
  if (result.requiresPhone && result.user.role === "customer") return "/profile/security?addPhone=1";
  return fallback;
}

/**
 * "Continue with Google" for the customer, vendor and rider portals. Renders
 * Google's own button (their branding rules require it), sends the ID token
 * to user-service and hands the resulting session to `onAuthenticated`.
 * Renders nothing when NEXT_PUBLIC_GOOGLE_CLIENT_ID is unset or in mock mode.
 */
export function GoogleSignInButton({
  portal,
  text = "continue_with",
  onAuthenticated,
}: {
  portal: GooglePortal;
  text?: "signin_with" | "signup_with" | "continue_with";
  onAuthenticated: (result: GoogleSignInResult) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [signIn, { isLoading }] = useGoogleSignInMutation();

  const handleCredential = async (credential: string) => {
    setError(null);
    try {
      const result = await signIn({
        portal,
        idToken: credential,
        termsVersion: CURRENT_TERMS_VERSION,
        privacyVersion: CURRENT_PRIVACY_VERSION,
        ...deviceIdentity(),
      }).unwrap();
      onAuthenticated(result);
    } catch (e) {
      setError(getErrorMessage(e as never));
    }
  };

  // Google's callback is registered once; it calls the latest handler through this ref.
  const handlerRef = useRef(handleCredential);
  useEffect(() => {
    handlerRef.current = handleCredential;
  });

  const enabled = Boolean(env.googleClientId) && !isDevMode;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loadGoogleIdentity()
      .then((gsi) => {
        const el = containerRef.current;
        if (cancelled || !el) return;
        gsi.initialize({
          client_id: env.googleClientId,
          callback: ({ credential }) => {
            if (credential) handlerRef.current(credential);
            else setError("Google sign-in was cancelled.");
          },
          ux_mode: "popup",
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        el.replaceChildren();
        gsi.renderButton(el, {
          type: "standard",
          theme: "outline",
          size: "large",
          text,
          shape: "pill",
          logo_alignment: "center",
          // Google caps the width at 400px; match the form column.
          width: Math.min(400, Math.max(200, Math.round(el.getBoundingClientRect().width) || 360)),
        });
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [enabled, text]);

  if (!enabled) return null;

  return (
    <div className="mb-6">
      <div className="relative flex min-h-[44px] w-full justify-center">
        <div ref={containerRef} className="flex w-full justify-center" aria-busy={isLoading} />
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-paper/80">
            <Spinner size={18} />
          </div>
        )}
      </div>
      <p className="mt-2.5 text-center text-[12px] text-mute">
        By continuing with Google you agree to our{" "}
        <Link href="/help" className="t-link font-semibold text-ink-3">Terms</Link> and{" "}
        <Link href="/help" className="t-link font-semibold text-ink-3">Privacy Policy</Link>.
      </p>
      {error && (
        <Notice tone="error" className="mt-3">
          {error}
        </Notice>
      )}
      <div className="mt-6 flex items-center gap-3 text-[12px] uppercase tracking-[0.12em] text-mute" aria-hidden>
        <span className="h-px flex-1 bg-paper-3" />
        or
        <span className="h-px flex-1 bg-paper-3" />
      </div>
    </div>
  );
}
