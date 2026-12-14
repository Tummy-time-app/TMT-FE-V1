import { Logo } from "@/components/ds/Layout";
import { DeliveryBike } from "@/components/ds/DeliveryBike";

export default function Loading() {
  return (
    <div className="grid min-h-[80vh] place-items-center" role="status" aria-label="Loading">
      <div className="flex flex-col items-center gap-3">
        <div className="relative w-[180px]">
          <DeliveryBike streaks />
          <span className="absolute inset-x-2 bottom-[9%] h-px bg-[var(--hair-strong)]" />
        </div>
        <Logo compact />
      </div>
    </div>
  );
}
