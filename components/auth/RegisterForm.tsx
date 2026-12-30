"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useRegisterMutation, type GooglePortal } from "@/features/auth/authApi";
import { setCredentials } from "@/features/auth/authSlice";
import { useAuth } from "@/features/auth/hooks";
import { defaultRouteForRole } from "@/features/auth/roleHome";
import { registerSchema, type RegisterFormValues } from "@/features/auth/schemas";
import type { AuthResponse, RegisterPayload } from "@/features/auth/types";
import { normalizeApiError } from "@/lib/utils/apiError";
import { useAppDispatch } from "@/store/hooks";
import { Notice, PasswordInput, TextInput } from "@/components/ds/Form";
import { Spinner } from "@/components/ds/Feedback";
import { Icon } from "@/components/ds/Icon";
import { cn } from "@/lib/utils/cn";
import { AuthHeading } from "./AuthShell";
import { GoogleSignInButton, googleSignInDestination, type GoogleSignInResult } from "./GoogleSignInButton";
import { PHONE_CODES_ENABLED, PhoneOtpFlow } from "./PhoneOtpFlow";
import { ResendVerificationNotice } from "./ResendVerificationNotice";

function strength(pw: string): number {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s++;
  return s;
}

export function RegisterForm({
  role = "customer",
  redirectTo,
  heading = "Pull up a chair.",
  sub = "Create your TummyTime account in under a minute.",
  loginHref = "/login",
}: {
  role?: RegisterPayload["role"];
  redirectTo?: string;
  heading?: string;
  sub?: string;
  loginHref?: string;
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [registerUser, { isLoading }] = useRegisterMutation();
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [mode, setMode] = useState<"email" | "phone">("email");
  const [agreed, setAgreed] = useState(false);
  const [accountExists, setAccountExists] = useState(false);
  const { user, isAuthenticated } = useAuth();

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<RegisterFormValues>({ resolver: zodResolver(registerSchema) });
  const pw = watch("password") ?? "";
  const score = strength(pw);

  const onSubmit = async (values: RegisterFormValues) => {
    if (!agreed) {
      setError("root", { message: "Please accept the Terms and Privacy Policy to continue." });
      return;
    }
    setAccountExists(false);
    try {
      const { confirmPassword: _c, ...rest } = values;
      await registerUser({ ...rest, role }).unwrap();
      setSubmittedEmail(values.email);
    } catch (err) {
      if ((err as { data?: { code?: string } } | undefined)?.data?.code === "ACCOUNT_ALREADY_EXISTS") setAccountExists(true);
      else setError("root", { message: normalizeApiError(err as never).message });
    }
  };

  const googlePortal: GooglePortal = role === "rider" ? "rider" : role === "customer" ? "user" : "vendor";
  const finishGoogle = (result: GoogleSignInResult) => {
    dispatch(setCredentials(result));
    const fallback = redirectTo ?? defaultRouteForRole(result.user.role);
    router.push(role === "customer" ? googleSignInDestination(result, fallback) : fallback);
  };

  const finishOtp = (r: AuthResponse) => {
    dispatch(setCredentials(r));
    router.push(redirectTo ?? defaultRouteForRole(r.user.role));
  };

  if (submittedEmail) {
    const verifiedLoginHref = redirectTo ? `${loginHref}?redirect=${encodeURIComponent(redirectTo)}` : loginHref;
    return (
      <>
        <AuthHeading title="Check your inbox" sub="We sent a verification link. Tap it to activate your account, then sign in." />
        <ResendVerificationNotice email={submittedEmail} />
        <div className="mt-6 flex items-center justify-between text-[14px]">
          <button type="button" className="btn btn-bare font-semibold" onClick={() => setSubmittedEmail(null)}>
            <Icon name="arrowLeft" size={15} /> Wrong email?
          </button>
          <Link href={verifiedLoginHref} className="font-semibold t-link">
            Already verified? Sign in
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <AuthHeading title={heading} sub={sub} />

      {isAuthenticated && user && role !== "customer" && (
        <Notice tone="info" className="mb-6" title={`You’re signed in as ${user.name}`}>
          You can use this account, no new sign-up needed.{" "}
          <Link href={role === "rider" ? "/rider" : "/vendor"} className="t-link font-semibold">
            Continue with this account
          </Link>
        </Notice>
      )}

      <GoogleSignInButton portal={googlePortal} text="signup_with" onAuthenticated={finishGoogle} />

      {PHONE_CODES_ENABLED && role === "customer" && (
        <div className="segmented mb-6 w-full">
          <button type="button" className="flex-1" data-active={mode === "email"} onClick={() => setMode("email")}>
            With email
          </button>
          <button type="button" className="flex-1" data-active={mode === "phone"} onClick={() => setMode("phone")}>
            With phone
          </button>
        </div>
      )}

      {mode === "phone" && role === "customer" ? (
        <PhoneOtpFlow purpose="register" onAuthenticated={finishOtp} />
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <TextInput label="Full name" icon="user" autoComplete="name" placeholder="Ada Obi" error={errors.name?.message} {...register("name")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Email" icon="mail" type="email" autoComplete="email" placeholder="you@example.com" error={errors.email?.message} {...register("email")} />
            <TextInput label="Phone" icon="phone" type="tel" autoComplete="tel" placeholder="0803 123 4567" error={errors.phone?.message} {...register("phone")} />
          </div>
          <PasswordInput label="Password" autoComplete="new-password" placeholder="At least 8 characters" error={errors.password?.message} {...register("password")} />
          <div className="-mt-1 flex gap-1.5" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={cn(
                  "h-1 flex-1 rounded-full transition-colors duration-300",
                  i < score ? (score <= 1 ? "bg-pepper" : score <= 2 ? "bg-palm" : "bg-leaf-bright") : "bg-paper-3",
                )}
              />
            ))}
          </div>
          <PasswordInput label="Confirm password" autoComplete="new-password" placeholder="Type it again" error={errors.confirmPassword?.message} {...register("confirmPassword")} />
          <label className="flex cursor-pointer items-start gap-3 text-[13.5px] text-ink-3">
            <input type="checkbox" className="check mt-0.5" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>
              I agree to the <Link href="/help" className="t-link font-semibold text-ink">Terms</Link> and{" "}
              <Link href="/help" className="t-link font-semibold text-ink">Privacy Policy</Link>.
            </span>
          </label>
          {accountExists && (
            <Notice tone="error" title="You already have an account">
              This email or phone number is already on TummyTime.{" "}
              <Link href={loginHref} className="t-link font-semibold">
                Sign in
              </Link>{" "}
              {role === "customer" ? "to continue." : role === "rider" ? "with it and we’ll help you add riding to it." : "with it and we’ll help you add a store to it."}
            </Notice>
          )}
          {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
          <button type="submit" className="btn btn-primary btn-lg btn-block !mt-6" disabled={isLoading}>
            {isLoading ? <Spinner size={18} /> : (<>Create account <Icon name="arrowRight" size={17} /></>)}
          </button>
        </form>
      )}

      <p className="mt-8 text-center text-[14px] text-mute">
        Already have an account?{" "}
        <Link href={loginHref} className="font-semibold text-ink t-link">
          Sign in
        </Link>
      </p>
    </>
  );
}
