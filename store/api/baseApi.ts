import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import { env } from "@/config/env";
import { isApiUrlMissingInProduction } from "@/lib/dev/devMode";
import { sessionExpired, sessionRenewed } from "@/features/auth/authSlice";
import { isStale, renewSession } from "@/features/auth/renewSession";
import type { RootState } from "../index";

/**
 * TMT-BE-V1 is a set of independently-deployed microservices, each also
 * fronted by an API gateway that proxies /api/users/*, /api/restaurants/*,
 * /api/orders/*, /api/notifications/* to them (see TMT-BE-V1/api-gateway/
 * src/index.ts). Every feature API slice writes its FULL path including the
 * resource prefix, e.g. "/api/users/me" — no /api/v1 prefix anywhere.
 *
 * Each service also has its own standalone Render URL (surfaced by the
 * gateway's own GET /health, whose `routes` object lists exactly these) and
 * expects that same "/api/<resource>/..." path at its own root — so calling
 * a service directly needs no path changes, only a different origin.
 * `resolveUrl` below picks the most specific configured origin for a given
 * path (its own service URL if set, else the shared gateway), which is what
 * turns a relative "/api/users/login" into an absolute URL before it ever
 * reaches `fetchBaseQuery`.
 */
const SERVICE_ROUTES: readonly (readonly [prefix: string, url: string])[] = [
  ["/api/users", env.userServiceUrl],
  ["/api/restaurants", env.restaurantServiceUrl],
  ["/api/orders", env.orderServiceUrl],
  ["/api/notifications", env.notificationServiceUrl],
  ["/api/rewards", env.rewardsServiceUrl],
  // Rider sub-resources are split across three services — order matters
  // here since resolveUrl uses the first prefix match.
  ["/api/rider/profile", env.userServiceUrl],
  ["/api/rider/auth", env.userServiceUrl],
  ["/api/rider/orders", env.orderServiceUrl],
  ["/api/rider/earnings", env.rewardsServiceUrl],
  // Admin sub-resources are likewise split across four services.
  ["/api/admin/users", env.userServiceUrl],
  ["/api/admin/riders", env.userServiceUrl],
  ["/api/admin/auth", env.userServiceUrl],
  ["/api/admin/orders", env.orderServiceUrl],
  ["/api/admin/restaurants", env.restaurantServiceUrl],
  ["/api/admin/rewards", env.rewardsServiceUrl],
  // Versioned (/api/v1) surface — Sprint 1/2 endpoints. Same per-service
  // split as the gateway's own routing table (TMT-BE-V1/api-gateway/src/app.ts).
  ["/api/v1/user/auth", env.userServiceUrl],
  ["/api/v1/vendor/auth", env.userServiceUrl],
  ["/api/v1/rider/auth", env.userServiceUrl],
  ["/api/v1/user/addresses", env.userServiceUrl],
  ["/api/v1/user/restaurants", env.restaurantServiceUrl],
  ["/api/v1/user/locations", env.restaurantServiceUrl],
  ["/api/v1/user/home", env.restaurantServiceUrl],
  ["/api/v1/user/search", env.restaurantServiceUrl],
  ["/api/v1/user/orders", env.orderServiceUrl],
  ["/api/v1/user/cart", env.orderServiceUrl],
  ["/api/v1/user/checkout", env.orderServiceUrl],
  ["/api/v1/user/payments", env.orderServiceUrl],
  ["/api/v1/vendor/staff", env.userServiceUrl],
  ["/api/v1/vendor/restaurants", env.restaurantServiceUrl],
  ["/api/v1/rider/onboarding", env.userServiceUrl],
  ["/api/v1/rider/profile", env.userServiceUrl],
  ["/api/v1/admin/restaurants", env.restaurantServiceUrl],
  ["/api/v1/admin/locations", env.restaurantServiceUrl],
  ["/api/v1/admin/orders", env.orderServiceUrl],
  ["/api/v1/admin", env.userServiceUrl],
];

/**
 * Resolves a feature API slice's relative path (e.g. "/api/users/login")
 * to an absolute URL against that resource's own service, falling back to
 * the shared gateway (`env.apiUrl`) when that service's URL isn't
 * configured — same behavior as before per-service URLs existed.
 */
function resolveUrl(path: string): string {
  const [, matchedServiceUrl] = SERVICE_ROUTES.find(([prefix]) => path.startsWith(prefix)) ?? [];
  const base = matchedServiceUrl || env.apiUrl;
  return base ? `${base.replace(/\/+$/, "")}${path}` : path;
}

/** fetchBaseQuery treats any URL starting with "http" as absolute and ignores `baseUrl` for it. */
function withResolvedUrl(args: string | FetchArgs): string | FetchArgs {
  return typeof args === "string" ? resolveUrl(args) : { ...args, url: resolveUrl(args.url) };
}

