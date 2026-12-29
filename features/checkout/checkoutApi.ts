import { baseApi } from "@/store/api/baseApi";
import { isDevMode } from "@/lib/dev/devMode";
import { toQueryError } from "@/lib/utils/apiError";
import { mockCheckout, mockReconcilePayment, mockSaveCart, type MockCartPreview } from "@/lib/mocks/checkout.mock";
import type { CartInput, CheckoutInput, CheckoutResult, Quote } from "./types";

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
          const result = await fetchWithBQ({ url: "/api/v1/user/cart", method: "PUT", body: cart });
          if (result.error) return { error: result.error };
          return { data: (result.data as { quote: Quote }).quote };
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

export const { useSaveCartMutation, useCheckoutMutation, useReconcilePaymentMutation } = checkoutApi;
