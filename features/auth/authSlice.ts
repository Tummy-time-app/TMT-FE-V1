import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AuthSession, User } from "./types";

export type AuthStatus = "idle" | "loading" | "authenticated" | "unauthenticated";

export interface AuthState {
  user: User | null;
  session: AuthSession | null;
  /** The account the session belongs to. Known before `user` while a saved sign-in is being restored. */
  accountId: string | null;
  status: AuthStatus;
}

const initialState: AuthState = {
  user: null,
  session: null,
  accountId: null,
  status: "idle",
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    /** Session restoration from a persisted token has started. */
    restoring(state, action: PayloadAction<{ session: AuthSession; accountId: string }>) {
      state.session = action.payload.session;
      state.accountId = action.payload.accountId;
      state.status = "loading";
    },
    /** No persisted session found, or restoration failed. */
    restorationFailed(state) {
      state.user = null;
      state.session = null;
      state.accountId = null;
      state.status = "unauthenticated";
    },
    setCredentials(state, action: PayloadAction<{ user: User; session: AuthSession }>) {
      state.user = action.payload.user;
      state.session = action.payload.session;
      state.accountId = action.payload.user.id;
      state.status = "authenticated";
    },
    /** The access token ran out and was swapped for a new one. */
    sessionRenewed(state, action: PayloadAction<{ session: AuthSession; accountId: string }>) {
      if (state.accountId === action.payload.accountId) state.session = action.payload.session;
    },
    /** The session can't be renewed any more — the API layer dispatches this centrally. */
    sessionExpired(state) {
      state.user = null;
      state.session = null;
      state.accountId = null;
      state.status = "unauthenticated";
    },
    loggedOut(state) {
      state.user = null;
      state.session = null;
      state.accountId = null;
      state.status = "unauthenticated";
    },
    /**
     * Patches the cached user's own profile fields after a successful
     * profile update. Not wired to a real endpoint yet — TMT-BE-V1's
     * user-service has no PATCH /users/me (see authApi.ts's doc comment) —
     * kept ready for when that endpoint exists.
     */
    patchProfile(state, action: PayloadAction<Partial<User>>) {
      if (state.user) Object.assign(state.user, action.payload);
    },
  },
});

export const { restoring, restorationFailed, setCredentials, sessionRenewed, sessionExpired, loggedOut, patchProfile } =
  authSlice.actions;
export default authSlice.reducer;
