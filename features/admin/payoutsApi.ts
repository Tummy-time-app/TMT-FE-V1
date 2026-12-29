import { baseApi } from "@/store/api/baseApi";
import { qs, v1 } from "@/store/api/v1";
import type { OwedAmount, StorePayout } from "@/features/vendor/types";
import type { Paginated } from "./types";

/** order-service adminPayouts.ts: paying stores by hand. */
export interface StoreOwed {
  restaurantId: string;
  name: string;
  bank: { bankCode: string; accountEnding: string; accountName: string | null; verified: boolean } | null;
  /** Past the holding period, so it can be paid now. */
  ready: OwedAmount;
  /** Delivered too recently to pay. */
  waiting: OwedAmount;
}

/** Only sent to people who may pay stores. */
export type FullPayout = Omit<StorePayout, "accountEnding"> & { bankAccountNumber: string };

const P = "/api/v1/admin/payouts";
const payout = (d: unknown) => (d as { payout: FullPayout }).payout;
const CHANGED = ["StorePayouts" as const];

export const payoutsApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    listStoresOwed: b.query<{ delayHours: number; stores: StoreOwed[]; pending: StorePayout[] }, void>({
      queryFn: v1(() => P),
      providesTags: ["StorePayouts"],
    }),
    listPayoutHistory: b.query<Paginated<StorePayout>, { page: number; limit: number }>({
      queryFn: v1((arg) => `${P}/history${qs(arg)}`),
      providesTags: ["StorePayouts"],
    }),
    getPayout: b.query<FullPayout, string>({
      queryFn: v1((id) => `${P}/${id}`, payout),
      providesTags: ["StorePayouts"],
    }),
    preparePayout: b.mutation<FullPayout, string>({
      queryFn: v1((restaurantId) => ({ url: P, method: "POST", body: { restaurantId } }), payout),
      invalidatesTags: CHANGED,
    }),
    markPayoutPaid: b.mutation<FullPayout, { id: string; transferReference: string }>({
      queryFn: v1(({ id, transferReference }) => ({ url: `${P}/${id}/paid`, method: "POST", body: { transferReference } }), payout),
      invalidatesTags: CHANGED,
    }),
    cancelPayout: b.mutation<FullPayout, { id: string; reason: string }>({
      queryFn: v1(({ id, reason }) => ({ url: `${P}/${id}/cancel`, method: "POST", body: { reason } }), payout),
      invalidatesTags: CHANGED,
    }),
  }),
  overrideExisting: false,
});

export const {
  useListStoresOwedQuery,
  useListPayoutHistoryQuery,
  useGetPayoutQuery,
  usePreparePayoutMutation,
  useMarkPayoutPaidMutation,
  useCancelPayoutMutation,
} = payoutsApi;
