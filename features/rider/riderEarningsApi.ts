import { baseApi } from "@/store/api/baseApi";
import { v1 } from "@/store/api/v1";
import type { RiderEarnings } from "./types";

/** order-service riderEarnings.ts: the signed-in rider's own pay and payouts. */
export const riderEarningsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** Takes the rider's id only so each account has its own cache. */
    getRiderEarnings: builder.query<RiderEarnings, string>({
      queryFn: v1(() => "/api/v1/rider/earnings"),
      providesTags: ["RiderEarnings"],
    }),
  }),
  overrideExisting: false,
});

export const { useGetRiderEarningsQuery } = riderEarningsApi;
