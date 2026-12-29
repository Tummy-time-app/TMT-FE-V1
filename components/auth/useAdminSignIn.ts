"use client";

import { useState } from "react";
import { useAdminLoginMutation, useAdminTotpSetupMutation } from "@/features/admin/governanceApi";
import type { PendingAdmin } from "./AdminCodeStep";

/** Checks an admin's password; AdminCodeStep finishes the sign-in while `pending` is set. */
export function useAdminSignIn() {
  const [pending, setPending] = useState<PendingAdmin | null>(null);
  const [login, { isLoading: loggingIn }] = useAdminLoginMutation();
  const [enrol, { isLoading: enrolling }] = useAdminTotpSetupMutation();

  /** Throws if the password is wrong. */
  const start = async (credentials: { email: string; password: string }) => {
    const result = await login(credentials).unwrap();
    const setup = result.totpEnrolled ? null : await enrol({ pendingToken: result.pendingToken }).unwrap();
    setPending({ login: result, setup });
  };

  return { pending, start, cancel: () => setPending(null), isLoading: loggingIn || enrolling };
}
