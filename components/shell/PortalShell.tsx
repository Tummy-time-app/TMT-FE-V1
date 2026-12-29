"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useAuth } from "@/features/auth/hooks";
import { canUseAllPortals, PORTALS } from "@/features/auth/roleHome";
import { useLogoutCurrentMutation } from "@/features/account/accountApi";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Avatar, Logo } from "@/components/ds/Layout";

export interface PortalNavItem {
  href: string;
  label: string;
  icon: IconName;
  /** Exact match only (for index routes like /vendor/123). */
  exact?: boolean;
  badge?: number | string | null;
  children?: { href: string; label: string }[];
}

export interface PortalNavGroup {
  label?: string;
  items: PortalNavItem[];
}

const COLLAPSE_KEY = "tt:portal-collapsed";
const listeners = new Set<() => void>();
function readCollapsed() {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}
function setCollapsedStore(v: boolean) {
  try {
    window.localStorage.setItem(COLLAPSE_KEY, v ? "1" : "0");
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

/**
 * The ops console used by vendor, rider and admin portals: an ink sidebar
 * tinted by the role accent, a slim top bar, and a paper canvas.
 */
export function PortalShell({
  accent,
  role,
  nav,
  switcher,
  title,
  actions,
  children,
  footer,
}: {
  accent: "vendor" | "rider" | "admin";
  role: string;
  nav: PortalNavGroup[];
  switcher?: ReactNode;
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [logoutCurrent] = useLogoutCurrentMutation();
  const collapsed = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    readCollapsed,
    () => false,
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [navPath, setNavPath] = useState(pathname);
  if (navPath !== pathname) {
    setNavPath(pathname);
    setMobileOpen(false);
    setMenuOpen(false);
  }

  const isActive = (i: PortalNavItem) =>
    i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(i.href + "/") || !!i.children?.some((c) => pathname === c.href);

  const signOut = async () => {
    await logoutCurrent().catch(() => undefined);
    logout();
    router.push(`/${accent === "admin" ? "admin/login" : accent === "rider" ? "rider/login" : "vendor/login"}`);
  };

  const sidebar = (mini: boolean) => (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-[68px] items-center gap-3 px-5", mini && "justify-center px-0")}>
        <Link href="/" className="shrink-0">
          <Logo mono compact={mini} />
        </Link>
        {!mini && (
          <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[12px] font-semibold capitalize text-[var(--accent-ink)]">{role}</span>
        )}
      </div>
      {switcher && !mini && <div className="px-3 pb-3">{switcher}</div>}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-6 pt-2">
        {nav.map((g, gi) => (
          <div key={gi}>
            {g.label && !mini && <p className="mb-2 px-3 text-[12.5px] font-semibold text-paper/45">{g.label}</p>}
            <ul className="space-y-0.5">
              {g.items.map((i) => {
                const active = isActive(i);
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      title={mini ? i.label : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-[14px] font-medium transition-colors",
                        mini && "justify-center px-0",
                        active ? "bg-paper/[0.09] text-paper" : "text-paper/60 hover:bg-paper/[0.05] hover:text-paper",
                      )}
                    >
                      {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-[var(--accent)]" />}
                      <Icon name={i.icon} size={18} className={active ? "text-[var(--accent)]" : ""} />
                      {!mini && <span className="flex-1 truncate">{i.label}</span>}
                      {i.badge != null && i.badge !== 0 && (
                        <span
                          className={cn(
                            "t-num grid min-w-5 place-items-center rounded-full bg-[var(--accent)] px-1.5 text-[11px] font-bold text-[var(--accent-ink)]",
                            mini && "absolute right-1 top-1 min-w-4 text-[9px]",
                          )}
                        >
                          {i.badge}
                        </span>
                      )}
                    </Link>
                    {!mini && i.children && active && (
                      <ul className="ml-[29px] mt-1 space-y-0.5 border-l border-paper/10 pl-3">
                        {i.children.map((c) => (
                          <li key={c.href}>
                            <Link href={c.href} className={cn("block rounded-[8px] px-2 py-1.5 text-[13px]", pathname === c.href ? "text-paper" : "text-paper/45 hover:text-paper")}>
                              {c.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      {footer && !mini && <div className="px-3 pb-3">{footer}</div>}
      <div className={cn("border-t border-paper/10 p-3", mini && "flex justify-center")}>
        <button
          onClick={() => setCollapsedStore(!collapsed)}
          className="hidden w-full items-center gap-3 rounded-[12px] px-3 py-2 text-[13px] text-paper/45 hover:text-paper lg:flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <Icon name={collapsed ? "chevronRight" : "chevronLeft"} size={16} /> {!mini && "Collapse"}
        </button>
      </div>
    </div>
  );

  return (
    <div data-accent={accent} className="min-h-screen bg-paper">
      {/* desktop sidebar */}
      <aside className={cn("grain fixed inset-y-0 left-0 z-30 hidden bg-ink text-paper transition-[width] duration-300 lg:block", collapsed ? "w-[76px]" : "w-[264px]")}>
        {sidebar(collapsed)}
      </aside>
      {/* mobile drawer */}
      <div className={cn("fixed inset-0 z-50 lg:hidden", mobileOpen ? "pointer-events-auto" : "pointer-events-none")}>
        <div className={cn("absolute inset-0 bg-ink/50 transition-opacity", mobileOpen ? "opacity-100" : "opacity-0")} onClick={() => setMobileOpen(false)} />
        <aside className={cn("grain absolute inset-y-0 left-0 w-[280px] bg-ink text-paper transition-transform duration-300", mobileOpen ? "translate-x-0" : "-translate-x-full")}>
          {sidebar(false)}
        </aside>
      </div>

      <div className={cn("transition-[padding] duration-300", collapsed ? "lg:pl-[76px]" : "lg:pl-[264px]")}>
        <header className="sticky top-0 z-20 flex h-[68px] items-center gap-3 border-b hairline bg-paper/85 px-4 backdrop-blur sm:px-8">
          <button className="btn btn-icon btn-bare lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Icon name="menu" size={20} />
          </button>
          <div className="min-w-0 flex-1 truncate font-display text-[17px] font-bold">{title}</div>
          {actions}
          <div className="relative">
            <button onClick={() => setMenuOpen((o) => !o)} className="flex items-center gap-2 rounded-full p-1 pr-3 hover:bg-paper-2">
              <Avatar name={user?.name} size={34} tone="accent" />
              <span className="hidden max-w-[140px] truncate text-[13.5px] font-semibold sm:block">{user?.name}</span>
              <Icon name="chevronDown" size={14} className="text-mute" />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-[16px] border hairline bg-chalk p-1.5 shadow-xl">
                  <div className="px-3 py-2.5">
                    <p className="truncate font-semibold">{user?.name}</p>
                    <p className="truncate text-[12.5px] text-mute">{user?.email}</p>
                  </div>
                  <div className="my-1 h-px bg-[var(--line)]" />
                  <Link href="/" className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[14px] hover:bg-paper-2">
                    <Icon name="globe" size={16} /> View marketplace
                  </Link>
                  {canUseAllPortals(user?.role) &&
                    PORTALS.filter((p) => p.href !== `/${accent}`).map((p) => (
                      <Link key={p.href} href={p.href} className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[14px] hover:bg-paper-2">
                        <Icon name={p.icon} size={16} /> {p.label}
                      </Link>
                    ))}
                  <button onClick={signOut} className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[14px] text-pepper hover:bg-pepper/10">
                    <Icon name="logout" size={16} /> Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </header>
        <main className="page-enter mx-auto max-w-[1400px] px-4 py-8 sm:px-8 sm:py-10">{children}</main>
      </div>
    </div>
  );
}

/** Shown in place of a portal when the signed-in account has the wrong role. */
export function WrongRole({ accent, title, body, cta }: { accent: "vendor" | "rider" | "admin"; title: string; body: string; cta: { href: string; label: string } }) {
  return (
    <div data-accent={accent} className="grid min-h-screen place-items-center bg-paper px-6">
      <div className="max-w-md text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]">
          <Icon name="lock" size={26} />
        </span>
        <h1 className="t-display mt-6 text-[44px]">{title}</h1>
        <p className="mt-3 text-mute">{body}</p>
        <div className="mt-8 flex justify-center gap-2">
          <Link href={cta.href} className="btn btn-accent">{cta.label}</Link>
          <Link href="/" className="btn btn-ghost">Home</Link>
        </div>
      </div>
    </div>
  );
}

export function PortalLoading() {
  return (
    <div className="grid min-h-screen place-items-center bg-paper">
      <div className="relative size-12">
        <span className="absolute inset-0 rounded-full border-2 border-paper-3" />
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-ink" />
      </div>
    </div>
  );
}
