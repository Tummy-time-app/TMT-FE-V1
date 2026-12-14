"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useLogoutCurrentMutation } from "@/features/account/accountApi";
import type { User } from "@/features/auth/types";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Avatar } from "@/components/ds/Layout";
import { AuthGate } from "@/components/shell/AuthGate";

const NAV: { group: string; items: { href: string; label: string; icon: IconName }[] }[] = [
  {
    group: "You",
    items: [
      { href: "/profile", label: "Profile", icon: "user" },
      { href: "/addresses", label: "Addresses", icon: "pin" },
      { href: "/favorites", label: "Saved", icon: "heart" },
      { href: "/orders", label: "Orders", icon: "receipt" },
    ],
  },
  {
    group: "Money",
    items: [
      { href: "/wallet", label: "Wallet", icon: "wallet" },
      { href: "/loyalty-points", label: "Points", icon: "sparkle" },
    ],
  },
  {
    group: "Account",
    items: [
      { href: "/profile/security", label: "Sign-in & security", icon: "shield" },
      { href: "/profile/privacy", label: "Privacy & data", icon: "lock" },
    ],
  },
];

/** Two-column account area: identity + nav rail on the left, page on the right. */
export function AccountFrame({ title, eyebrow, actions, children }: { title: ReactNode; eyebrow?: string; actions?: ReactNode; children: (user: User) => ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [logoutCurrent] = useLogoutCurrentMutation();

  return (
    <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
      <aside className="hidden lg:block">
        <div className="sticky top-[92px]">
          {user && (
            <div className="mb-6 flex items-center gap-3">
              <Avatar name={user.name} size={48} />
              <div className="min-w-0">
                <p className="truncate font-display text-[18px] font-bold">{user.name}</p>
                <p className="truncate text-[12.5px] text-mute">{user.email || user.phone}</p>
              </div>
            </div>
          )}
          <nav className="space-y-6">
            {NAV.map((g) => (
              <div key={g.group}>
                <p className="t-eyebrow mb-2 px-3">{g.group}</p>
                {g.items.map((i) => {
                  const active = pathname === i.href;
                  return (
                    <Link
                      key={i.href}
                      href={i.href}
                      className={cn(
                        "flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-[14.5px] font-medium transition-colors",
                        active ? "bg-ink text-paper" : "text-ink/80 hover:bg-paper-2",
                      )}
                    >
                      <Icon name={i.icon} size={17} /> {i.label}
                    </Link>
                  );
                })}
              </div>
            ))}
            <button
              onClick={async () => {
                await logoutCurrent().catch(() => undefined);
                logout();
                router.push("/");
              }}
              className="flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-[14.5px] font-medium text-pepper hover:bg-pepper/10"
            >
              <Icon name="logout" size={17} /> Sign out
            </button>
          </nav>
        </div>
      </aside>

      <div className="min-w-0">
        <nav className="scroll-x -mx-4 mb-6 flex gap-2 px-4 lg:hidden">
          {NAV.flatMap((g) => g.items).map((i) => (
            <Link key={i.href} href={i.href} className="chip" data-active={pathname === i.href || undefined}>
              <Icon name={i.icon} size={14} /> {i.label}
            </Link>
          ))}
        </nav>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            {eyebrow && <p className="t-eyebrow">{eyebrow}</p>}
            <h1 className="t-display mt-1 text-[clamp(40px,5.5vw,68px)]">{title}</h1>
          </div>
          {actions}
        </div>
        <AuthGate>{children}</AuthGate>
      </div>
    </div>
  );
}

export function Section({ title, description, children, aside }: { title: string; description?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="panel p-6 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[22px]">{title}</h2>
          {description && <p className="mt-1 text-[14px] text-mute">{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}
