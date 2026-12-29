import { baseApi } from "@/store/api/baseApi";
import { mockListVendors } from "@/lib/mocks/adminVendors.mock";
import { isDevMode } from "@/lib/dev/devMode";
import { toQueryError } from "@/lib/utils/apiError";
import {
  mockCreateStore,
  mockGetMyStores,
  mockToggleStoreOpen,
  mockUpdateStoreProfile,
  mockUpdateStoreStatus,
} from "@/lib/mocks/vendor.mock";
import type { Paginated } from "@/features/admin/types";
import type {
  CreateStorePayload,
  StoreStatus,
  UpdateStoreProfilePayload,
  VendorRestaurant,
} from "./types";

const STORES_PER_PAGE = 100;

/**
 * TMT-BE-V1's restaurant-service vendor.ts + the create/toggle-open routes
 * on restaurants.ts (services/restaurant-service/src/routes/{vendor,
 * restaurants}.ts) — the "foundation" slice: identity + store setup.
 * Menu/inventory/promotions/order-workflow/financials/reviews are
 * separate, later phases.
 *
 * Shares the "Restaurants" tag with restaurantsApi.ts's customer-facing
 * reads (so a vendor's edit invalidates what customers see too), plus its
 * own "VendorStores" tag for the vendor's own "my stores" view.
 */
export const vendorApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyStores: builder.query<VendorRestaurant[], string>({
      queryFn: async (ownerId, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockGetMyStores(ownerId) };
          const result = await fetchWithBQ(`/api/restaurants/vendor/owner/${ownerId}`);
          if (result.error) return { error: result.error };
          return { data: (result.data as { stores: VendorRestaurant[] }).stores };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      providesTags: (result) =>
        result
          ? [...result.map((s) => ({ type: "VendorStores" as const, id: s.id })), { type: "VendorStores", id: "LIST" }]
          : [{ type: "VendorStores", id: "LIST" }],
    }),

    /** The stores a staff member works at. Keyed by their user id. */
    getStaffStores: builder.query<VendorRestaurant[], string>({
      queryFn: async (userId, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockGetMyStores(userId) };
          const result = await fetchWithBQ("/api/v1/vendor/staff/me");
          if (result.error) return { error: result.error };
          const { stores } = result.data as { stores: { restaurantId: string }[] };
          const details = await Promise.all(stores.map((s) => fetchWithBQ(`/api/restaurants/${s.restaurantId}`)));
          const failed = details.find((d) => d.error);
          if (failed?.error) return { error: failed.error };
          return { data: details.map((d) => (d.data as { restaurant: VendorRestaurant }).restaurant) };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      providesTags: [{ type: "VendorStores", id: "STAFF" }],
    }),

    /** Every store on the platform, for admins using the vendor portal. Keyed by the admin's id. */
    getAllStores: builder.query<VendorRestaurant[], string>({
      queryFn: async (_adminId, _api, _extra, fetchWithBQ) => {
        try {
          const stores = new Map<string, VendorRestaurant>();
          for (let page = 1, pages = 1; page <= pages; page++) {
            let batch: Paginated<VendorRestaurant>;
            if (isDevMode) {
              batch = (await mockListVendors(page, STORES_PER_PAGE)) as Paginated<VendorRestaurant>;
            } else {
              const result = await fetchWithBQ(`/api/admin/restaurants?page=${page}&limit=${STORES_PER_PAGE}`);
              if (result.error) return { error: result.error };
              batch = result.data as Paginated<VendorRestaurant>;
            }
            batch.data.forEach((s) => stores.set(s.id, s));
            pages = batch.pagination.totalPages;
          }
          return { data: [...stores.values()].sort((a, b) => a.name.localeCompare(b.name)) };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      providesTags: (result) => [
        ...(result ?? []).map((s) => ({ type: "VendorStores" as const, id: s.id })),
        { type: "VendorStores", id: "LIST" },
        { type: "Restaurants", id: "admin-LIST" },
      ],
    }),

    createStore: builder.mutation<VendorRestaurant, CreateStorePayload>({
      queryFn: async (payload, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockCreateStore(payload) };
          const result = await fetchWithBQ({ url: "/api/restaurants", method: "POST", body: payload });
          if (result.error) return { error: result.error };
          return { data: (result.data as { restaurant: VendorRestaurant }).restaurant };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      invalidatesTags: [{ type: "VendorStores", id: "LIST" }, { type: "Restaurants", id: "LIST" }],
    }),

    updateStoreProfile: builder.mutation<VendorRestaurant, UpdateStoreProfilePayload>({
      queryFn: async ({ id, patch }, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockUpdateStoreProfile({ id, patch }) };
          const result = await fetchWithBQ({ url: `/api/restaurants/${id}/profile`, method: "PUT", body: patch });
          if (result.error) return { error: result.error };
          return { data: (result.data as { store: VendorRestaurant }).store };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      invalidatesTags: (_result, _error, { id }) => [
        { type: "VendorStores", id },
        { type: "Restaurants", id },
        { type: "Restaurants", id: "LIST" },
      ],
    }),

    /** The 3-way status (also covers TEMPORARILY_CLOSED) — prefer this over toggleStoreOpen for a real settings UI. */
    updateStoreStatus: builder.mutation<{ storeStatus: StoreStatus; isOpen: boolean }, { id: string; storeStatus: StoreStatus }>({
      queryFn: async ({ id, storeStatus }, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockUpdateStoreStatus(id, storeStatus) };
          const result = await fetchWithBQ({ url: `/api/restaurants/${id}/status`, method: "PUT", body: { storeStatus } });
          if (result.error) return { error: result.error };
          return { data: result.data as { storeStatus: StoreStatus; isOpen: boolean } };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      invalidatesTags: (_result, _error, { id }) => [
        { type: "VendorStores", id },
        { type: "Restaurants", id },
        { type: "Restaurants", id: "LIST" },
      ],
    }),

    /** A simpler binary open/closed flip — no TEMPORARILY_CLOSED distinction. Handy for a one-tap toggle switch. */
    toggleStoreOpen: builder.mutation<VendorRestaurant, string>({
      queryFn: async (id, _api, _extra, fetchWithBQ) => {
        try {
          if (isDevMode) return { data: await mockToggleStoreOpen(id) };
          const result = await fetchWithBQ({ url: `/api/restaurants/${id}/toggle-open`, method: "PATCH" });
          if (result.error) return { error: result.error };
          return { data: (result.data as { restaurant: VendorRestaurant }).restaurant };
        } catch (error) {
          return { error: toQueryError(error) };
        }
      },
      invalidatesTags: (_result, _error, id) => [
        { type: "VendorStores", id },
        { type: "Restaurants", id },
        { type: "Restaurants", id: "LIST" },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetMyStoresQuery,
  useGetAllStoresQuery,
  useGetStaffStoresQuery,
  useCreateStoreMutation,
  useUpdateStoreProfileMutation,
  useUpdateStoreStatusMutation,
  useToggleStoreOpenMutation,
} = vendorApi;
