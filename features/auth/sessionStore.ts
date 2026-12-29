import type { AuthSession } from "./types";

/**
 * Where sign-ins are kept in this browser: one per account, so someone signed
 * in as an admin in one tab and a customer in another keeps both. Each tab
 * remembers its own account; a new tab opens as the last one that signed in.
 */
const LATEST_KEY = "tummytime_session";
const TAB_KEY = "tummytime_tab_account";
const sessionKey = (userId: string) => `${LATEST_KEY}:${userId}`;

type Stored = AuthSession & { userId: string };

function parse<T>(raw: string | null): Partial<T> {
  try {
    return (JSON.parse(raw ?? "{}") ?? {}) as Partial<T>;
  } catch {
    return {};
  }
}

/** The account a token belongs to, for sessions saved before accounts were kept apart. */
function accountOf(accessToken: string): string {
  try {
    const payload = accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return (JSON.parse(atob(payload)) as { id?: string }).id ?? "unknown";
  } catch {
    return "unknown";
  }
}

export function readSession(userId: string): Stored | null {
  const saved = parse<AuthSession>(localStorage.getItem(sessionKey(userId)));
  if (!saved.accessToken) return null;
  return { accessToken: saved.accessToken, refreshToken: saved.refreshToken ?? "", expiresAt: saved.expiresAt ?? 0, userId };
}

export function writeSession(userId: string, { accessToken, refreshToken, expiresAt }: AuthSession) {
  localStorage.setItem(sessionKey(userId), JSON.stringify({ accessToken, refreshToken, expiresAt }));
}

/** This tab now uses this account, and so will new tabs. */
export function signInTab(userId: string, session: AuthSession) {
  writeSession(userId, session);
  if (userId !== "unknown") localStorage.removeItem(sessionKey("unknown"));
  sessionStorage.setItem(TAB_KEY, userId);
  localStorage.setItem(LATEST_KEY, JSON.stringify({ userId }));
}

/** Forgets one account. Other accounts stay signed in. */
export function forgetSession(userId: string) {
  localStorage.removeItem(sessionKey(userId));
  if (sessionStorage.getItem(TAB_KEY) === userId) sessionStorage.removeItem(TAB_KEY);
  if (parse<Stored>(localStorage.getItem(LATEST_KEY)).userId === userId) localStorage.removeItem(LATEST_KEY);
}

/** The sign-in this tab should open with. */
export function restoreSession(): Stored | null {
  const mine = sessionStorage.getItem(TAB_KEY);
  const own = mine ? readSession(mine) : null;
  if (own) return own;

  const latest = parse<Stored>(localStorage.getItem(LATEST_KEY));
  if (latest.accessToken) {
    const userId = accountOf(latest.accessToken);
    // An unknown age: treated as current, and renewed if the server refuses it.
    signInTab(userId, { accessToken: latest.accessToken, refreshToken: latest.refreshToken ?? "", expiresAt: latest.expiresAt ?? Date.now() + 60_000 });
    return readSession(userId);
  }
  const session = latest.userId ? readSession(latest.userId) : null;
  if (session) sessionStorage.setItem(TAB_KEY, session.userId);
  return session;
}
