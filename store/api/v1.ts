import type { BaseQueryFn, FetchArgs, FetchBaseQueryError, QueryReturnValue } from "@reduxjs/toolkit/query/react";
import { isDevMode } from "@/lib/dev/devMode";
import { toQueryError } from "@/lib/utils/apiError";

type FetchWithBQ = (arg: string | FetchArgs) => ReturnType<BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError>>;

/**
 * Builds an RTK Query `queryFn` for a TMT-BE-V1 /api/v1 endpoint.
 *
 * These Sprint 1/2 endpoints have no mock adapter: in mock mode they fail
 * with a clear, human message instead of firing a relative request at the
 * Next.js dev server. Point NEXT_PUBLIC_API_URL at the gateway to use them.
 */
export function v1<Arg, Res>(
  build: (arg: Arg) => string | FetchArgs,
  pick: (data: unknown, arg: Arg) => Res = (d) => d as Res,
) {
  return async (
    arg: Arg,
    _api: unknown,
    _extra: unknown,
    fetchWithBQ: FetchWithBQ,
  ): Promise<QueryReturnValue<Res, FetchBaseQueryError, undefined>> => {
    try {
      if (isDevMode) {
        return {
          error: {
            status: "CUSTOM_ERROR",
            error: "Backend not connected",
            data: { message: "This screen needs the live API. Set NEXT_PUBLIC_API_URL to the TummyTime gateway." },
          } as FetchBaseQueryError,
        };
      }
      const result = await fetchWithBQ(build(arg));
      if (result.error) return { error: result.error };
      return { data: pick(result.data, arg) as Res };
    } catch (error) {
      return { error: toQueryError(error) };
    }
  };
}

/** Serialises a params object into a query string, skipping empty values. */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}
