import type { DeliveryPricing } from "@/lib/deliveryFee";
import { baseApi } from "@/store/api/baseApi";
import { qs, v1 } from "@/store/api/v1";
import { ACCESS_TOKEN_TTL_MS } from "@/features/auth/authApi";
import type { AuthResponse, UserRole } from "@/features/auth/types";
import type { DeliveryZone } from "@/features/discovery/discoveryApi";
import type { Pagination } from "./types";

/**
 * Admin governance — user-service routes/adminRoutes.ts (RBA-001..RBA-005,
 * AUD-001..AUD-003, ADM-012), restaurant-service admin locations
 * (ADM-011) and onboarding reviews (ADM-006), order-service analytics.
 */

export const ADMIN_ROLES = [
  "super_admin",
  "operations",
  "finance",
  "customer_support",
  "vendor_management",
  "rider_management",
  "marketing",
] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_RESOURCES = [
  "users", "riders", "vendors", "orders", "payments", "refunds", "rewards",
  "promotions", "config", "audit_logs", "rbac", "approvals", "pii",
] as const;
export type AdminResource = (typeof ADMIN_RESOURCES)[number];

export const ADMIN_ACTIONS = [
  "view", "create", "edit", "approve", "refund", "adjust", "suspend", "export", "delete", "reveal_pii",
] as const;
export type AdminAction = (typeof ADMIN_ACTIONS)[number];

export const MAKER_CHECKER_ACTIONS = ["user.suspend", "user.unsuspend", "rider.verify", "config.update"] as const;
export type MakerCheckerAction = (typeof MAKER_CHECKER_ACTIONS)[number];

export interface AdminLoginResult {
  requires2FA: true;
  totpEnrolled: boolean;
  pendingToken: string;
  admin: { id: string; name: string; role: string };
}

export interface TotpSetup {
  otpAuthUri: string;
  manualEntryKey: string;
  message: string;
}

export interface MaskedUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
  accountStatus?: string;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  createdAt?: string;
  piiMasked?: boolean;
}

export interface RolePermissions {
  role: AdminRole;
  defaults: Partial<Record<AdminResource, AdminAction[]>>;
  overrides: { id: string; role: string; resource: AdminResource; action: AdminAction; allowed: boolean; reason?: string; updatedAt?: string }[];
}

export type ApprovalStatus = "pending" | "approved" | "rejected" | "expired" | "cancelled";

