"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { OnboardingRestaurant } from "@/features/vendor/vendorOpsApi";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Stamp } from "@/components/ds/Feedback";
import { TextInput } from "@/components/ds/Form";
import { Logo } from "@/components/ds/Layout";
import { Cover } from "@/components/discovery/Cover";
import { PortalLoading, WrongRole } from "@/components/shell/PortalShell";
import { useManagedStores, useVendorGuard } from "./useVendorGuard";

/** /vendor — routes straight into the only store, or lets a multi-store owner (or an admin) pick. */
export function VendorDashboard() {
  const router = useRouter();
  const { user, isReady, isSessionLoading, isVendor, isAdmin, isStaff } = useVendorGuard();
  const { data: stores = [], isLoading, isError, error, refetch } = useManagedStores();
  const [search, setSearch] = useState("");
  const storeHref = useCallback((id: string) => (isStaff ? `/vendor/${id}/orders` : `/vendor/${id}`), [isStaff]);

  useEffect(() => {
    if (!isReady || !isVendor || isAdmin || isLoading || isError) return;
    if (stores.length === 0 && !isStaff) router.replace("/vendor/onboarding");
    else if (stores.length === 1) router.replace(storeHref(stores[0].id));
  }, [isReady, isVendor, isAdmin, isStaff, isLoading, isError, stores, router, storeHref]);

  const redirecting = !isAdmin && !isError && (stores.length === 1 || (stores.length === 0 && !isStaff));
  if (isSessionLoading || !isReady || isLoading || redirecting) {
    if (isReady && !isVendor) return <WrongRole accent="vendor" title="Not a vendor account" body="Register a business account to manage a store." cta={{ href: "/vendor/signup", label: "Register your business" }} />;
    return <PortalLoading />;
  }

  const term = search.trim().toLowerCase();
  const shown = (stores as OnboardingRestaurant[]).filter((s) => `${s.name} ${s.address}`.toLowerCase().includes(term));

  return (
    <div data-accent="vendor" className="min-h-screen bg-paper">
      <header className="flex h-[72px] items-center justify-between px-6 sm:px-10"><Logo /><span className="text-[13.5px] text-mute">{user?.name}</span></header>
      <main className="mx-auto max-w-5xl px-6 py-12 sm:px-10">
        <h1 className="t-display text-[clamp(44px,6vw,80px)]">{isAdmin ? "All stores" : "Your stores"}<span className="text-[var(--accent)]">.</span></h1>
        {isAdmin && !isError && <TextInput label="Find a store" icon="search" wrapperClassName="mt-8 max-w-md" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or address" />}
        {isError && <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />}
        {isStaff && !isError && !shown.length && <Empty icon="store" title="You’re not linked to a store" body="Ask the store’s owner to add you as staff." />}
        {isAdmin && !isError && !shown.length && <Empty icon="store" title={term ? "No stores match" : "No stores yet"} body={term ? "Try another name or address." : "Stores appear here once a vendor signs up."} />}
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {shown.map((s) => (
            <Link key={s.id} href={storeHref(s.id)} className="ticket lift group overflow-hidden">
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
          {!isAdmin && !isStaff && <Link href="/vendor/onboarding?new=1" className="grid min-h-48 place-items-center rounded-[20px] border-2 border-dashed border-paper-3 text-mute transition-colors hover:border-ink hover:text-ink">
            <span className="flex flex-col items-center gap-2 font-semibold"><Icon name="plus" size={22} /> Open another store</span>
          </Link>}
        </div>
      </main>
    </div>
  );
}
