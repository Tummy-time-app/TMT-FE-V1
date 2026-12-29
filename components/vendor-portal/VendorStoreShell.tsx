"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useUpdateStoreStatusMutation } from "@/features/vendor/vendorApi";
import { useGetVendorDashboardQuery } from "@/features/vendor/vendorOrdersApi";
import type { StoreStatus, VendorRestaurant } from "@/features/vendor/types";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty } from "@/components/ds/Feedback";
import { useToast } from "@/components/ds/Toast";
import { normalizeApiError } from "@/lib/utils/apiError";
import { PortalLoading, PortalShell, WrongRole, type PortalNavGroup } from "@/components/shell/PortalShell";
import { useManagedStores, useVendorGuard } from "./useVendorGuard";

export type VendorSection =
  | "overview"
  | "orders"
  | "menu"
  | "menu-new"
  | "menu-edit"
  | "menu-history"
  | "inventory"
  | "promotions"
  | "reviews"
  | "earnings"
  | "staff"
  | "settings";

const TITLES: Record<VendorSection, string> = {
  overview: "Overview",
  orders: "Orders",
  menu: "Menu",
  "menu-new": "New item",
  "menu-edit": "Edit menu",
  "menu-history": "Menu history",
  inventory: "Inventory",
  promotions: "Promotions",
  reviews: "Reviews",
  earnings: "Earnings",
  staff: "Staff",
  settings: "Settings",
};

const STATUS: Record<StoreStatus, { label: string; dot: string }> = {
  OPEN: { label: "Open", dot: "bg-leaf-bright" },
  TEMPORARILY_CLOSED: { label: "Busy / paused", dot: "bg-palm" },
  CLOSED: { label: "Closed", dot: "bg-pepper" },
};

function StoreSwitcher({ stores, current, isAdmin, isStaff }: { stores: VendorRestaurant[]; current?: VendorRestaurant; isAdmin: boolean; isStaff: boolean }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 rounded-[14px] bg-paper/[0.06] p-2.5 text-left hover:bg-paper/[0.1]">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[var(--accent)] font-display text-[16px] font-bold text-[var(--accent-ink)]">
          {current?.name?.[0] ?? "?"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold">{current?.name ?? "Store"}</span>
          {current && (
            <span className="flex items-center gap-1.5 text-[11.5px] text-paper/50">
              <span className={cn("size-1.5 rounded-full", STATUS[current.storeStatus]?.dot)} /> {STATUS[current.storeStatus]?.label}
            </span>
          )}
        </span>
        <Icon name="chevronDown" size={14} className="text-paper/40" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 z-20 mt-1.5 max-h-[60vh] overflow-y-auto rounded-[14px] border border-paper/10 bg-[#211b17] p-1 shadow-2xl">
            {stores.map((s) => (
              <button key={s.id} onClick={() => { setOpen(false); router.push(isStaff ? `/vendor/${s.id}/orders` : `/vendor/${s.id}`); }} className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-left text-[13.5px] hover:bg-paper/10">
                <span className={cn("size-1.5 rounded-full", STATUS[s.storeStatus]?.dot)} />
                <span className="flex-1 truncate">{s.name}</span>
                {s.id === current?.id && <Icon name="check" size={14} />}
              </button>
            ))}
            {!isStaff && <Link href={isAdmin ? "/vendor" : "/vendor/onboarding?new=1"} className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-[13.5px] text-paper/60 hover:bg-paper/10 hover:text-paper">
              <Icon name={isAdmin ? "search" : "plus"} size={14} /> {isAdmin ? "Find a store" : "Add a store"}
            </Link>}
          </div>
        </>
      )}
    </div>
  );
}

function StatusControl({ store }: { store: VendorRestaurant }) {
  const [update, { isLoading }] = useUpdateStoreStatusMutation();
  const toast = useToast();
  const set = async (s: StoreStatus) => {
    try {
      await update({ id: store.id, storeStatus: s }).unwrap();
      toast.success(s === "OPEN" ? "You’re open for orders" : s === "TEMPORARILY_CLOSED" ? "Paused new orders" : "Store closed");
    } catch (e) {
      toast.error("Couldn’t change status", normalizeApiError(e as never).message);
    }
  };
  return (
    <div className={cn("segmented hidden md:inline-flex", isLoading && "opacity-60")}>
      {(["OPEN", "TEMPORARILY_CLOSED", "CLOSED"] as StoreStatus[]).map((s) => (
        <button key={s} data-active={store.storeStatus === s || undefined} onClick={() => store.storeStatus !== s && set(s)} disabled={isLoading}>
          <span className={cn("mr-1.5 inline-block size-1.5 rounded-full", STATUS[s].dot)} />
          {s === "TEMPORARILY_CLOSED" ? "Busy" : STATUS[s].label}
        </button>
      ))}
    </div>
  );
}

