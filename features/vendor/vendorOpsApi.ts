import { baseApi } from "@/store/api/baseApi";
import { v1 } from "@/store/api/v1";
import type { VendorRestaurant } from "./types";

/**
 * Vendor Sprint 2 surface — restaurant-service
 * routes/sprint2VendorAndReviews.ts (VMN-001..VMN-006, VON-001..VON-006):
 * edit/delete menu items, bulk price changes with a reason, the menu
 * audit trail, deletes for categories/variants/extras/promotions, the
 * 7-state onboarding (draft → submitted → requires_correction →
 * approved/rejected/suspended) with bank name-match, and signed media upload.
 */

export type VendorOnboardingStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "requires_correction"
  | "approved"
  | "rejected"
  | "suspended";

export type OnboardingRestaurant = VendorRestaurant & {
  onboardingStatus?: VendorOnboardingStatus;
  correctionNotes?: Record<string, string> | null;
  zoneId?: string | null;
  busyMode?: boolean;
  busyPrepTime?: number | null;
  hideOutOfStock?: boolean;
  bankCode?: string | null;
  bankAccountNumber?: string | null;
  bankAccountName?: string | null;
  bankVerified?: boolean;
};

export interface VendorOnboardingDraft {
  name?: string;
  description?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  zoneId?: string | null;
  phone?: string;
  email?: string;
  logoUrl?: string;
  coverImageUrl?: string;
  openingHours?: Record<string, unknown>;
  verificationDocs?: Record<string, unknown>;
  bankCode?: string;
  bankAccountNumber?: string;
  /** From confirmBankChange, when the change needs the emailed code. */
  bankChangeToken?: string;
  busyMode?: boolean;
  busyPrepTime?: number | null;
  hideOutOfStock?: boolean;
}

export interface MenuAuditLog {
  id: string;
  restaurantId: string;
  menuItemId: string | null;
  actorId: string;
  action: string;
  previousPrice: string | null;
  newPrice: string | null;
  previousState: Record<string, unknown> | null;
  newState: Record<string, unknown> | null;
  reason: string | null;
  createdAt: string;
}

export interface MenuItemPatch {
  name?: string;
  description?: string | null;
  price?: number;
  discountPrice?: number | null;
  category?: string;
  categoryId?: string | null;
  imageUrl?: string | null;
  available?: boolean;
  stockQuantity?: number;
  lowStockThreshold?: number;
  preparationTime?: number;
  reason?: string;
}

export type MediaFolder = "vendor-logos" | "vendor-covers" | "menu-items" | "verification-docs";

export interface SignedUpload {
  success: boolean;
  uploadUrl?: string;
  publicUrl?: string;
  fields?: Record<string, string>;
  headers?: Record<string, string>;
  method?: string;
  error?: string;
}

const V = "/api/v1/vendor/restaurants";

export const vendorOpsApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    updateMenuItem: b.mutation<unknown, { restaurantId: string; menuItemId: string; patch: MenuItemPatch }>({
      queryFn: v1(({ restaurantId, menuItemId, patch }) => ({ url: `${V}/${restaurantId}/menu/${menuItemId}`, method: "PUT", body: patch })),
      invalidatesTags: (_r, _e, { restaurantId }) => [{ type: "MenuItems", id: restaurantId }, "MenuItems", "Inventory", { type: "MenuAudit", id: restaurantId }],
    }),
    deleteMenuItem: b.mutation<unknown, { restaurantId: string; menuItemId: string }>({
      queryFn: v1(({ restaurantId, menuItemId }) => ({ url: `${V}/${restaurantId}/menu/${menuItemId}`, method: "DELETE" })),
      invalidatesTags: (_r, _e, { restaurantId }) => [{ type: "MenuItems", id: restaurantId }, "MenuItems", "Inventory", { type: "MenuAudit", id: restaurantId }],
    }),
    bulkUpdatePrices: b.mutation<
      { updatedCount: number },
      { restaurantId: string; mode: "percentage" | "fixed"; amount: number; categoryId?: string; reason: string }
    >({
      queryFn: v1(({ restaurantId, ...body }) => ({ url: `${V}/${restaurantId}/menu/bulk-price`, method: "POST", body })),
      invalidatesTags: (_r, _e, { restaurantId }) => [{ type: "MenuItems", id: restaurantId }, "MenuItems", { type: "MenuAudit", id: restaurantId }],
    }),
    getMenuAuditLogs: b.query<MenuAuditLog[], string>({
      queryFn: v1((id) => `${V}/${id}/menu/audit-logs`, (d) => (d as { auditLogs: MenuAuditLog[] }).auditLogs),
      providesTags: (_r, _e, id) => [{ type: "MenuAudit", id }],
    }),
    deleteCategory: b.mutation<unknown, { restaurantId: string; categoryId: string }>({
      queryFn: v1(({ restaurantId, categoryId }) => ({ url: `${V}/${restaurantId}/categories/${categoryId}`, method: "DELETE" })),
      invalidatesTags: ["Categories", "MenuItems"],
    }),
    deleteVariant: b.mutation<unknown, string>({
      queryFn: v1((id) => ({ url: `${V}/variants/${id}`, method: "DELETE" })),
      invalidatesTags: ["MenuItems"],
    }),
    deleteExtra: b.mutation<unknown, string>({
      queryFn: v1((id) => ({ url: `${V}/extras/${id}`, method: "DELETE" })),
      invalidatesTags: ["MenuItems"],
    }),
    deletePromotion: b.mutation<unknown, { restaurantId: string; promotionId: string }>({
      queryFn: v1(({ restaurantId, promotionId }) => ({ url: `${V}/${restaurantId}/promotions/${promotionId}`, method: "DELETE" })),
      invalidatesTags: ["Promotions"],
    }),
    saveOnboardingDraft: b.mutation<OnboardingRestaurant, { restaurantId: string; draft: VendorOnboardingDraft }>({
      queryFn: v1(
        ({ restaurantId, draft }) => ({ url: `${V}/${restaurantId}/onboarding/draft`, method: "PUT", body: draft }),
        (d) => (d as { restaurant: OnboardingRestaurant }).restaurant,
      ),
      invalidatesTags: ["VendorStores"],
    }),
    verifyVendorBank: b.mutation<{ restaurant: OnboardingRestaurant; verification: { verified: boolean; resolvedAccountName?: string } }, string>({
      queryFn: v1((id) => ({ url: `${V}/${id}/onboarding/verify-bank`, method: "POST" })),
      invalidatesTags: ["VendorStores"],
    }),
    submitVendorOnboarding: b.mutation<OnboardingRestaurant, string>({
      queryFn: v1((id) => ({ url: `${V}/${id}/onboarding/submit`, method: "POST" }), (d) => (d as { restaurant: OnboardingRestaurant }).restaurant),
      invalidatesTags: ["VendorStores"],
    }),
    requestSignedUpload: b.mutation<SignedUpload, { folder: MediaFolder; contentType: string; sizeBytes: number }>({
      queryFn: v1((body) => ({ url: `${V}/media/signed-upload`, method: "POST", body })),
    }),
  }),
  overrideExisting: false,
});

export const {
  useUpdateMenuItemMutation,
  useDeleteMenuItemMutation,
  useBulkUpdatePricesMutation,
  useGetMenuAuditLogsQuery,
  useDeleteCategoryMutation,
  useDeleteVariantMutation,
  useDeleteExtraMutation,
  useDeletePromotionMutation,
  useSaveOnboardingDraftMutation,
  useVerifyVendorBankMutation,
  useSubmitVendorOnboardingMutation,
  useRequestSignedUploadMutation,
} = vendorOpsApi;
