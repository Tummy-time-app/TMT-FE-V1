import { baseApi } from "@/store/api/baseApi";
import { v1 } from "@/store/api/v1";

/**
 * Rider onboarding — user-service routes/riderRoutes.ts (RON-001..RON-005,
 * BR-24): draft save, bank name-match verification, submission for review,
 * plus live location pings. Admin reviews it via PATCH /admin/riders/:id/onboarding.
 */

export type RiderOnboardingStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "requires_correction"
  | "approved"
  | "rejected"
  | "suspended";

export type VehicleType = "bicycle" | "motorcycle" | "car" | "van";
export type EmploymentType = "independent" | "company_supported";

export interface RiderOnboarding {
  id: string;
  userId: string;
  vehicleType: VehicleType;
  plateNumber: string | null;
  state: string | null;
  verificationStatus: "pending" | "verified" | "rejected";
  onboardingStatus: RiderOnboardingStatus;
  employmentType: EmploymentType | null;
  correctionNotes: Record<string, string> | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  identityDocs: Record<string, string> | null;
  bankCode: string | null;
  bankAccountNumber: string | null;
  bankAccountName: string | null;
  bankVerified: boolean;
  isOnline: boolean;
  rating: string;
  createdAt: string;
  updatedAt: string;
}

export interface RiderOnboardingDraft {
  vehicleType?: VehicleType;
  plateNumber?: string | null;
  state?: string;
  employmentType?: EmploymentType;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  identityDocs?: Record<string, string> | null;
  bankCode?: string | null;
  bankAccountNumber?: string | null;
  /** From confirmBankChange, when the change needs the emailed code. */
  bankChangeToken?: string;
}

export const riderOnboardingApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getRiderOnboarding: b.query<RiderOnboarding, void>({
      queryFn: v1(() => "/api/v1/rider/onboarding", (d) => (d as { onboarding: RiderOnboarding }).onboarding),
      providesTags: ["RiderOnboarding"],
    }),
    saveRiderOnboardingDraft: b.mutation<RiderOnboarding, RiderOnboardingDraft>({
      queryFn: v1((body) => ({ url: "/api/v1/rider/onboarding/draft", method: "PUT", body }), (d) => (d as { onboarding: RiderOnboarding }).onboarding),
      invalidatesTags: ["RiderOnboarding"],
    }),
    verifyRiderBank: b.mutation<unknown, void>({
      queryFn: v1(() => ({ url: "/api/v1/rider/onboarding/verify-bank", method: "POST" })),
      invalidatesTags: ["RiderOnboarding"],
    }),
    submitRiderOnboarding: b.mutation<RiderOnboarding, void>({
      queryFn: v1(() => ({ url: "/api/v1/rider/onboarding/submit", method: "POST" }), (d) => (d as { onboarding: RiderOnboarding }).onboarding),
      invalidatesTags: ["RiderOnboarding", "RiderProfile"],
    }),
    updateRiderLocation: b.mutation<unknown, { userId: string; lat: number; lng: number }>({
      queryFn: v1(({ userId, lat, lng }) => ({ url: `/api/v1/rider/profile/${userId}/location`, method: "PUT", body: { lat, lng } })),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetRiderOnboardingQuery,
  useSaveRiderOnboardingDraftMutation,
  useVerifyRiderBankMutation,
  useSubmitRiderOnboardingMutation,
  useUpdateRiderLocationMutation,
} = riderOnboardingApi;

/** Common Nigerian settlement banks (CBN codes) for onboarding pickers. */
export const NIGERIAN_BANKS: { code: string; name: string }[] = [
  { code: "044", name: "Access Bank" },
  { code: "000304", name: "Alternative Bank" },
  { code: "565", name: "Carbon" },
  { code: "023", name: "Citibank Nigeria" },
  { code: "050", name: "Ecobank Nigeria" },
  { code: "070", name: "Fidelity Bank" },
  { code: "011", name: "First Bank of Nigeria" },
  { code: "214", name: "First City Monument Bank" },
  { code: "51318", name: "FairMoney Microfinance Bank" },
  { code: "00103", name: "Globus Bank" },
  { code: "058", name: "Guaranty Trust Bank" },
  { code: "301", name: "Jaiz Bank" },
  { code: "082", name: "Keystone Bank" },
  { code: "50211", name: "Kuda Microfinance Bank" },
  { code: "303", name: "Lotus Bank" },
  { code: "999992", name: "OPay" },
  { code: "107", name: "Optimus Bank" },
  { code: "999991", name: "PalmPay" },
  { code: "104", name: "Parallex Bank" },
  { code: "50515", name: "Moniepoint MFB" },
  { code: "076", name: "Polaris Bank" },
  { code: "105", name: "PremiumTrust Bank" },
  { code: "101", name: "Providus Bank" },
  { code: "106", name: "Signature Bank" },
  { code: "221", name: "Stanbic IBTC Bank" },
  { code: "068", name: "Standard Chartered" },
  { code: "232", name: "Sterling Bank" },
  { code: "100", name: "SunTrust Bank" },
  { code: "302", name: "TAJ Bank" },
  { code: "102", name: "Titan Bank" },
  { code: "032", name: "Union Bank of Nigeria" },
  { code: "033", name: "United Bank for Africa" },
  { code: "215", name: "Unity Bank" },
  { code: "566", name: "VFD Microfinance Bank" },
  { code: "035", name: "Wema Bank" },
  { code: "057", name: "Zenith Bank" },
];

export const bankName = (code?: string | null) => NIGERIAN_BANKS.find((b) => b.code === code)?.name ?? "Bank";
