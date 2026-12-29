"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks";
import { defaultRouteForRole } from "@/features/auth/roleHome";
import { useClearSavedCartMutation, useLazyGetSavedCartQuery, useSaveCartMutation } from "@/features/checkout/checkoutApi";
import { useLazyGetMenuDetailsQuery } from "@/features/discovery/discoveryApi";
import { fromCartLines, toCartLines } from "@/lib/bagLine";
import { useCart } from "@/lib/CartContext";
import { useToast } from "@/components/ds/Toast";

const SAVE_DELAY_MS = 800;
const EMPTY = "";

/**
 * Keeps a signed-in customer's bag the same on every device: brings the saved
 * bag back when this device has none, and saves later changes. A bag already
 * on this device always wins. The bag page does its own saving, because it
 * also sends the promo code and delivery zone.
 */
export function BagSync() {
  const { user, isAuthenticated } = useAuth();
  const { cart, isHydrated, restoreCart } = useCart();
  const onBagPage = usePathname() === "/cart";
  const toast = useToast();
  const [getSaved] = useLazyGetSavedCartQuery();
  const [getMenu] = useLazyGetMenuDetailsQuery();
  const [saveCart] = useSaveCartMutation();
  const [clearSaved] = useClearSavedCartMutation();

  const userId = isAuthenticated && user && defaultRouteForRole(user.role) === "/" ? user.id : null;
  const bagKey = useMemo(() => (cart.entries.length ? JSON.stringify([cart.restaurantId, toCartLines(cart.entries)]) : EMPTY), [cart]);

  /** The bag as the server last had it, or null when that isn't known. */
  const savedKey = useRef<string | null>(null);
  const loadedFor = useRef<string | null>(null);
  const [readyFor, setReadyFor] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      loadedFor.current = null;
      return;
    }
    if (!isHydrated || loadedFor.current === userId) return;
    loadedFor.current = userId;

    const load = async () => {
      savedKey.current = bagKey;
      if (bagKey === EMPTY) {
        try {
          const saved = await getSaved(userId).unwrap();
          if (saved) {
            const { menu } = await getMenu(saved.restaurantId).unwrap();
            const entries = fromCartLines(saved.items, menu);
            if (loadedFor.current !== userId) return;
            if (entries.length && restoreCart({ restaurantId: saved.restaurantId, restaurantName: saved.restaurantName, entries })) {
              savedKey.current = JSON.stringify([saved.restaurantId, toCartLines(entries)]);
              toast.success(
                "Your bag is back",
                entries.length < saved.items.length ? `From ${saved.restaurantName}. Some items are no longer available.` : `From ${saved.restaurantName}.`,
              );
            }
          }
        } catch {
          // Offline or the kitchen is gone: carry on with an empty bag.
        }
      }
      if (loadedFor.current === userId) setReadyFor(userId);
    };
    void load();
  }, [userId, isHydrated, bagKey, getSaved, getMenu, restoreCart, toast]);

  useEffect(() => {
    if (!userId || readyFor !== userId) return;
    if (bagKey === EMPTY) {
      if (savedKey.current === EMPTY) return;
      savedKey.current = EMPTY;
      void clearSaved();
      return;
    }
    if (onBagPage) {
      savedKey.current = null;
      return;
    }
    if (savedKey.current === bagKey || !cart.restaurantId) return;
    const input = { restaurantId: cart.restaurantId, items: toCartLines(cart.entries), replaceCart: true };
    const preview = cart.entries.map((e) => ({ name: e.item.name, unitPrice: Number(e.item.price) }));
    const t = setTimeout(() => {
      savedKey.current = bagKey;
      void saveCart({ cart: input, preview });
    }, SAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [userId, readyFor, bagKey, cart, onBagPage, saveCart, clearSaved]);

  return null;
}
