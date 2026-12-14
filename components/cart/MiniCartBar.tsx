"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useCart } from "@/lib/CartContext";
import { naira } from "@/lib/format";
import { Icon } from "@/components/ds/Icon";
import { CartDrawer } from "./CartDrawer";

const HIDDEN = [/^\/cart/, /^\/vendor(\/|$)/, /^\/rider(\/|$)/, /^\/admin(\/|$)/, /^\/login/, /^\/signup/, /^\/onboarding/];

/** Floating bag pill on browsing pages; opens the cart drawer. */
export function MiniCartBar() {
  const pathname = usePathname() ?? "/";
  const { cart, cartCount, cartTotal } = useCart();
  const [open, setOpen] = useState(false);

  if (cartCount === 0 || HIDDEN.some((r) => r.test(pathname))) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 left-1/2 z-40 flex w-[min(440px,calc(100%-32px))] -translate-x-1/2 items-center gap-3 rounded-full bg-ink p-2 pr-5 text-paper shadow-[var(--shadow-3)] transition-transform hover:scale-[1.015] active:scale-[0.98]"
        style={{ animation: "rise .6s var(--ease-spring) both" }}
      >
        <span key={cartCount} className="t-num grid size-10 place-items-center rounded-full bg-pepper text-[15px] font-bold" style={{ animation: "rise .35s var(--ease-spring) both" }}>
          {cartCount}
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="block text-[14px] font-semibold leading-tight">View bag</span>
          <span className="block truncate text-[12px] text-paper/60">{cart.restaurantName}</span>
        </span>
        <span className="t-num text-[15px] font-semibold">{naira(cartTotal)}</span>
        <Icon name="arrowRight" size={17} />
      </button>
      <CartDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}
