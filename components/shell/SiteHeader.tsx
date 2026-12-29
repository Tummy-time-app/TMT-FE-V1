"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks";
import { canUseAllPortals, defaultRouteForRole, PORTALS } from "@/features/auth/roleHome";
import { useLogoutCurrentMutation } from "@/features/account/accountApi";
import { useCart } from "@/lib/CartContext";
import { useMounted } from "@/lib/useMounted";
import { useProfile } from "@/lib/ProfileContext";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Avatar, Logo } from "@/components/ds/Layout";
import { LocationSheet } from "./LocationSheet";

const NAV: { href: string; label: string; icon: IconName; tint: string; soon?: boolean }[] = [
  { href: "/foods", label: "Food", icon: "utensils", tint: "bg-pepper-soft text-pepper-deep" },
  { href: "/vendors/restaurants", label: "Kitchens", icon: "flame", tint: "bg-palm-soft text-[#9a5f00]" },
  { href: "/vendors/shops", label: "Shops", icon: "store", tint: "bg-sky-soft text-sky" },
  { href: "/vendors/markets", label: "Markets", icon: "basket", tint: "bg-leaf-soft text-leaf" },
  { href: "/personal-shopper", label: "Shopper", icon: "bag", tint: "bg-[#efdcea] text-plum", soon: true },
  { href: "/offers", label: "Offers", icon: "percent", tint: "bg-pepper text-white" },
];

const UTILITY = [
  { href: "/vendor/signup", label: "Sell on TummyTime" },
  { href: "/rider/signup", label: "Ride with us" },
  { href: "/help", label: "Help" },
];

const ACCOUNT_LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: "/orders", label: "Orders", icon: "receipt" },
  { href: "/wallet", label: "Wallet", icon: "wallet" },
  { href: "/loyalty-points", label: "Rewards", icon: "gift" },
  { href: "/favorites", label: "Favourites", icon: "heart" },
  { href: "/addresses", label: "Addresses", icon: "pin" },
  { href: "/notifications", label: "Notifications", icon: "bell" },
  { href: "/profile", label: "Profile", icon: "user" },
  { href: "/profile/security", label: "Security", icon: "shield" },
];

