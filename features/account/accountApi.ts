import { baseApi } from "@/store/api/baseApi";
import { v1 } from "@/store/api/v1";
import { toAuthResponse, type BackendAuthResponse } from "@/features/auth/authApi";
import type { AuthResponse, User } from "@/features/auth/types";

/**
 * Customer account & security — TMT-BE-V1 user-service Sprint 1
 * (services/user-service/src/routes/userRoutes.ts, ONB-003..ONB-012).
 */

export type OtpChannel = "sms" | "voice" | "messaging";

export interface OtpChallenge {
  message: string;
  challengeId: string;
  channel: OtpChannel | "email";
  expiresAt: string;
  cooldownSeconds: number;
}

export interface UserSession {
  id: string;
  deviceName: string | null;
  deviceId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  lastUsedAt: string;
  expiresAt: string;
  createdAt: string;
  isCurrent: boolean;
}

export interface Consent {
  id: string;
  termsVersion: string;
  privacyVersion: string;
  acceptedAt: string;
  ipAddress: string | null;
}

export const CURRENT_TERMS_VERSION = "2026-01";
export const CURRENT_PRIVACY_VERSION = "2026-01";

const U = "/api/v1/user/auth";

/** A payout bank account being saved. */
export interface NewBank {
  bankCode: string;
  bankAccountNumber: string;
}

export const accountApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    requestOtp: b.mutation<OtpChallenge, { phone: string; purpose?: "login" | "register"; channel?: OtpChannel }>({
      queryFn: v1((body) => ({ url: `${U}/otp/request`, method: "POST", body })),
    }),

    verifyOtp: b.mutation<
      AuthResponse,
      {
        phone: string;
        code: string;
        purpose?: "login" | "register";
        name?: string;
        termsVersion?: string;
        privacyVersion?: string;
        deviceId?: string;
        deviceName?: string;
      }
    >({
      queryFn: v1(
        (body) => ({ url: `${U}/otp/verify`, method: "POST", body }),
        (data) => toAuthResponse(data as BackendAuthResponse),
      ),
      invalidatesTags: ["Auth", "Sessions"],
    }),

    requestPasswordReset: b.mutation<{ message: string }, { identifier: string; channel?: OtpChannel | "email" }>({
      queryFn: v1((body) => ({ url: `${U}/password-reset/request`, method: "POST", body })),
    }),

    confirmPasswordReset: b.mutation<{ message: string }, { identifier: string; code: string; newPassword: string }>({
      queryFn: v1((body) => ({ url: `${U}/password-reset/confirm`, method: "POST", body })),
    }),

    listSessions: b.query<UserSession[], void>({
      queryFn: v1(() => `${U}/sessions`, (d) => (d as { sessions: UserSession[] }).sessions),
      providesTags: ["Sessions"],
    }),

    revokeSession: b.mutation<{ revoked: boolean }, string>({
      queryFn: v1((id) => ({ url: `${U}/sessions/${id}`, method: "DELETE" })),
      invalidatesTags: ["Sessions"],
    }),

    logoutCurrent: b.mutation<{ message: string }, void>({
      queryFn: v1(() => ({ url: `${U}/logout`, method: "POST" })),
    }),

    logoutAll: b.mutation<{ message: string; revokedCount: number }, void>({
      queryFn: v1(() => ({ url: `${U}/logout-all`, method: "POST" })),
      invalidatesTags: ["Sessions"],
    }),

    /** Emails a code that approves this exact bank account and no other. */
    requestBankChangeCode: b.mutation<{ email: string; expiresAt: string; cooldownSeconds: number }, NewBank>({
      queryFn: v1((body) => ({ url: `${U}/bank-change/request`, method: "POST", body })),
    }),

    /** Swaps the emailed code for proof to send with the save. */
    confirmBankChange: b.mutation<{ bankChangeToken: string; expiresInSeconds: number }, NewBank & { code: string }>({
      queryFn: v1((body) => ({ url: `${U}/bank-change/confirm`, method: "POST", body })),
    }),

    requestContactChange: b.mutation<
      { requestId: string; contactType: "phone" | "email"; expiresAt: string },
      { contactType: "phone" | "email"; newValue: string; currentPassword?: string }
    >({
      queryFn: v1((body) => ({ url: `${U}/contact-change/request`, method: "POST", body })),
    }),

    verifyContactChange: b.mutation<{ user: User }, { requestId: string; code: string }>({
      queryFn: v1((body) => ({ url: `${U}/contact-change/verify`, method: "POST", body })),
      invalidatesTags: ["Auth"],
    }),

    listConsents: b.query<Consent[], void>({
      queryFn: v1(() => `${U}/consent`, (d) => (d as { consents: Consent[] }).consents),
      providesTags: ["Consents"],
    }),

    recordConsent: b.mutation<{ consent: Consent }, { termsVersion: string; privacyVersion: string }>({
      queryFn: v1((body) => ({ url: `${U}/consent`, method: "POST", body })),
      invalidatesTags: ["Consents"],
    }),

    deleteAccount: b.mutation<{ deleted: boolean; message: string }, { password?: string; reason?: string }>({
      queryFn: v1((body) => ({ url: `${U}/account/delete`, method: "POST", body })),
    }),
  }),
  overrideExisting: false,
});

export const {
  useRequestOtpMutation,
  useVerifyOtpMutation,
  useRequestPasswordResetMutation,
  useConfirmPasswordResetMutation,
  useListSessionsQuery,
  useRevokeSessionMutation,
  useLogoutCurrentMutation,
  useLogoutAllMutation,
  useRequestBankChangeCodeMutation,
  useConfirmBankChangeMutation,
  useRequestContactChangeMutation,
  useVerifyContactChangeMutation,
  useListConsentsQuery,
  useRecordConsentMutation,
  useDeleteAccountMutation,
} = accountApi;
