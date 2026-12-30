"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { setCredentials } from "@/features/auth/authSlice";
import { useLoginMutation, type GooglePortal } from "@/features/auth/authApi";
import { canUseAllPortals, defaultRouteForRole } from "@/features/auth/roleHome";
import { loginSchema, type LoginFormValues } from "@/features/auth/schemas";
import type { AuthResponse, UnverifiedLoginError, User } from "@/features/auth/types";
import { normalizeApiError } from "@/lib/utils/apiError";
import { safeRedirectPath } from "@/lib/utils/safeRedirect";
import { useAppDispatch } from "@/store/hooks";
import { Notice, PasswordInput, TextInput } from "@/components/ds/Form";
import { Spinner } from "@/components/ds/Feedback";
import { Icon } from "@/components/ds/Icon";
import { AdminCodeStep } from "./AdminCodeStep";
import { AuthHeading } from "./AuthShell";
import { GoogleSignInButton, googleSignInDestination, type GoogleSignInResult } from "./GoogleSignInButton";
import { PHONE_CODES_ENABLED, PhoneOtpFlow } from "./PhoneOtpFlow";
import { ResendVerificationNotice } from "./ResendVerificationNotice";
import { useAdminSignIn } from "./useAdminSignIn";

const PORTAL_HOME: Record<GooglePortal, string> = { user: "/", vendor: "/vendor", rider: "/rider" };

export function LoginForm({
  heading = "Welcome back",
  subtext = "Sign in to reorder, track and earn rewards.",
  signupHref = "/signup",
  signupPrompt = "New to TummyTime?",
  signupLabel = "Create an account",
  allowPhone = PHONE_CODES_ENABLED,
  googlePortal = "user",
}: {
  heading?: string;
  subtext?: string;
  signupHref?: string;
  signupPrompt?: string;
  signupLabel?: string;
  allowPhone?: boolean;
  googlePortal?: GooglePortal;
} = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const [login, { isLoading: loggingIn }] = useLoginMutation();
  const admin = useAdminSignIn();
  const isLoading = loggingIn || admin.isLoading;
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [mode, setMode] = useState<"password" | "phone">("password");

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  /** The rider and vendor forms always open their own portal, which offers to add the role if it's missing. */
  const homeFor = (user: User) => (googlePortal === "user" ? defaultRouteForRole(user.role) : PORTAL_HOME[googlePortal]);

  const finish = (response: AuthResponse) => {
    dispatch(setCredentials(response));
    router.push(safeRedirectPath(searchParams.get("redirect"), homeFor(response.user)));
  };

  const finishGoogle = (result: GoogleSignInResult) => {
    dispatch(setCredentials(result));
    const fallback = safeRedirectPath(searchParams.get("redirect"), homeFor(result.user));
    router.push(googlePortal === "user" ? googleSignInDestination(result, fallback) : fallback);
  };

  /** Admins land in the portal they signed in from, if their role can use it. */
  const finishAdmin = (user: User) => {
    const home = PORTAL_HOME[googlePortal];
    router.push(safeRedirectPath(searchParams.get("redirect"), home === "/" || canUseAllPortals(user.role) ? home : "/admin"));
  };

  const onSubmit = async (values: LoginFormValues) => {
    try {
      finish(await login(values).unwrap());
    } catch (err) {
      const data = (err as { data?: Partial<UnverifiedLoginError> & { code?: string } } | undefined)?.data;
      if (data?.code === "USE_ADMIN_PORTAL") {
        try {
          await admin.start(values);
        } catch (adminErr) {
          setError("root", { message: normalizeApiError(adminErr as never).message });
        }
        return;
      }
      if (data?.requiresVerification) {
        setUnverifiedEmail(data.email ?? values.email);
        return;
      }
      setError("root", { message: normalizeApiError(err as never).message });
    }
  };

  if (admin.pending) return <AdminCodeStep pending={admin.pending} onSignedIn={finishAdmin} onCancel={admin.cancel} />;

  if (unverifiedEmail) {
    return (
      <>
        <AuthHeading title="Verify your email" sub="This account isn’t verified yet. Tap the link we sent, then come back to sign in." />
        <ResendVerificationNotice email={unverifiedEmail} />
        <button type="button" className="btn btn-bare mt-6 text-[14px] font-semibold" onClick={() => setUnverifiedEmail(null)}>
          <Icon name="arrowLeft" size={15} /> Back to sign in
        </button>
      </>
    );
  }

  return (
    <>
      <AuthHeading title={heading} sub={subtext} />

      {searchParams.get("verified") === "true" && (
        <Notice tone="success" className="mb-6" title="Email verified">
          You’re all set. Sign in to continue.
        </Notice>
      )}
      {searchParams.get("reset") === "1" && (
        <Notice tone="success" className="mb-6" title="Password updated">
          Sign in with your new password.
        </Notice>
      )}

      <GoogleSignInButton portal={googlePortal} text="signin_with" onAuthenticated={finishGoogle} />

      {allowPhone && (
        <div className="segmented mb-6 w-full">
          <button type="button" className="flex-1" data-active={mode === "password"} onClick={() => setMode("password")}>
            Email & password
          </button>
          <button type="button" className="flex-1" data-active={mode === "phone"} onClick={() => setMode("phone")}>
            Phone code
          </button>
        </div>
      )}

      {mode === "phone" ? (
        <PhoneOtpFlow purpose="login" onAuthenticated={finish} />
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <TextInput
            label="Email"
            icon="mail"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register("email")}
          />
          <PasswordInput
            label="Password"
            autoComplete="current-password"
            placeholder="••••••••"
            error={errors.password?.message}
            aside={
              <Link href="/forgot-password" className="text-[12.5px] font-semibold text-mute hover:text-ink">
                Forgot?
              </Link>
            }
            {...register("password")}
          />
          {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
          <button type="submit" className="btn btn-primary btn-lg btn-block !mt-6" disabled={isLoading}>
            {isLoading ? <Spinner size={18} /> : (<>Sign in <Icon name="arrowRight" size={17} /></>)}
          </button>
        </form>
      )}

      <p className="mt-8 text-center text-[14px] text-mute">
        {signupPrompt}{" "}
        <Link href={signupHref} className="font-semibold text-ink t-link">
          {signupLabel}
        </Link>
      </p>
    </>
  );
}