export function SiteHeader({ tone = "paper" }: { tone?: "paper" | "transparent" }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const { user, isAuthenticated, isSessionLoading, logout } = useAuth();
  const { profile } = useProfile();
  const { cartCount } = useCart();
  const [logoutRemote] = useLogoutCurrentMutation();
  const mounted = useMounted();
  const [scrolled, setScrolled] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const [navPath, setNavPath] = useState(pathname);
  if (navPath !== pathname) {
    setNavPath(pathname);
    setDrawer(false);
    setMenuOpen(false);
    setSearchOpen(false);
  }

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
    closeSearch();
  };

  const signOut = async () => {
    try {
      await logoutRemote().unwrap();
    } catch {
      /* session may already be gone server-side — clear locally regardless */
    }
    logout();
    router.push("/");
  };

  const portalHref = user ? defaultRouteForRole(user.role) : "/";
  const portals = canUseAllPortals(user?.role) ? PORTALS : [{ href: portalHref, label: "Open your dashboard" }];
  const isCustomer = !user || portalHref === "/";
  const firstName = (user?.name ?? "").split(" ")[0];
  const locationLabel = (mounted && profile.address.line1) || "Set delivery location";

  return (
    <>
      {/* Utility strip — scrolls away; the island below stays pinned. */}
      <div className="relative z-[51] bg-ink text-paper">
        <div className="mx-auto flex h-10 max-w-[1320px] items-center gap-4 px-4 text-[13px] sm:px-6">
          <button onClick={() => setLocOpen(true)} className="group flex min-w-0 items-center gap-2 text-left">
            <span className="relative grid size-5 shrink-0 place-items-center rounded-full bg-pepper">
              <Icon name="pin" size={11} strokeWidth={2.4} />
            </span>
            <span className="shrink-0 text-paper/55">Deliver to</span>
            <span className="truncate font-semibold text-paper underline decoration-paper/25 underline-offset-4 group-hover:decoration-palm">
              {locationLabel}
            </span>
            <Icon name="chevronDown" size={13} className="shrink-0 text-paper/60 transition-transform group-hover:translate-y-0.5" />
          </button>
          <p className="mx-auto hidden items-center gap-2 text-paper/55 lg:flex">
            <span className="size-1.5 rounded-full bg-palm" />
            Delivery or pickup from restaurants, shops and markets
          </p>
          <nav className="ml-auto hidden shrink-0 items-center gap-5 md:flex lg:ml-0" aria-label="For partners">
            {UTILITY.map((u) => (
              <Link key={u.href} href={u.href} className="text-paper/70 transition-colors hover:text-palm">
                {u.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <header className={cn("sticky top-0 z-50 px-3 pt-3 sm:px-5", tone === "paper" && !scrolled && "bg-paper")}>
        {/* Concentric corners: 64px bar, 10px right inset, so the last control must be 44px tall. */}
        <div
          className={cn(
            "mx-auto flex h-[64px] max-w-[1320px] items-center gap-2 rounded-full bg-chalk/90 pl-4 pr-2.5 ring-1 ring-[var(--hair)] backdrop-blur-xl transition-shadow duration-300 sm:pl-5 lg:gap-4",
            scrolled ? "shadow-[0_18px_40px_-18px_rgb(21_17_14/0.35)]" : "shadow-[var(--shadow-1)]",
          )}
        >
          <Link href="/" className="shrink-0" aria-label="TummyTime home">
            <Logo className="max-[359px]:[&_img]:h-9" />
          </Link>

          {/* Nav links; the search field slides over them when the search icon is pressed. */}
          <div className="relative flex min-w-0 flex-1 items-center justify-end xl:justify-center">
            <nav
              className={cn("hidden items-center gap-1 transition-opacity duration-200 xl:flex", searchOpen && "pointer-events-none opacity-0")}
              aria-label="Primary"
              aria-hidden={searchOpen || undefined}
            >
              {NAV.map((n) => {
                const active = pathname === n.href || pathname.startsWith(n.href + "/");
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-[14px] font-semibold transition-colors duration-200",
                      active ? "bg-ink text-paper" : "text-ink-2 hover:bg-paper-2",
                    )}
                  >
                    <span className={cn("grid size-7 place-items-center rounded-full transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110", n.tint)}>
                      <Icon name={n.icon} size={14} strokeWidth={2.2} />
                    </span>
                    {n.label}{n.soon && <span className="text-[11px] font-medium opacity-60">Soon</span>}
                  </Link>
                );
              })}
            </nav>
            {searchOpen && (
              <form onSubmit={submitSearch} className="absolute inset-y-0 left-2 right-1 flex items-center" role="search" style={{ animation: "search-in .35s var(--ease-out-expo) both" }}>
                <div className="flex h-11 w-full items-center gap-2.5 rounded-full bg-paper-2/80 pl-4 pr-1.5 ring-1 ring-[var(--hair-strong)] focus-within:ring-ink">
                  <Icon name="search" size={16} className="shrink-0 text-mute" />
                  <input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && closeSearch()}
                    placeholder="Search dishes, kitchens, shops…"
                    aria-label="Search"
                    className="min-w-0 flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-mute-2"
                  />
                  <button type="submit" disabled={!query.trim()} className="btn btn-primary btn-sm shrink-0">
                    Search
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
              className={cn("grid size-11 shrink-0 place-items-center rounded-full transition-colors", searchOpen ? "bg-ink text-paper" : "text-ink hover:bg-paper-2")}
              aria-label={searchOpen ? "Close search" : "Search"}
              aria-expanded={searchOpen}
            >
              <Icon name={searchOpen ? "close" : "search"} size={18} />
            </button>

            <Link
              href="/cart"
              aria-label={`Cart, ${cartCount} items`}
              className="group relative grid size-11 shrink-0 place-items-center rounded-full bg-pepper text-white shadow-[0_8px_18px_-8px_var(--color-pepper)] transition-transform duration-300 hover:-translate-y-0.5"
            >
              <Icon name="bag" size={18} className="transition-transform group-hover:-rotate-6" />
              {mounted && cartCount > 0 && (
                <span key={cartCount} className="t-num absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[10.5px] font-bold text-paper ring-2 ring-chalk" style={{ animation: "rise .4s var(--ease-spring) both" }}>
                  {cartCount}
                </span>
              )}
            </Link>
            {!mounted || isSessionLoading ? (
              <div className="skel hidden size-11 shrink-0 rounded-full sm:block" />
            ) : isAuthenticated && user ? (
              // Phones have no room for this; the menu drawer has the same links.
              <div className="relative hidden sm:block" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  className="flex shrink-0 items-center gap-2 rounded-full bg-paper-2/70 p-1.5 pr-3 transition-colors hover:bg-paper-2"
                  aria-expanded={menuOpen}
                >
                  <Avatar name={user.name} size={32} tone="accent" />
                  <span className="hidden text-[13.5px] font-semibold lg:inline">{firstName}</span>
                  <Icon name="chevronDown" size={14} className={cn("text-mute transition-transform", menuOpen && "rotate-180")} />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 top-[calc(100%+10px)] w-72 overflow-hidden rounded-[22px] bg-chalk p-2 shadow-[var(--shadow-3)] ring-1 ring-[var(--hair)]" style={{ animation: "rise .35s var(--ease-out-expo) both" }}>
                    <div className="flex items-center gap-3 rounded-[16px] bg-paper p-3">
                      <Avatar name={user.name} size={40} />
                      <div className="min-w-0">
                        <p className="truncate text-[14.5px] font-semibold">{user.name}</p>
                        <p className="truncate text-[12.5px] text-mute">{user.email || user.phone}</p>
                      </div>
                    </div>
                    {!isCustomer &&
                      portals.map((p) => (
                        <Link key={p.href} href={p.href} className="mt-1 flex items-center justify-between rounded-[12px] bg-ink px-3 py-2.5 text-[13.5px] font-semibold text-paper">
                          {p.label} <Icon name="arrowUpRight" size={15} />
                        </Link>
                      ))}
                    <div className="mt-1 grid grid-cols-2 gap-1">
                      {ACCOUNT_LINKS.map((l) => (
                        <Link key={l.href} href={l.href} className="flex items-center gap-2 rounded-[12px] px-3 py-2.5 text-[13.5px] font-medium hover:bg-paper">
                          <Icon name={l.icon} size={16} className="text-mute" />
                          {l.label}
                        </Link>
                      ))}
                    </div>
                    <div className="rule my-1" />
                    <button onClick={signOut} className="flex w-full items-center gap-2 rounded-[12px] px-3 py-2.5 text-[13.5px] font-semibold text-pepper-deep hover:bg-pepper-soft">
                      <Icon name="logout" size={16} /> Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden shrink-0 items-center gap-1 sm:flex">
                <Link href="/login" className="btn btn-bare !px-3 text-[14px]">
                  Sign in
                </Link>
                <Link href="/signup" className="btn btn-primary group !text-[13.5px]">
                  Get started <Icon name="arrowRight" size={15} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            )}

            <button onClick={() => setDrawer(true)} className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-paper xl:hidden" aria-label="Open menu">
              <Icon name="menu" size={18} />
            </button>
          </div>
        </div>
      </header>

      {drawer && (
        <div className="fixed inset-0 z-[80] xl:hidden">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={() => setDrawer(false)} style={{ animation: "fade .2s both" }} />
          <aside className="absolute inset-y-0 right-0 flex w-[min(400px,88vw)] flex-col bg-ink text-paper" style={{ animation: "slide-in-right .45s var(--ease-out-expo) both" }}>
            <div className="flex h-[68px] items-center justify-between px-5">
              <Logo mono />
              <button onClick={() => setDrawer(false)} className="grid size-10 place-items-center rounded-full bg-paper/10" aria-label="Close menu">
                <Icon name="close" size={18} />
              </button>
            </div>
            <button onClick={() => { setDrawer(false); setLocOpen(true); }} className="mx-5 flex items-center gap-3 rounded-[16px] bg-paper/10 p-3 text-left">
              <Icon name="pin" size={18} className="text-pepper" />
              <span className="min-w-0 flex-1 truncate text-[14px]">{locationLabel}</span>
              <Icon name="chevronRight" size={16} />
            </button>
            <nav className="mt-4 flex-1 overflow-y-auto px-5">
              <div className="flex flex-wrap gap-x-4 gap-y-1 pb-2 text-[13px] text-paper/60">
                {UTILITY.map((u) => <Link key={u.href} href={u.href} className="hover:text-palm">{u.label}</Link>)}
              </div>
              {NAV.map((n, i) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className="flex items-center justify-between border-b border-paper/10 py-4 font-display text-[30px] font-bold tracking-tight"
                  style={{ animation: `rise .6s var(--ease-out-expo) ${60 + i * 40}ms both` }}
                >
                  <span className="flex items-center gap-4">
                    <span className={cn("grid size-10 place-items-center rounded-full", n.tint)}>
                      <Icon name={n.icon} size={18} strokeWidth={2.2} />
                    </span>
                    {n.label}{n.soon && <span className="text-[13px] font-medium text-paper/60">Soon</span>}
                  </span>
                  <Icon name="arrowUpRight" size={22} className="text-paper/40" />
                </Link>
              ))}
              {!isCustomer && (
                <div className="mt-5 space-y-2">
                  {portals.map((p) => (
                    <Link key={p.href} href={p.href} className="flex items-center justify-between rounded-[12px] bg-paper px-3 py-3 text-[14px] font-semibold text-ink">
                      {p.label} <Icon name="arrowUpRight" size={15} />
                    </Link>
                  ))}
                </div>
              )}
              {isAuthenticated && (
                <div className="grid grid-cols-2 gap-2 py-5">
                  {ACCOUNT_LINKS.map((l) => (
                    <Link key={l.href} href={l.href} className="flex items-center gap-2 rounded-[12px] bg-paper/5 px-3 py-3 text-[14px]">
                      <Icon name={l.icon} size={16} className="text-paper/50" /> {l.label}
                    </Link>
                  ))}
                </div>
              )}
            </nav>
            <div className="border-t border-paper/10 p-5">
              {isAuthenticated ? (
                <button onClick={signOut} className="btn btn-block bg-paper/10 text-paper">
                  <Icon name="logout" size={16} /> Sign out
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/login" className="btn bg-paper/10 text-paper">Sign in</Link>
                  <Link href="/signup" className="btn btn-accent">Get started</Link>
                </div>
              )}
            </div>
          </aside>
          <style>{`@keyframes slide-in-right { from { transform: translateX(40px); opacity: 0 } to { transform: none; opacity: 1 } }`}</style>
        </div>
      )}

      <style>{`@keyframes search-in { from { opacity: 0; clip-path: inset(0 0 0 100% round 999px) } to { opacity: 1; clip-path: inset(0 0 0 0 round 999px) } }`}</style>
      <LocationSheet open={locOpen} onClose={() => setLocOpen(false)} />
    </>
  );
}
