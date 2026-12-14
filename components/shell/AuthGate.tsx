"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/features/auth/hooks";
import type { User } from "@/features/auth/types";

/** Renders children only for a signed-in user; otherwise bounces to /login and back. */
export function AuthGate({ children, fallback }: { children: (user: User) => ReactNode; fallback?: ReactNode }) {
  const { user, isAuthenticated, isSessionLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isSessionLoading && !isAuthenticated) router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
  }, [isSessionLoading, isAuthenticated, router, pathname]);

  if (isSessionLoading || !isAuthenticated || !user) {
    return (
      fallback ?? (
        <div className="space-y-4">
          <div className="skel h-14 w-2/3 rounded-[14px]" />
          <div className="skel h-56 rounded-[24px]" />
          <div className="skel h-40 rounded-[20px]" />
        </div>
      )
    );
  }
  return <>{children(user)}</>;
}