const rawBaseQuery = fetchBaseQuery({
  // Only ever hit for a path resolveUrl couldn't turn absolute (no service
  // URL AND no gateway URL configured) — see withResolvedUrl above, which
  // every request goes through first.
  baseUrl: env.apiUrl ? env.apiUrl.replace(/\/+$/, "") : env.apiUrl,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.session?.accessToken;
    if (token) headers.set("Authorization", `Bearer ${token}`);
    headers.set("Content-Type", "application/json");
    return headers;
  },
});

/** How long user-service's access tokens last. */
export const ACCESS_TOKEN_TTL_MS = 15 * 60 * 1000;

/** The server's words for a missing, expired or ended session, as opposed to, say, a wrong password. */
function isSessionRefused(error: FetchBaseQueryError | undefined): boolean {
  const reason = (error?.data as { error?: unknown } | undefined)?.error;
  return error?.status === 401 && typeof reason === "string" && /^(Unauthorized|Authentication required)/.test(reason);
}

/**
 * Wraps the raw fetch base query so sessions look after themselves: an expired
 * one is renewed and the request sent again, and only when the server refuses
 * to renew it is the person signed out. Features never handle auth expiry.
 *
 * Also guards against the production-with-no-backend state: if no backend
 * URL at all was set at build/deploy time, every request short-circuits
 * with a clear config error instead of either firing a broken relative
 * fetch or (see lib/dev/devMode.ts) silently falling back to the mock
 * adapter's localStorage-backed data.
 */
const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions
) => {
  if (isApiUrlMissingInProduction) {
    return {
      error: {
        status: "CUSTOM_ERROR",
        error: "No backend URL is configured",
        data: { message: "This app isn't connected to a backend right now. Please try again later." },
      } as FetchBaseQueryError,
    };
  }
  const auth = () => (api.getState() as RootState).auth;
  const send = () => rawBaseQuery(withResolvedUrl(args), api, extraOptions);
  const { accountId } = auth();

  /** Resolves to whether there is now a session worth sending a request with. */
  const renew = async (usedToken: string): Promise<boolean> => {
    if (!accountId) return false;
    const renewal = await renewSession(accountId, usedToken, async (refreshToken) => {
      const { data, error } = await rawBaseQuery(
        withResolvedUrl({ url: "/api/users/refresh", method: "POST", body: { refreshToken }, timeout: 90_000 }),
        // Not tied to this request: other requests and tabs may be waiting for the same answer.
        { ...api, signal: new AbortController().signal },
        extraOptions
      );
      if (error) return { status: error.status };
      const tokens = data as { accessToken: string; refreshToken: string };
      return { session: { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, expiresAt: Date.now() + ACCESS_TOKEN_TTL_MS } };
    });
    // Someone else may have signed in here meanwhile.
    if (auth().accountId !== accountId) return false;
    if (renewal.outcome === "renewed") api.dispatch(sessionRenewed({ session: renewal.session, accountId }));
    if (renewal.outcome === "ended") api.dispatch(sessionExpired());
    return renewal.outcome === "renewed";
  };

  // Renewing first matters: some endpoints treat an expired session as a guest instead of refusing it.
  const before = auth().session;
  const renewedEarly = before && isStale(before) ? await renew(before.accessToken) : undefined;

  const used = auth().session?.accessToken;
  const result = await send();
  if (!used || renewedEarly !== undefined || !isSessionRefused(result.error)) return result;
  return (await renew(used)) ? send() : result;
};

/**
 * Single root RTK Query API. Feature API slices call `baseApi.injectEndpoints`
 * rather than creating their own `createApi` instance, so everything shares
 * one cache, one middleware, and one tag registry.
 */
export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  // Kept to exactly what's actually built against TMT-BE-V1's real surface
  // (customer-facing subset — see restaurantsApi.ts/ordersApi.ts's doc
  // comments) rather than the speculative full domain list the `frontend`
  // branch's ported code assumed (Wallet/Payouts/Referrals/... don't exist
  // as endpoints anywhere in this backend). Shops/Groceries/Markets are
  // filtered views over the same "Restaurants" tag (businessType-tagged
  // rows in the same table) rather than separate tag types — see the
  // marketplace-expansion plan's Phase C. Wallet/Cashback/Loyalty/
  // FreeDelivery are a real exception: TMT-BE-V1 has a real rewards-service
  // behind these (see features/rewards/rewardsApi.ts's doc comment).
  tagTypes: [
    "Auth",
    "Restaurants",
    "MenuItems",
    "Orders",
    "Notifications",
    "VendorStores",
    "Categories",
    "Inventory",
    "ShopperRequests",
    "Promotions",
    "Reviews",
    "StorePayouts",
    "VendorStaff",
    "Wallet",
    "Cashback",
    "Loyalty",
    "FreeDelivery",
    "RiderProfile",
    "RiderEarnings",
    "Users",
    "AdminRewards",
    "Sessions",
    "Consents",
    "Addresses",
    "HomeFeed",
    "RiderOnboarding",
    "MenuAudit",
    "Approvals",
    "AuditLogs",
    "PlatformConfig",
    "Rbac",
    "Zones",
    "Synonyms",
    "AdminAnalytics",
  ],
  endpoints: () => ({}),
});
