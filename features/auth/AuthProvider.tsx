"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useAppDispatch } from "@/store/hooks";
import { authApi } from "./authApi";
import { restorationFailed, restoring, setCredentials } from "./authSlice";
import { restoreSession } from "./sessionStore";

/** The server may be waking up. A slow start mustn’t look like being signed out. */
const RETRY_MS = [2_000, 5_000, 10_000, 20_000];

/**
 * Restores a persisted session on app boot. Runs in the background —
 * public pages render immediately; it's up to protected route layouts
 * (customer/vendor/rider/admin) to read `useAuth().isSessionLoading` and
 * hold off rendering gated content until it resolves.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const hasInitialized = useRef(false);

  useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;

    const saved = restoreSession();
    if (!saved) {
      dispatch(restorationFailed());
      return;
    }
    dispatch(restoring({ session: saved, accountId: saved.userId }));

    // The API layer renews the session if it has run out, or ends it if the server refuses.
    const check = async (attempt = 0): Promise<void> => {
      const { data, error } = await dispatch(authApi.endpoints.getSession.initiate(undefined, { subscribe: false, forceRefetch: true }));
      if (data) {
        dispatch(setCredentials(data));
        return;
      }
      const status = (error as { status?: unknown } | undefined)?.status;
      if (status === 401 || status === 403 || attempt >= RETRY_MS.length) {
        dispatch(restorationFailed());
        return;
      }
      await new Promise((r) => setTimeout(r, RETRY_MS[attempt]));
      return check(attempt + 1);
    };
    void check();
  }, [dispatch]);

  return <>{children}</>;
}
