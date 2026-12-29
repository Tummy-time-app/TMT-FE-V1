import type { RootState } from "@/store";
import type { FetchBaseQueryError } from "@reduxjs/toolkit/query/react";
import { baseApi } from "@/store/api/baseApi";
import { isDevMode } from "@/lib/dev/devMode";
import { toQueryError } from "@/lib/utils/apiError";
import { mockAddRole, mockGetSession, mockLogin, mockRegister, mockResendVerification } from "@/lib/mocks/auth.mock";
import type {
  AuthResponse,
  LoginCredentials,
  RegisterPayload,
  RegisterResult,
  User,
} from "./types";

/**
 * ═══════════════════════════════════════════════════════════════════════
 * TMT-BE-V1's user-service (see services/user-service/src/routes/auth.ts —
 * the wired-up router; routes/auth.route.ts is a dead, unmounted stub, don't
 * trust it) is a plain Express + jsonwebtoken auth: no Supabase, no NestJS,
 * no /api/v1 prefix, no password-reset, and *no route is actually
 * protected* — shared/src/middleware/auth.ts's authenticateJWT exists but
 * isn't applied anywhere server-side yet.
 *
 * Access tokens live 15 minutes, refresh tokens 7 days (both JWTs signed
 * with the same payload: {id, email, name, role}) — see user-service's
 * generateTokens(). GET /users/me only decodes whichever access token you
 * send it; it does NOT hit the DB, so the `phone`/`isEmailVerified` fields
 * (never in the JWT payload) disappear after a session restore even though
 * they were present right after login/register. That's a backend gap, not
 * a bug here.
 *
 * Email verification IS now real (added on origin/staging after this file
 * was first written — the local TMT-BE-V1 checkout needs `git pull` to see
 * it in services/user-service/src/routes/auth.ts):
 * - POST /users/register always creates the account unverified and returns
 *   RegisterResult (message + requiresVerification: true + user) — no
 *   tokens at all, not even a degraded session. The account only becomes
 *   usable once the user clicks the link user-service emailed them.
 * - GET /users/verify-email?token=... does the actual verifying. It's
 *   handled entirely server-side (redirects the browser to
 *   `${FRONTEND_URL}/?verified=true` or `?verified=false&error=...`) — no
 *   frontend route calls this directly, but "/" needs to read that query
 *   param and show the result (see components/landing/VerifiedBanner.tsx).
 * - POST /users/login 403s with UnverifiedLoginError (error +
 *   requiresVerification: true + email) instead of issuing a session when
 *   isEmailVerified is still false — LoginForm branches on that shape.
 * - POST /users/resend-verification re-sends the link for a given email.
 * ═══════════════════════════════════════════════════════════════════════
 */

/** Mirrors user-service's generateTokens() access-token lifetime. */
export const ACCESS_TOKEN_TTL_MS = 15 * 60 * 1000;

/** The exact envelope a *verified* POST /users/login returns. */
export interface BackendAuthResponse {
  message: string;
  accessToken: string;
  refreshToken: string;
  /** Same value as accessToken — the backend sends it twice for convenience. */
  token: string;
  user: User;
}

