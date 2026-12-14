"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ds/Icon";

const ERROR_MESSAGES: Record<string, string> = {
  invalid_or_expired_token: "That verification link is invalid or has expired.",
};

/**
 * Reads ?verified= from user-service's verify-email redirect and shows the
 * outcome once, then strips the param so a refresh doesn't re-show it.
 */
export function VerifiedBanner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [dismissed, setDismissed] = useState(false);

  const verified = searchParams.get("verified");
  if (!verified || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    router.replace(pathname, { scroll: false });
  };
  const ok = verified === "true";
  const message = ok
    ? "Your email is verified. Welcome to the table."
    : ERROR_MESSAGES[searchParams.get("error") ?? ""] ?? "We couldn't verify your email.";

  return (
    <div className="mx-auto max-w-[1320px] px-4 pt-4 sm:px-6" role={ok ? "status" : "alert"}>
      <div
        className={`flex items-center gap-3 rounded-[16px] px-4 py-3 ${ok ? "bg-leaf text-paper" : "bg-pepper text-white"}`}
        style={{ animation: "rise .6s var(--ease-out-expo) both" }}
      >
        <Icon name={ok ? "check" : "alert"} size={18} strokeWidth={2.2} />
        <p className="flex-1 text-[14px] font-medium">
          {message}{" "}
          <Link href="/login" className="font-semibold underline underline-offset-2">
            {ok ? "Sign in" : "Sign in to request a new link"}
          </Link>
        </p>
        <button onClick={dismiss} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
          <Icon name="close" size={16} />
        </button>
      </div>
    </div>
  );
}
