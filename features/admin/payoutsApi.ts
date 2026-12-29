import { baseApi } from "@/store/api/baseApi";
import { qs, v1 } from "@/store/api/v1";
import type { PayoutBase } from "@/features/vendor/types";
import type { Paginated } from "./types";

/** order-service adminPayouts.ts: paying stores and riders by hand. */
export type PayoutKind = "store" | "rider";

/** Food sales and commission are only worked out for stores. */
export interface Owed {
  orders: number;
  net: number;
  foodSales?: number;
  commission?: number;
}

export interface PersonOwed {
  id: string;
  name: string;
  bank: { bankCode: string; accountEnding: string; accountName: string | null; verified: boolean } | null;
  /** Can be paid now. */
  ready: Owed;
  /** Delivered too recently to pay. */
  waiting: Owed;
}

export interface Payout extends PayoutBase {
  /** Who it pays. */
  receiverId: string;
  name: string;
  foodSales?: string;
  commission?: string;
}

/** Only sent to people who may pay. */
export type FullPayout = Omit<Payout, "accountEnding"> & { bankAccountNumber: string };

export interface OwedList {
  owed: PersonOwed[];
  pending: Payout[];
  /** Stores only. */
  delayHours?: number;
}

const PATH: Record<PayoutKind, string> = { store: "/api/v1/admin/payouts", rider: "/api/v1/admin/rider-payouts" };
const CHANGED = ["StorePayouts" as const];

/** The backend names stores and riders differently; the screens don't need to. */
type Raw = { restaurantId?: string; riderId?: string; storeName?: string; riderName?: string };
const receiver = (r: Raw) => (r.restaurantId ?? r.riderId)!;
const named = <P extends PayoutBase | FullPayout>(p: unknown) => {
  const raw = p as Raw & P;
  return { ...raw, receiverId: receiver(raw), name: (raw.storeName ?? raw.riderName)! };
};
const one = (d: unknown) => named<FullPayout>((d as { payout: unknown }).payout) as FullPayout;

export const payoutsApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    listOwed: b.query<OwedList, PayoutKind>({
      queryFn: v1((kind) => PATH[kind], (d) => {
        const raw = d as { stores?: (Raw & PersonOwed)[]; riders?: (Raw & PersonOwed)[]; pending: unknown[]; delayHours?: number };
        return {
          owed: (raw.stores ?? raw.riders ?? []).map((r) => ({ ...r, id: receiver(r) })),
          pending: raw.pending.map((p) => named<PayoutBase>(p)),
          delayHours: raw.delayHours,
        };
      }),
      providesTags: ["StorePayouts"],
    }),
    listPayoutHistory: b.query<Paginated<Payout>, { kind: PayoutKind; page: number; limit: number }>({
      queryFn: v1(({ kind, ...arg }) => `${PATH[kind]}/history${qs(arg)}`, (d) => {
        const raw = d as Paginated<unknown>;
        return { ...raw, data: raw.data.map((p) => named<PayoutBase>(p)) };
      }),
      providesTags: ["StorePayouts"],
    }),
    getPayout: b.query<FullPayout, { kind: PayoutKind; id: string }>({
      queryFn: v1(({ kind, id }) => `${PATH[kind]}/${id}`, one),
      providesTags: ["StorePayouts"],
    }),
    preparePayout: b.mutation<FullPayout, { kind: PayoutKind; receiverId: string }>({
      queryFn: v1(({ kind, receiverId }) => ({ url: PATH[kind], method: "POST", body: { [kind === "store" ? "restaurantId" : "riderId"]: receiverId } }), one),
      invalidatesTags: CHANGED,
    }),
    markPayoutPaid: b.mutation<FullPayout, { kind: PayoutKind; id: string; transferReference: string }>({
      queryFn: v1(({ kind, id, transferReference }) => ({ url: `${PATH[kind]}/${id}/paid`, method: "POST", body: { transferReference } }), one),
      invalidatesTags: CHANGED,
    }),
    cancelPayout: b.mutation<FullPayout, { kind: PayoutKind; id: string; reason: string }>({
      queryFn: v1(({ kind, id, reason }) => ({ url: `${PATH[kind]}/${id}/cancel`, method: "POST", body: { reason } }), one),
      invalidatesTags: CHANGED,
    }),
  }),
  overrideExisting: false,
});

export const {
  useListOwedQuery,
  useListPayoutHistoryQuery,
  useGetPayoutQuery,
  usePreparePayoutMutation,
  useMarkPayoutPaidMutation,
  useCancelPayoutMutation,
} = payoutsApi;