export function toAuthResponse(body: BackendAuthResponse): AuthResponse {
  return {
    user: body.user,
    session: {
      accessToken: body.accessToken,
      refreshToken: body.refreshToken,
      expiresAt: Date.now() + ACCESS_TOKEN_TTL_MS,
    },
  };
}

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<AuthResponse, LoginCredentials>({
      queryFn: async (credentials, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockLogin(credentials) };

          const result = await fetchWithBQ({
            url: "/api/users/login",
            method: "POST",
            body: credentials,
          });
          if (result.error) return { error: result.error };
          return { data: toAuthResponse(result.data as BackendAuthResponse) };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      invalidatesTags: ["Auth"],
    }),

    /** Never returns a session — see this file's doc comment. */
    register: builder.mutation<RegisterResult, RegisterPayload>({
      queryFn: async (payload, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockRegister(payload) };

          const result = await fetchWithBQ({
            url: "/api/users/register",
            method: "POST",
            body: payload,
          });
          if (result.error) return { error: result.error };
          return { data: result.data as RegisterResult };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
    }),

    /** Re-sends the verification link for an unverified account. */
    resendVerification: builder.mutation<{ message: string }, { email: string }>({
      queryFn: async ({ email }, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockResendVerification(email) };

          const result = await fetchWithBQ({
            url: "/api/users/resend-verification",
            method: "POST",
            body: { email },
          });
          if (result.error) return { error: result.error };
          return { data: result.data as { message: string } };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
    }),

    /**
     * Google sign-in (TMT-BE-V1 POST /api/v1/{user,vendor,rider}/auth/google).
     * Takes the ID token ("credential") from Google's button and returns a
     * normal session. The first sign-in creates the account, so consent
     * versions are always sent; the backend only records them for new
     * accounts. `requiresPhone` is true when the account has no phone yet.
     */
    googleSignIn: builder.mutation<
      AuthResponse & { isNewUser: boolean; requiresPhone: boolean },
      GoogleSignInPayload
    >({
      queryFn: async ({ portal, ...body }, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) {
            return {
              error: {
                status: "CUSTOM_ERROR",
                error: "Backend not connected",
                data: { message: "Google sign-in needs the live API. Set NEXT_PUBLIC_API_URL to the TummyTime gateway." },
              } as FetchBaseQueryError,
            };
          }
          let result = await fetchWithBQ({ url: `/api/v1/${portal}/auth/google`, method: "POST", body });
          // An existing account without this portal's role: sign in anyway, and the portal offers to add it.
          if ((result.error?.data as { code?: string } | undefined)?.code === "WRONG_PORTAL") {
            result = await fetchWithBQ({ url: "/api/v1/user/auth/google", method: "POST", body });
          }
          if (result.error) return { error: result.error };
          const data = result.data as BackendAuthResponse & { isNewUser?: boolean; requiresPhone?: boolean };
          return {
            data: {
              ...toAuthResponse(data),
              isNewUser: Boolean(data.isNewUser),
              requiresPhone: Boolean(data.requiresPhone),
            },
          };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      invalidatesTags: ["Auth"],
    }),

    /**
     * Adds the rider or store owner role to the signed-in account, then
     * refreshes the session so its token carries the new role.
     */
    addRole: builder.mutation<AuthResponse, { role: "rider" | "vendor_owner" }>({
      queryFn: async ({ role }, api, _extra, fetchWithBQ) => {
        try {
          const { user, session } = (api.getState() as RootState).auth;
          if (isDevMode) return { data: await mockAddRole(user?.id ?? "", role) };

          const added = await fetchWithBQ({ url: "/api/v1/user/auth/roles", method: "POST", body: { role } });
          if (added.error) return { error: added.error };
          const refreshed = await fetchWithBQ({
            url: "/api/v1/user/auth/refresh",
            method: "POST",
            body: { refreshToken: session?.refreshToken },
          });
          if (refreshed.error) return { error: refreshed.error };
          const tokens = refreshed.data as Omit<BackendAuthResponse, "user">;
          return { data: toAuthResponse({ ...tokens, user: (added.data as { user: User }).user }) };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
    }),

    /**
     * Validates a persisted access token and returns the current user.
     * Used by AuthProvider on boot. Since GET /users/me can't refresh a
     * dead token itself, a 401 here is followed by one POST /users/refresh
     * attempt (when a refresh token is available) before giving up.
     */
    getSession: builder.query<AuthResponse, { accessToken: string; refreshToken?: string }>({
      queryFn: async ({ accessToken, refreshToken }, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockGetSession(accessToken) };

          const me = await fetchWithBQ({
            url: "/api/users/me",
            headers: { Authorization: `Bearer ${accessToken}` },
          });

          if (!me.error) {
            const { user } = me.data as { user: User };
            return {
              data: {
                user,
                session: { accessToken, refreshToken: refreshToken ?? "", expiresAt: Date.now() + ACCESS_TOKEN_TTL_MS },
              },
            };
          }

          if (!refreshToken) return { error: me.error };

          const refreshed = await fetchWithBQ({
            url: "/api/users/refresh",
            method: "POST",
            body: { refreshToken },
          });
          if (refreshed.error) return { error: refreshed.error };
          const refreshedTokens = refreshed.data as { accessToken: string; refreshToken: string };

          const retryMe = await fetchWithBQ({
            url: "/api/users/me",
            headers: { Authorization: `Bearer ${refreshedTokens.accessToken}` },
          });
          if (retryMe.error) return { error: retryMe.error };
          const { user } = retryMe.data as { user: User };

          return {
            data: {
              user,
              session: {
                accessToken: refreshedTokens.accessToken,
                refreshToken: refreshedTokens.refreshToken,
                expiresAt: Date.now() + ACCESS_TOKEN_TTL_MS,
              },
            },
          };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      providesTags: ["Auth"],
    }),
  }),
  overrideExisting: false,
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useResendVerificationMutation,
  useGoogleSignInMutation,
  useAddRoleMutation,
  useLazyGetSessionQuery,
} = authApi;

/** Which user-service portal a Google sign-in targets. */
export type GooglePortal = "user" | "vendor" | "rider";

export interface GoogleSignInPayload {
  portal: GooglePortal;
  idToken: string;
  termsVersion: string;
  privacyVersion: string;
  deviceId?: string;
  deviceName?: string;
}
