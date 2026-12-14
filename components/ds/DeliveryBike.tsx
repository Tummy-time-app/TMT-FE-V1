"use client";

import dynamic from "next/dynamic";
import { cn } from "@/lib/utils/cn";
import bike from "@/app/assets/lottie/bicicleta delivery.json";

// lottie-web touches `document` on import, so it only ever loads in the browser.
const Lottie = dynamic(() => import("lottie-react"), { ssr: false });

/**
 * The TummyTime delivery rider: a looping Lottie of a courier on a bike.
 * The rider faces right. `streaks` adds motion lines behind (to the left of) the rider so it reads as moving even
 * when placed statically.
 */
export function DeliveryBike({ className, streaks = false }: { className?: string; streaks?: boolean }) {
  return (
    <div className={cn("relative", className)} aria-hidden>
      {streaks && (
        <div className="pointer-events-none absolute inset-y-[28%] -left-[12%] w-[40%] motion-reduce:hidden">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="absolute left-0 h-[3px] rounded-full bg-ink/25"
              style={{ top: `${i * 32}%`, width: `${70 - i * 18}%`, animation: `streak 1.1s linear ${i * 0.28}s infinite` }}
            />
          ))}
        </div>
      )}
      <Lottie animationData={bike} loop autoplay className="relative" />
    </div>
  );
}
