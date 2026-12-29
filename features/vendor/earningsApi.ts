import { baseApi } from "@/store/api/baseApi";
import { v1 } from "@/store/api/v1";
import type { StoreEarnings } from "./types";

/** order-service vendorOrders.ts: what a store is owed and has been paid. */
export const earningsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getStoreEarnings: builder.query<StoreEarnings, string>({
      queryFn: v1((restaurantId) => `/api/v1/vendor/orders/vendor/${restaurantId}/earnings`),
      providesTags: ["StorePayouts"],
    }),
  }),
  overrideExisting: false,
});

export const { useGetStoreEarningsQuery } = earningsApi;
