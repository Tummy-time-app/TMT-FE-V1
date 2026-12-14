"use client";

import Link from "next/link";
import { useCart } from "@/lib/CartContext";
import { naira } from "@/lib/format";
import { Modal } from "@/components/ds/Modal";
import { Icon } from "@/components/ds/Icon";
import { Stepper } from "@/components/ds/Stepper";
import { Empty } from "@/components/ds/Feedback";
import { Cover } from "@/components/discovery/Cover";

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { cart, changeQty, cartTotal, cartCount } = useCart();

  return (
    <Modal
      open={open}
      onClose={onClose}
      side
      eyebrow={cart.restaurantName ? `From ${cart.restaurantName}` : "Your bag"}
      title={`${cartCount} item${cartCount === 1 ? "" : "s"}`}
      footer={
        cartCount > 0 ? (
          <div className="w-full">
            <div className="mb-3 flex items-baseline justify-between">
              <span className="text-mute">Subtotal</span>
              <span className="t-num text-[22px] font-semibold">{naira(cartTotal)}</span>
            </div>
            <Link href="/cart" onClick={onClose} className="btn btn-accent btn-lg btn-block">
              Review & checkout <Icon name="arrowRight" size={18} />
            </Link>
          </div>
        ) : undefined
      }
    >
      {cartCount === 0 ? (
        <Empty icon="bag" title="Your bag is empty" body="Good food is one search away." compact />
      ) : (
        <ul className="divide-y divide-[var(--hair)]">
          {cart.entries.map((entry) => (
            <li key={entry.item.id} className="flex items-center gap-4 py-4">
              <Cover src={entry.item.imageUrl} name={entry.item.name} className="size-16 shrink-0" rounded="rounded-[14px]" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{entry.item.name}</p>
                <p className="t-num text-[13.5px] text-mute">{naira(Number(entry.item.price) * entry.qty)}</p>
              </div>
              <Stepper size="sm" value={entry.qty} onChange={(n) => changeQty(entry.item.id, n - entry.qty)} />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
