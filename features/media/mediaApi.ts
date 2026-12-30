import { baseApi } from "@/store/api/baseApi";
import { v1 } from "@/store/api/v1";

/** user-service mediaRoutes.ts: photo uploads, and opening private photos. */
export type MediaFolder = "vendor-logos" | "vendor-covers" | "menu-items" | "verification-docs";

export interface SignedUpload {
  success: boolean;
  uploadUrl?: string;
  /** What to save: a link, or a `private:` reference for ID documents. */
  publicUrl?: string;
  fields?: Record<string, string>;
  headers?: Record<string, string>;
  method?: "POST" | "PUT";
  error?: string;
}

export const isPrivatePhoto = (value: string) => value.startsWith("private:");

export const mediaApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    requestSignedUpload: b.mutation<SignedUpload, { folder: MediaFolder; contentType: string; sizeBytes: number }>({
      queryFn: v1((body) => ({ url: "/api/v1/media/signed-upload", method: "POST", body })),
    }),
    /** The link stops working after 5 minutes, so it isn't kept once the photo is closed. */
    openPrivatePhoto: b.query<{ url: string }, string>({
      queryFn: v1((ref) => ({ url: "/api/v1/media/view", method: "POST", body: { ref } })),
      keepUnusedDataFor: 0,
    }),
  }),
  overrideExisting: false,
});

export const { useRequestSignedUploadMutation, useOpenPrivatePhotoQuery } = mediaApi;