/** Every /vendor/[id]/* page: guard, store switcher, sections. */
export function VendorStoreShell({ storeId, active, children }: { storeId: string; active: VendorSection; children: ReactNode }) {
  const { isReady, isSessionLoading, isVendor, isAdmin, isStaff, isManager } = useVendorGuard();
  const { data: stores = [] } = useManagedStores();
  const { data: dash } = useGetVendorDashboardQuery(storeId, { skip: !isReady || !isVendor, pollingInterval: 30000 });
  const store = stores.find((s) => s.id === storeId);

  if (isSessionLoading || !isReady) return <PortalLoading />;
  if (!isVendor)
    return <WrongRole accent="vendor" title="Not a vendor account" body="Register a business account to manage a store on TummyTime." cta={{ href: "/vendor/signup", label: "Register your business" }} />;

  const base = `/vendor/${storeId}`;
  const allowed = !isStaff || active === "orders" || (active === "staff" && isManager);
  const staffNav: PortalNavGroup[] = [
    {
      items: [
        { href: `${base}/orders`, label: "Orders", icon: "receipt", badge: dash?.actionRequired.newOrdersCount || null },
        ...(isManager ? [{ href: `${base}/staff`, label: "Staff", icon: "users" as const }] : []),
      ],
    },
  ];
  const ownerNav: PortalNavGroup[] = [
    {
      items: [
        { href: base, label: "Overview", icon: "grid", exact: true },
        { href: `${base}/orders`, label: "Orders", icon: "receipt", badge: dash?.actionRequired.newOrdersCount || null },
      ],
    },
    {
      label: "Catalogue",
      items: [
        {
          href: `${base}/menu`,
          label: "Menu",
          icon: "utensils",
          children: [
            { href: `${base}/menu`, label: "All items" },
            { href: `${base}/menu/new`, label: "Add item" },
            { href: `${base}/menu/edit`, label: "Categories & options" },
            { href: `${base}/menu/history`, label: "Change history" },
          ],
        },
        { href: `${base}/inventory`, label: "Inventory", icon: "box", badge: dash?.actionRequired.lowStockAlertsCount || null },
        { href: `${base}/promotions`, label: "Promotions", icon: "tag" },
      ],
    },
    {
      label: "Business",
      items: [
        { href: `${base}/reviews`, label: "Reviews", icon: "star" },
        { href: `${base}/earnings`, label: "Earnings", icon: "wallet" },
        { href: `${base}/staff`, label: "Staff", icon: "users" },
        { href: `${base}/settings`, label: "Settings", icon: "settings" },
      ],
    },
  ];

  return (
    <PortalShell
      accent="vendor"
      role="Vendor"
      nav={isStaff ? staffNav : ownerNav}
      switcher={<StoreSwitcher stores={stores} current={store} isAdmin={isAdmin} isStaff={isStaff} />}
      title={
        <span className="flex items-center gap-2">
          <span className="hidden text-mute sm:inline">{store?.name ?? "Store"}</span>
          <Icon name="chevronRight" size={14} className="hidden text-mute-2 sm:inline" />
          {TITLES[active]}
        </span>
      }
      actions={store && !isStaff ? <StatusControl store={store} /> : undefined}
      footer={
        !isAdmin && !isStaff && store?.verificationStatus && store.verificationStatus !== "VERIFIED" ? (
          <Link href="/vendor/onboarding" className="block rounded-[14px] bg-[var(--accent)]/15 p-3 text-[12.5px] text-paper/80 hover:bg-[var(--accent)]/25">
            <b className="block text-[var(--accent)]">{store.verificationStatus === "REJECTED" ? "Verification needs changes" : "Verification pending"}</b>
            Finish onboarding to go live →
          </Link>
        ) : undefined
      }
    >
      {allowed ? (
        children
      ) : (
        <Empty icon="lock" title="Only the owner can open this" action={<Link href={`${base}/orders`} className="btn btn-primary">Go to orders</Link>} />
      )}
    </PortalShell>
  );
}
