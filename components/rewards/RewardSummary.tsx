"use client";

import Link from "next/link";
import { useGetOrderRewardSummaryQuery } from "@/features/rewards/rewardsApi";
import { FREE_DELIVERY_MILESTONE } from "@/features/rewards/constants";
import { naira } from "@/lib/format";
import { Icon } from "@/components/ds/Icon";

/** What a delivered order earned: cashback, points, free-delivery progress. */
export function RewardSummary({ userId, orderId }: { userId: string; orderId: string; restaurantId?: string }) {
  const { data: s, isLoading } = useGetOrderRewardSummaryQuery({ userId, orderId });
  if (isLoading) return <div className="skel h-40 rounded-[20px]" />;
  if (!s) return null;
  const done = s.freeDeliveryProgress.ordersTowardReward;
  const left = Math.max(0, FREE_DELIVERY_MILESTONE - done);

  return (
    <div className="grain relative overflow-hidden rounded-[22px] bg-leaf p-6 text-paper">
      <p className="t-eyebrow !text-paper/60">This order earned</p>
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <p className="t-num text-[34px] font-semibold leading-none">+{naira(s.cashbackEarned)}</p>
          <p className="mt-1 text-[13px] text-paper/70">Cashback to wallet</p>
        </div>
        <div>
          <p className="t-num text-[34px] font-semibold leading-none">+{s.loyaltyPointsEarned}</p>
          <p className="mt-1 text-[13px] text-paper/70">Loyalty points</p>
        </div>
      </div>
      <div className="mt-6">
        <div className="flex gap-1.5">
          {Array.from({ length: FREE_DELIVERY_MILESTONE }).map((_, i) => (
            <span key={i} className={`h-2 flex-1 rounded-full ${i < done ? "bg-palm" : "bg-paper/20"}`} />
          ))}
        </div>
        <p className="mt-2 text-[13px] text-paper/80">
          {s.freeDeliveryEarned ? "You unlocked a free delivery!" : `${left} more order${left === 1 ? "" : "s"} to a free delivery.`}
        </p>
      </div>
      <Link href="/wallet" className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold">
        Open wallet <Icon name="arrowRight" size={15} />
      </Link>
    </div>
  );
}
