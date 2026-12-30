"use client";

import { useState } from "react";
import { useOpenPrivatePhotoQuery } from "@/features/media/mediaApi";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Spinner } from "./Feedback";

/** Shows an ID photo, which only its owner and permitted admins can open. */
export function PrivatePhoto({ photo, alt = "", className }: { photo: string; alt?: string; className?: string }) {
  const { data, isError, error } = useOpenPrivatePhotoQuery(photo);
  const [broken, setBroken] = useState(false);
  if (isError || broken) {
    return <span className="p-4 text-center text-[13px]">{isError ? normalizeApiError(error as never).message : "This photo couldn’t be opened. Please try again."}</span>;
  }
  if (!data) return <Spinner size={22} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={data.url} alt={alt} className={className} referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
}
