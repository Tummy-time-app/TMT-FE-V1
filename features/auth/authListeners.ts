import { listenerMiddleware } from "@/store/listenerMiddleware";
import type { RootState } from "@/store";
import { setCredentials, loggedOut, sessionExpired } from "./authSlice";
import { forgetSession, signInTab } from "./sessionStore";

// Keep the sign-in in this browser whenever it's set...
listenerMiddleware.startListening({
  actionCreator: setCredentials,
  effect: (action) => {
    if (typeof window === "undefined") return;
    signInTab(action.payload.user.id, action.payload.session);
  },
});

// ...and forget it, for this account only, on logout or expiry.
listenerMiddleware.startListening({
  matcher: (action): action is ReturnType<typeof loggedOut> | ReturnType<typeof sessionExpired> =>
    action.type === loggedOut.type || action.type === sessionExpired.type,
  effect: (_action, api) => {
    if (typeof window === "undefined") return;
    const { accountId } = (api.getOriginalState() as RootState).auth;
    if (accountId) forgetSession(accountId);
  },
});
