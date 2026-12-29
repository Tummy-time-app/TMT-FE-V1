import { baseApi } from "@/store/api/baseApi";
import { isDevMode } from "@/lib/dev/devMode";
import { toQueryError } from "@/lib/utils/apiError";
import { mockGetOrder, mockListOrders } from "@/lib/mocks/orders.mock";
import type { Order } from "./types";

/**
 * TMT-BE-V1's order-service (services/order-service/src/routes/orders.ts).
 * Reads only: orders are placed through features/checkout/ and cancelled
 * through discoveryApi's cancelOrder.
 */
export const ordersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listOrders: builder.query<Order[], { customerId?: string; restaurantId?: string }>({
      queryFn: async (filter, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockListOrders(filter) };
          const params = new URLSearchParams();
          if (filter.customerId) params.set("customerId", filter.customerId);
          if (filter.restaurantId) params.set("restaurantId", filter.restaurantId);
          const qs = params.toString();
          const result = await fetchWithBQ(`/api/orders${qs ? `?${qs}` : ""}`);
          if (result.error) return { error: result.error };
          return { data: (result.data as { orders: Order[] }).orders };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      providesTags: (result) =>
        result
          ? [...result.map((o) => ({ type: "Orders" as const, id: o.id })), { type: "Orders", id: "LIST" }]
          : [{ type: "Orders", id: "LIST" }],
    }),

    getOrder: builder.query<Order, string>({
      queryFn: async (id, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockGetOrder(id) };
          const result = await fetchWithBQ(`/api/orders/${id}`);
          if (result.error) return { error: result.error };
          return { data: (result.data as { order: Order }).order };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      providesTags: (_result, _error, id) => [{ type: "Orders", id }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useListOrdersQuery,
  useGetOrderQuery,
} = ordersApi;
