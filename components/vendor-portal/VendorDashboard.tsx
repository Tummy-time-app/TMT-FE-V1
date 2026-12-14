"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useGetMyStoresQuery } from "@/features/vendor/vendorApi";
import type { OnboardingRestaurant } from "@/features/vendor/vendorOpsApi";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Stamp } from "@/components/ds/Feedback";
import { Logo } from "@/components/ds/Layout";
import { Cover } from "@/components/discovery/Cover";
import { PortalLoading, WrongRole } from "@/components/shell/PortalShell";
import { useVendorGuard } from "./useVendorGuard";

/** /vendor — routes straight into the only store, or lets a multi-store owner pick. */
export function VendorDashboard() {
  const router = useRouter();
  const { user, isReady, isSessionLoading, isVendor } = useVendorGuard();
  const { data: stores = [], isLoading } = useGetMyStoresQuery(user?.id ?? "", { skip: !isReady || !isVendor });

  useEffect(() => {
    if (!isReady || !isVendor || isLoading) return;
    if (stores.length === 0) router.replace("/vendor/onboarding");
    else if (stores.length === 1) router.replace(`/vendor/${stores[0].id}`);
  }, [isReady, isVendor, isLoading, stores, router]);

  if (isSessionLoading || !isReady || isLoading || stores.length <= 1) {
    if (isReady && !isVendor) return <WrongRole accent="vendor" title="Not a vendor account" body="Register a business account to manage a store." cta={{ href: "/vendor/signup", label: "Register your business" }} />;
    return <PortalLoading />;
  }

  return (
    <div data-accent="vendor" className="min-h-screen bg-paper">
      <header className="flex h-[72px] items-center justify-between px-6 sm:px-10"><Logo /><span className="text-[13.5px] text-mute">{user?.name}</span></header>
      <main className="mx-auto max-w-5xl px-6 py-12 sm:px-10">
        <p className="t-eyebrow">Vendor</p>
        <h1 className="t-display mt-2 text-[clamp(44px,6vw,80px)]">Your stores<span className="text-[var(--accent)]">.</span></h1>
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {(stores as OnboardingRestaurant[]).map((s) => (
            <Link key={s.id} href={`/vendor/${s.id}`} className="ticket lift group overflow-hidden">
              <Cover src={s.coverImageUrl ?? s.imageUrl} name={s.name} className="aspect-[16/7]" rounded="rounded-none" />
              <div className="flex items-center gap-3 p-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[22px] font-bold">{s.name}</p>
                  <p className="truncate text-[13px] text-mute">{s.address}</p>
                </div>
                <Stamp status={s.storeStatus}>{s.storeStatus === "TEMPORARILY_CLOSED" ? "Busy" : s.storeStatus === "OPEN" ? "Open" : "Closed"}</Stamp>
              </div>
              {s.onboardingStatus && s.onboardingStatus !== "approved" && (
                <p className={cn("border-t hairline px-5 py-2.5 text-[12.5px] font-semibold", s.onboardingStatus === "requires_correction" ? "text-pepper" : "text-mute")}>
                  Onboarding: {s.onboardingStatus.replace(/_/g, " ")}
                </p>
              )}
            </Link>
          ))}
          <Link href="/vendor/onboarding?new=1" className="grid min-h-48 place-items-center rounded-[20px] border-2 border-dashed border-paper-3 text-mute transition-colors hover:border-ink hover:text-ink">
            <span className="flex flex-col items-center gap-2 font-semibold"><Icon name="plus" size={22} /> Open another store</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
