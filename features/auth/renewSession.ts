import type { AuthSession } from "./types";
import { readSession, writeSession } from "./sessionStore";

/** Renew a little early, so a request never leaves with a token about to run out. */
const EARLY_MS = 30_000;
export const isStale = (session: AuthSession) => session.expiresAt - EARLY_MS <= Date.now();

export type Renewal =
  | { outcome: "renewed"; session: AuthSession }
  /** The server refused, or the account was signed out in another tab. */
  | { outcome: "ended" }
  /** The server couldn't be reached. The sign-in may still be good. */
  | { outcome: "unavailable" };

export type RefreshCall = (refreshToken: string) => Promise<{ session?: AuthSession; status?: number | string }>;

const running = new Map<string, Promise<Renewal>>();

async function renew(userId: string, usedToken: string, refresh: RefreshCall): Promise<Renewal> {
  const saved = readSession(userId);
  if (!saved) return { outcome: "ended" };
  // Another tab got there first.
  if (saved.accessToken !== usedToken && !isStale(saved)) return { outcome: "renewed", session: saved };
  if (!saved.refreshToken) return { outcome: "ended" };
  const { session, status } = await refresh(saved.refreshToken);
  if (session) {
    // Signed out while this was on its way: don't bring it back.
    if (!readSession(userId)) return { outcome: "ended" };
    writeSession(userId, session);
    return { outcome: "renewed", session };
  }
  return { outcome: status === 401 || status === 403 ? "ended" : "unavailable" };
}

/** Swaps an expiring session for a new one. Only one runs at a time per account, across every tab. */
export function renewSession(userId: string, usedToken: string, refresh: RefreshCall): Promise<Renewal> {
  const current = running.get(userId);
  if (current) return current;
  const work = () => renew(userId, usedToken, refresh);
  const job = (async () => {
    try {
      return (await (navigator.locks ? navigator.locks.request(`tummytime_renew:${userId}`, work) : work())) as Renewal;
    } catch {
      return { outcome: "unavailable" } as const;
    }
  })();
  running.set(userId, job);
  void job.finally(() => running.delete(userId));
  return job;
}
