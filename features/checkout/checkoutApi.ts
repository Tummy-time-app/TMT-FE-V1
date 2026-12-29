import { baseApi } from "@/store/api/baseApi";
import { isDevMode } from "@/lib/dev/devMode";
import { toQueryError } from "@/lib/utils/apiError";
import { mockCheckout, mockGetReceipt, mockReconcilePayment, mockSaveCart, type MockCartPreview } from "@/lib/mocks/checkout.mock";
import type { CartInput, CheckoutInput, CheckoutResult, Quote, Receipt, SavedCart } from "./types";

// Saving and clearing wait for each other, so a slow save can't bring back a bag that was just cleared.
let saving: Promise<unknown> = Promise.resolve();
let clearing: Promise<unknown> = Promise.resolve();

/**
 * order-service's Sprint 3 cart + checkout (routes/cartAndCheckout.ts).
 * The server owns every price: saving the cart returns the authoritative
 * quote, and checkout charges the saved cart.
 */
export const checkoutApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** `preview` is only read by the dev mock, which has no menu to price from. */
    saveCart: builder.mutation<Quote, { cart: CartInput; preview: MockCartPreview[] }>({
      queryFn: async ({ cart, preview }, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockSaveCart(cart, preview) };
          await clearing;
          const request = Promise.resolve(fetchWithBQ({ url: "/api/v1/user/cart", method: "PUT", body: cart }));
          saving = Promise.allSettled([saving, request]);
          const result = await request;
          if (result.error) return { error: result.error };
          return { data: (result.data as { quote: Quote }).quote };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
    }),

    /** The bag saved on the customer's account, or null when there is none. */
    getSavedCart: builder.query<SavedCart | null, string>({
      queryFn: async (_userId, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: null };
          const result = await fetchWithBQ("/api/v1/user/cart");
          if (result.error) return { error: result.error };
          const { cart, quote } = result.data as { cart: Pick<SavedCart, "restaurantId" | "items"> | null; quote?: Quote };
          return { data: cart && quote ? { restaurantId: cart.restaurantId, restaurantName: quote.restaurant.name, items: cart.items } : null };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      keepUnusedDataFor: 0,
    }),

    clearSavedCart: builder.mutation<null, void>({
      queryFn: async (_arg, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: null };
          const request = saving.then(() => fetchWithBQ({ url: "/api/v1/user/cart", method: "DELETE" }));
          clearing = Promise.allSettled([request]);
          const result = await request;
          return result.error ? { error: result.error } : { data: null };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
    }),

    getReceipt: builder.query<Receipt, string>({
      queryFn: async (reference, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockGetReceipt(reference) };
          const result = await fetchWithBQ(`/api/v1/user/payments/${encodeURIComponent(reference)}/receipt`);
          if (result.error) return { error: result.error };
          return { data: (result.data as { receipt: Receipt }).receipt };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
    }),

    checkout: builder.mutation<CheckoutResult, CheckoutInput & { userId: string }>({
      queryFn: async ({ idempotencyKey, userId, ...body }, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockCheckout(userId, body) };
          const result = await fetchWithBQ({
            url: "/api/v1/user/checkout",
            method: "POST",
            body,
            headers: { "Idempotency-Key": idempotencyKey },
          });
          if (result.error) return { error: result.error };
          return { data: result.data as CheckoutResult };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      invalidatesTags: [{ type: "Orders", id: "LIST" }, "Notifications", "Wallet"],
    }),

    /** Asks the server to check a pending payment with the gateway. */
    reconcilePayment: builder.mutation<CheckoutResult, string>({
      queryFn: async (reference, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockReconcilePayment(reference) };
          const result = await fetchWithBQ({
            url: `/api/v1/user/payments/${encodeURIComponent(reference)}/reconcile`,
            method: "POST",
          });
          if (result.error) return { error: result.error };
          return { data: result.data as CheckoutResult };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      invalidatesTags: (result) =>
        result && result.payment.status !== "pending" && result.payment.status !== "processing"
          ? [{ type: "Orders", id: "LIST" }, "Notifications", "Wallet"]
          : [],
    }),
  }),
  overrideExisting: false,
});

export const {
  useSaveCartMutation,
  useLazyGetSavedCartQuery,
  useClearSavedCartMutation,
  useCheckoutMutation,
  useReconcilePaymentMutation,
  useGetReceiptQuery,
} = checkoutApi;
