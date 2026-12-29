"use client";

import dynamic from "next/dynamic";
import type { LatLng } from "@/components/maps/types";

const LocationPickerMap = dynamic(() => import("@/components/maps/LocationPickerMap").then((m) => m.LocationPickerMap), {
  ssr: false,
  loading: () => <div className="skel h-[220px] rounded-[18px]" />,
});

/** Where the map opens for a store that hasn't been placed yet. */
const STATE_CENTERS: Record<string, LatLng> = { Imo: { lat: 5.4836, lng: 7.0333 } };

/** Lets a store put itself on the map. Delivery is priced by the distance from this spot. */
export function StorePin({
  value,
  state,
  onChange,
  onAddressResolved,
}: {
  value: LatLng | null;
  state: string;
  onChange: (pin: LatLng) => void;
  onAddressResolved?: (addr: { line1: string; city: string }) => void;
}) {
  return (
    <div className="field">
      <span className="field-label">Your store on the map</span>
      <LocationPickerMap
        value={value}
        kind="vendor"
        center={STATE_CENTERS[state]}
        hint="Tap the map where riders pick up. Customers pay for delivery by their distance from here."
        onChange={onChange}
        onAddressResolved={onAddressResolved}
      />
    </div>
  );
}
