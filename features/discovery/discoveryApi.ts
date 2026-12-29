import { baseApi } from "@/store/api/baseApi";
import { qs, v1 } from "@/store/api/v1";
import { isDevMode } from "@/lib/dev/devMode";
import { mockUpdateOrderStatus } from "@/lib/mocks/orders.mock";
import type { MenuItem, Restaurant } from "@/features/restaurants/types";
import type { DeliveryPricing } from "@/lib/deliveryFee";

/**
 * Sprint 2 discovery surface — restaurant-service
 * (routes/locationsAndSearch.ts, services/searchService.ts,
 * services/locationService.ts): zone-aware home feed with WAT operating
 * hours (BR-28), unified search with Nigerian dish synonyms + typo
 * tolerance, 4-state delivery coverage, waitlist, customer addresses
 * (user-service addressRoutes.ts) and verified reviews.
 */

export interface DeliveryZone {
  id: string;
  name: string;
  city: string;
  state: string;
  minLat: string;
  maxLat: string;
  minLng: string;
  maxLng: string;
  deliveryFee: string;
  serviceFee: string;
  minimumOrder: string;
  status: "active" | "temporarily_unavailable" | "inactive";
  unavailableMessage: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** shared/src/utils/operatingHours.ts — platform hours 08:00–22:00 WAT, last order 21:30. */
export interface OperatingHours {
  isPlatformOpen: boolean;
  acceptingOrders: boolean;
  currentWatTime: string;
  nextOpeningTime: string;
  message: string;
}

export type FeedRestaurant = Restaurant & {
  effectivePrepTime: number;
  isOrderable?: boolean;
  dimmed?: boolean;
  nextOpeningTime?: string | null;
  deliveryFee: number;
  description?: string | null;
  logoUrl?: string | null;
};

export interface HomeFeed {
  operatingHours: OperatingHours;
  zone: DeliveryZone | null;
  serviceTiles: { key: string; label: string; status: "live" | "coming_soon" }[];
  sections: { popularNearYou?: FeedRestaurant[]; quickMeals?: FeedRestaurant[] };
}

export type SearchSort = "recommended" | "fastest" | "rating" | "price" | "delivery_fee";

export interface SearchParams {
  q?: string;
  zoneId?: string;
  lat?: number;
  lng?: number;
  sort?: SearchSort;
  openNow?: boolean;
  minRating?: number;
  maxPrice?: number;
  maxDeliveryFee?: number;
  page?: number;
  limit?: number;
}

export interface SearchResult {
  query: string;
  expandedTerms: string[];
  results: {
    restaurants: FeedRestaurant[];
    meals: (MenuItem & { stockStatus?: string; discountPrice?: string | null })[];
  };
  suggestions: string[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export type CoverageStatus = "inside" | "outside" | "temporarily_unavailable" | "unsupported";

export interface CoverageResult {
  status: CoverageStatus;
  deliverable: boolean;
  approximate?: boolean;
  zone: DeliveryZone | null;
  /** What delivery costs in the zone’s state. */
  pricing?: DeliveryPricing | null;
  message: string;
  nextStep?: string;
}

export interface Address {
  id: string;
  userId: string;
  label: string;
  address: string;
  building: string | null;
  landmark: string | null;
  deliveryInstructions: string | null;
  phone: string;
  latitude: string | null;
  longitude: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddressInput {
  label?: string;
  address: string;
  building?: string | null;
  landmark?: string | null;
  deliveryInstructions?: string | null;
  phone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isDefault?: boolean;
}

export interface Review {
  id: string;
  restaurantId: string;
  customerId: string;
  orderId: string;
  ratingOverall: string;
  ratingFood: string | null;
  ratingPackaging: string | null;
  ratingPrep: string | null;
  comment: string | null;
  vendorReply: string | null;
  createdAt: string;
}

export interface ReviewSummary {
  averageRating: number;
  reviewCount: number;
  reviews: Review[];
}

export interface MenuWithDetails {
  restaurantId: string;
  hideOutOfStock: boolean;
  effectivePrepTime: number;
  categories: { id: string; name: string; displayOrder: number }[];
  menu: (MenuItem & {
    discountPrice?: string | null;
    stockStatus?: string;
    variants: { id: string; groupName: string; name: string; price: string; isRequired: boolean; available: boolean }[];
    extras: { id: string; groupName: string; name: string; price: string; isRequired: boolean; available: boolean }[];
  })[];
}

export const discoveryApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getHomeFeed: b.query<HomeFeed, { zoneId?: string; lat?: number; lng?: number } | void>({
      queryFn: v1((p) => `/api/v1/user/home${qs({ ...(p ?? {}) })}`),
      providesTags: ["HomeFeed"],
    }),

    search: b.query<SearchResult, SearchParams>({
      queryFn: v1((p) => `/api/v1/user/search${qs({ ...p })}`),
    }),

    checkCoverage: b.mutation<CoverageResult, { latitude?: number | null; longitude?: number | null; city?: string | null }>({
      queryFn: v1((body) => ({ url: "/api/v1/user/locations/check-coverage", method: "POST", body })),
    }),

    /** The same check as checkCoverage, kept so every page can share one answer. */
    getCoverage: b.query<CoverageResult, { latitude: number; longitude: number } | { city: string }>({
      queryFn: v1((body) => ({ url: "/api/v1/user/locations/check-coverage", method: "POST", body })),
      providesTags: ["Zones"],
    }),

    joinWaitlist: b.mutation<
      { waitlist: { id: string } },
      { userId?: string | null; email?: string | null; phone?: string | null; address: string; latitude?: number | null; longitude?: number | null; city?: string | null }
    >({
      queryFn: v1((body) => ({ url: "/api/v1/user/locations/waitlist", method: "POST", body })),
    }),

    listAddresses: b.query<Address[], void>({
      queryFn: v1(() => "/api/v1/user/addresses", (d) => (d as { addresses: Address[] }).addresses),
      providesTags: ["Addresses"],
    }),

    createAddress: b.mutation<Address, AddressInput>({
      queryFn: v1((body) => ({ url: "/api/v1/user/addresses", method: "POST", body }), (d) => (d as { address: Address }).address),
      invalidatesTags: ["Addresses"],
    }),

    updateAddress: b.mutation<Address, { id: string } & Partial<AddressInput>>({
      queryFn: v1(({ id, ...body }) => ({ url: `/api/v1/user/addresses/${id}`, method: "PUT", body }), (d) => (d as { address: Address }).address),
      invalidatesTags: ["Addresses"],
    }),

    setDefaultAddress: b.mutation<Address, string>({
      queryFn: v1((id) => ({ url: `/api/v1/user/addresses/${id}/default`, method: "PATCH" }), (d) => (d as { address: Address }).address),
      invalidatesTags: ["Addresses"],
    }),

    deleteAddress: b.mutation<unknown, string>({
      queryFn: v1((id) => ({ url: `/api/v1/user/addresses/${id}`, method: "DELETE" })),
      invalidatesTags: ["Addresses"],
    }),

    getRestaurantReviews: b.query<ReviewSummary, string>({
      queryFn: v1((id) => `/api/v1/user/restaurants/${id}/reviews`),
      providesTags: (_r, _e, id) => [{ type: "Reviews", id }],
    }),

    getMenuDetails: b.query<MenuWithDetails, string>({
      queryFn: v1((id) => `/api/v1/user/restaurants/${id}/menu`),
      providesTags: (_r, _e, id) => [{ type: "MenuItems", id }],
    }),

    submitReview: b.mutation<
      unknown,
      { restaurantId: string; orderId: string; ratingOverall: number; ratingFood?: number; ratingPackaging?: number; ratingPrep?: number; comment?: string }
    >({
      queryFn: v1(({ restaurantId, ...body }) => ({ url: `/api/v1/user/restaurants/${restaurantId}/reviews`, method: "POST", body })),
      invalidatesTags: (_r, _e, { restaurantId }) => [{ type: "Reviews", id: restaurantId }],
    }),

    cancelOrder: b.mutation<unknown, string>({
      queryFn: async (id, api, extra, fetchWithBQ) => {
        if (isDevMode) return { data: await mockUpdateOrderStatus(id, "cancelled") };
        return v1<string, unknown>((orderId) => ({ url: `/api/v1/user/orders/${orderId}/cancel`, method: "PATCH" }))(id, api, extra, fetchWithBQ);
      },
      invalidatesTags: (_r, _e, id) => [{ type: "Orders", id }, { type: "Orders", id: "LIST" }, "Notifications"],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetHomeFeedQuery,
  useSearchQuery,
  useLazySearchQuery,
  useCheckCoverageMutation,
  useGetCoverageQuery,
  useJoinWaitlistMutation,
  useListAddressesQuery,
  useCreateAddressMutation,
  useUpdateAddressMutation,
  useSetDefaultAddressMutation,
  useDeleteAddressMutation,
  useGetRestaurantReviewsQuery,
  useGetMenuDetailsQuery,
  useLazyGetMenuDetailsQuery,
  useSubmitReviewMutation,
  useCancelOrderMutation,
} = discoveryApi;
