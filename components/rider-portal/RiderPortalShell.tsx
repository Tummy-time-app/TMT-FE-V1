"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useSetRiderOnlineStatusMutation } from "@/features/rider/riderProfileApi";
import { useUpdateRiderLocationMutation } from "@/features/rider/riderOnboardingApi";
import { useGetActiveDeliveriesQuery, useGetAvailableDeliveriesQuery } from "@/features/rider/riderOrdersApi";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { useToast } from "@/components/ds/Toast";
import { JoinPortal } from "@/components/shell/JoinPortal";
import { PortalLoading, PortalShell } from "@/components/shell/PortalShell";
import { useRiderGuard } from "./useRiderGuard";

export type RiderSection = "dashboard" | "deliveries" | "history" | "earnings" | "profile";
const TITLES: Record<RiderSection, string> = { dashboard: "Today", deliveries: "Delivery jobs", history: "History", earnings: "Earnings", profile: "Profile" };

/** While online, share position with dispatch every ~30s. */
function useLocationBeacon(userId: string | undefined, online: boolean) {
  const [send] = useUpdateRiderLocationMutation();
  const last = useRef(0);
  useEffect(() => {
    if (!userId || !online || typeof navigator === "undefined" || !navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const now = Date.now();
        if (now - last.current < 30000) return;
        last.current = now;
        void send({ userId, lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 15000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [userId, online, send]);
}

export function OnlineToggle({ userId, online, big = false }: { userId: string; online: boolean; big?: boolean }) {
  const [set, { isLoading }] = useSetRiderOnlineStatusMutation();
  const toast = useToast();
  return (
    <button
      disabled={isLoading}
      onClick={async () => {
        try {
          await set({ userId, isOnline: !online }).unwrap();
          toast.success(online ? "You’re offline" : "You’re online", online ? undefined : "New jobs will appear as they come in.");
        } catch (e) {
          toast.error("Couldn’t switch", normalizeApiError(e as never).message);
        }
      }}
      className={cn(
        "relative inline-flex items-center gap-3 rounded-full font-semibold transition-all disabled:opacity-60",
        big ? "h-16 pl-2 pr-7 text-[17px]" : "h-10 pl-1.5 pr-4 text-[13.5px]",
        online ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "bg-ink text-paper",
      )}
    >
      <span className={cn("grid place-items-center rounded-full bg-paper/20", big ? "size-12" : "size-7")}>
        <span className={cn("rounded-full", big ? "size-3.5" : "size-2", online ? "animate-pulse bg-paper" : "bg-paper/50")} />
      </span>
      {online ? "Online" : "Go online"}
    </button>
  );
}

export function RiderPortalShell({ active, children }: { active: RiderSection; children: ReactNode }) {
  const router = useRouter();
  const { user, isReady, isSessionLoading, isRider, isAdmin, canSeeJobs, riderProfile, isLoadingProfile } = useRiderGuard();
  const online = !!riderProfile?.isOnline;
  const verified = isAdmin || riderProfile?.verificationStatus === "verified";
  const { data: jobs = [] } = useGetAvailableDeliveriesQuery(undefined, { skip: !canSeeJobs || !verified, pollingInterval: 20000 });
  const { data: myJobs = [] } = useGetActiveDeliveriesQuery(undefined, { skip: !isRider || !verified, pollingInterval: 20000 });
  // Everything on the Delivery jobs page: accepted, and still on offer.
  const jobCount = new Set([...myJobs, ...(canSeeJobs ? jobs : [])].map((o) => o.id)).size;
  useLocationBeacon(user?.id, online && verified);

  useEffect(() => {
    if (isRider && riderProfile && !verified) router.replace("/rider/onboarding");
  }, [isRider, riderProfile, verified, router]);

  if (isSessionLoading || !isReady || (isRider && (isLoadingProfile || (riderProfile && !verified)))) return <PortalLoading />;
  if (!isRider) return <JoinPortal accent="rider" />;

  return (
    <PortalShell
      accent="rider"
      role="Rider"
      title={TITLES[active]}
      actions={user && riderProfile ? <OnlineToggle userId={user.id} online={online} /> : undefined}
      nav={[
        {
          items: [
            { href: "/rider", label: "Today", icon: "home", exact: true },
            { href: "/rider/deliveries", label: "Delivery jobs", icon: "bike", badge: jobCount || null },
          ],
        },
        {
          label: "You",
          items: [
            { href: "/rider/history", label: "History", icon: "history" },
            { href: "/rider/earnings", label: "Earnings", icon: "wallet" },
            ...(isAdmin ? [] : [{ href: "/rider/profile", label: "Profile", icon: "user" as const }]),
          ],
        },
      ]}
    >
      {children}
    </PortalShell>
  );
}