export interface Approval {
  id: string;
  actionType: MakerCheckerAction | string;
  resource: string;
  targetId: string;
  payload: Record<string, unknown>;
  reason: string;
  creatorId: string;
  creatorRole: string;
  status: ApprovalStatus;
  approverId: string | null;
  approverRole: string | null;
  decisionReason: string | null;
  decidedAt: string | null;
  executedAt: string | null;
  executionResult: Record<string, unknown> | null;
  expiresAt: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  previousState: Record<string, unknown> | null;
  newState: Record<string, unknown> | null;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface AuditQuery {
  entityType?: string;
  entityId?: string;
  actorId?: string;
  action?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface ConfigRule {
  key: string;
  ruleId: string;
  valueType: "number" | "string" | "boolean" | "object";
  description: string;
  min?: number;
  max?: number;
  isSensitive?: boolean;
  prdConfirmedDefault: unknown | null;
}

export interface PlatformConfig {
  key: string;
  value: unknown;
  valueType: string;
  ruleId: string | null;
  description: string | null;
  isSensitive: boolean;
  currentVersion: number;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConfigVersion {
  id: string;
  configKey: string;
  version: number;
  previousValue: unknown;
  newValue: unknown;
  reason: string;
  changedBy: string | null;
  createdAt: string;
}

export interface SearchSynonym {
  id: string;
  term: string;
  synonyms: string[];
  createdAt: string;
  updatedAt: string;
}

export type ZoneInput = {
  name: string;
  city?: string;
  state?: string;
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  deliveryFee?: number;
  serviceFee?: number;
  minimumOrder?: number;
  status?: "active" | "temporarily_unavailable" | "inactive";
  unavailableMessage?: string | null;
};

export type ReviewDecision = "under_review" | "approved" | "requires_correction" | "rejected" | "suspended";

export interface OrderAnalytics {
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
}

const A = "/api/v1/admin";

export const governanceApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    adminLogin: b.mutation<AdminLoginResult, { email: string; password: string }>({
      queryFn: v1((body) => ({ url: `${A}/auth/login`, method: "POST", body })),
    }),
    adminTotpSetup: b.mutation<TotpSetup, { pendingToken: string }>({
      queryFn: v1((body) => ({ url: `${A}/auth/2fa/setup`, method: "POST", body })),
    }),
    adminTotpVerify: b.mutation<AuthResponse, { pendingToken: string; code: string; deviceId?: string; deviceName?: string }>({
      queryFn: v1(
        (body) => ({ url: `${A}/auth/2fa/verify`, method: "POST", body }),
        (d) => {
          const data = d as { admin: { id: string; email: string; name: string; role: string }; accessToken: string; refreshToken: string };
          return {
            user: { id: data.admin.id, email: data.admin.email, name: data.admin.name, role: data.admin.role as UserRole },
            session: { accessToken: data.accessToken, refreshToken: data.refreshToken, expiresAt: Date.now() + ACCESS_TOKEN_TTL_MS },
          };
        },
      ),
      invalidatesTags: ["Auth"],
    }),

    getAdminUser: b.query<MaskedUser, string>({
      queryFn: v1((id) => `${A}/users/${id}`, (d) => (d as { user: MaskedUser }).user),
      providesTags: (_r, _e, id) => [{ type: "Users", id }],
    }),
    revealPii: b.mutation<{ user: MaskedUser; auditLogId: string }, { id: string; reason: string }>({
      queryFn: v1(({ id, reason }) => ({ url: `${A}/users/${id}/reveal-pii`, method: "POST", body: { reason } })),
      invalidatesTags: ["AuditLogs"],
    }),

    reviewRiderOnboarding: b.mutation<unknown, { id: string; status: ReviewDecision; reason: string; correctionNotes?: Record<string, string> | null }>({
      queryFn: v1(({ id, ...body }) => ({ url: `${A}/riders/${id}/onboarding`, method: "PATCH", body })),
      invalidatesTags: ["Users", "AuditLogs"],
    }),
    reviewVendorOnboarding: b.mutation<unknown, { id: string; status: ReviewDecision; reason?: string; correctionNotes?: Record<string, string> | null }>({
      queryFn: v1(({ id, ...body }) => ({ url: `${A}/restaurants/${id}/onboarding`, method: "PATCH", body })),
      invalidatesTags: ["Restaurants", "VendorStores"],
    }),

    getRolePermissions: b.query<RolePermissions, AdminRole>({
      queryFn: v1((role) => `${A}/rbac/roles/${role}`),
      providesTags: (_r, _e, role) => [{ type: "Rbac", id: role }],
    }),
    setPermission: b.mutation<unknown, { role: AdminRole; resource: AdminResource; action: AdminAction; allowed: boolean; reason: string }>({
      queryFn: v1((body) => ({ url: `${A}/rbac/permissions`, method: "PUT", body })),
      invalidatesTags: (_r, _e, { role }) => [{ type: "Rbac", id: role }, "AuditLogs"],
    }),

    listApprovals: b.query<Approval[], ApprovalStatus | void>({
      queryFn: v1((status) => `${A}/approvals${qs({ status: status ?? undefined })}`, (d) => (d as { approvals: Approval[] }).approvals),
      providesTags: ["Approvals"],
    }),
    createApproval: b.mutation<
      { approval: Approval },
      { actionType: MakerCheckerAction; resource: AdminResource; targetId: string; payload: Record<string, unknown>; reason: string; expiresInMs?: number }
    >({
      queryFn: v1((body) => ({ url: `${A}/approvals`, method: "POST", body })),
      invalidatesTags: ["Approvals", "AuditLogs"],
    }),
    decideApproval: b.mutation<{ approval: Approval }, { id: string; decision: "approve" | "reject"; reason: string }>({
      queryFn: v1(({ id, ...body }) => ({ url: `${A}/approvals/${id}/decide`, method: "POST", body })),
      invalidatesTags: ["Approvals", "AuditLogs", "PlatformConfig", "Users"],
    }),

    searchAuditLogs: b.query<{ auditLogs: AuditLog[]; pagination: Pagination }, AuditQuery>({
      queryFn: v1((q) => `${A}/audit-logs${qs({ ...q })}`),
      providesTags: ["AuditLogs"],
    }),

    getConfigRegistry: b.query<ConfigRule[], void>({
      queryFn: v1(() => `${A}/config/registry`, (d) => (d as { registry: ConfigRule[] }).registry),
    }),
    listConfigs: b.query<PlatformConfig[], void>({
      queryFn: v1(() => `${A}/config`, (d) => (d as { configs: PlatformConfig[] }).configs),
      providesTags: ["PlatformConfig"],
    }),
    createConfig: b.mutation<
      unknown,
      { key: string; value: unknown; valueType?: string; ruleId?: string | null; description?: string | null; isSensitive?: boolean; reason: string }
    >({
      queryFn: v1((body) => ({ url: `${A}/config`, method: "POST", body })),
      invalidatesTags: ["PlatformConfig", "AuditLogs"],
    }),
    updateConfig: b.mutation<unknown, { key: string; value: unknown; reason: string; expectedVersion?: number }>({
      queryFn: v1(({ key, ...body }) => ({ url: `${A}/config/${key}`, method: "PUT", body })),
      invalidatesTags: ["PlatformConfig", "AuditLogs"],
    }),
    getConfigHistory: b.query<{ config: PlatformConfig; history: ConfigVersion[] }, string>({
      queryFn: v1((key) => `${A}/config/${key}/history`),
      providesTags: ["PlatformConfig"],
    }),

    listZones: b.query<DeliveryZone[], void>({
      queryFn: v1(() => `${A}/locations/zones`, (d) => (d as { zones: DeliveryZone[] }).zones),
      providesTags: ["Zones"],
    }),
    getDeliveryPricing: b.query<{ defaults: DeliveryPricing; pricing: (DeliveryPricing & { state: string })[] }, void>({
      queryFn: v1(() => `${A}/locations/delivery-pricing`),
      providesTags: ["Zones"],
    }),
    saveDeliveryPricing: b.mutation<unknown, { state: string } & DeliveryPricing>({
      queryFn: v1(({ state, ...body }) => ({ url: `${A}/locations/delivery-pricing/${encodeURIComponent(state)}`, method: "PUT", body })),
      invalidatesTags: ["Zones", "HomeFeed"],
    }),
    createZone: b.mutation<unknown, ZoneInput>({
      queryFn: v1((body) => ({ url: `${A}/locations/zones`, method: "POST", body })),
      invalidatesTags: ["Zones", "HomeFeed"],
    }),
    updateZone: b.mutation<unknown, { id: string } & Partial<ZoneInput>>({
      queryFn: v1(({ id, ...body }) => ({ url: `${A}/locations/zones/${id}`, method: "PUT", body })),
      invalidatesTags: ["Zones", "HomeFeed"],
    }),
    deleteZone: b.mutation<unknown, string>({
      queryFn: v1((id) => ({ url: `${A}/locations/zones/${id}`, method: "DELETE" })),
      invalidatesTags: ["Zones", "HomeFeed"],
    }),

    listSynonyms: b.query<SearchSynonym[], void>({
      queryFn: v1(() => `${A}/locations/synonyms`, (d) => (d as { synonyms: SearchSynonym[] }).synonyms),
      providesTags: ["Synonyms"],
    }),
    upsertSynonym: b.mutation<unknown, { term: string; synonyms: string[] }>({
      queryFn: v1((body) => ({ url: `${A}/locations/synonyms`, method: "POST", body })),
      invalidatesTags: ["Synonyms"],
    }),
    deleteSynonym: b.mutation<unknown, string>({
      queryFn: v1((id) => ({ url: `${A}/locations/synonyms/${id}`, method: "DELETE" })),
      invalidatesTags: ["Synonyms"],
    }),

    getOrderAnalytics: b.query<OrderAnalytics, void>({
      queryFn: v1(() => `${A}/orders/analytics`, (d) => (d as { metrics: OrderAnalytics }).metrics),
      providesTags: ["AdminAnalytics"],
    }),
  }),
  overrideExisting: false,
});

export const {
  useAdminLoginMutation,
  useAdminTotpSetupMutation,
  useAdminTotpVerifyMutation,
  useGetAdminUserQuery,
  useRevealPiiMutation,
  useReviewRiderOnboardingMutation,
  useReviewVendorOnboardingMutation,
  useGetRolePermissionsQuery,
  useSetPermissionMutation,
  useListApprovalsQuery,
  useCreateApprovalMutation,
  useDecideApprovalMutation,
  useSearchAuditLogsQuery,
  useGetConfigRegistryQuery,
  useListConfigsQuery,
  useCreateConfigMutation,
  useUpdateConfigMutation,
  useGetConfigHistoryQuery,
  useListZonesQuery,
  useGetDeliveryPricingQuery,
  useSaveDeliveryPricingMutation,
  useCreateZoneMutation,
  useUpdateZoneMutation,
  useDeleteZoneMutation,
  useListSynonymsQuery,
  useUpsertSynonymMutation,
  useDeleteSynonymMutation,
  useGetOrderAnalyticsQuery,
} = governanceApi;
