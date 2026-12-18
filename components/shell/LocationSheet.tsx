"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useProfile } from "@/lib/ProfileContext";
import {
  useCheckCoverageMutation,
  useListAddressesQuery,
  type CoverageResult,
} from "@/features/discovery/discoveryApi";
import { Modal } from "@/components/ds/Modal";
import { Icon } from "@/components/ds/Icon";
import { Stamp, Spinner } from "@/components/ds/Feedback";
import { cn } from "@/lib/utils/cn";
import type { LatLng } from "@/components/maps/types";
import { CoverageVerdict } from "@/components/discovery/CoverageVerdict";

const LocationPickerMap = dynamic(() => import("@/components/maps/LocationPickerMap").then((m) => m.LocationPickerMap), {
  ssr: false,
  loading: () => <div className="skel h-[260px] w-full rounded-[18px]" />,
});

/**
 * "Deliver to" — pick a saved address (signed-in) or drop a pin, and get
 * an instant coverage verdict from the delivery-zone service (LOC-008..011).
 */
export function LocationSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { isAuthenticated } = useAuth();
  const { profile, updateProfile } = useProfile();
  const { data: addresses = [], isLoading } = useListAddressesQuery(undefined, { skip: !open || !isAuthenticated });
  const [checkCoverage, { isLoading: checking }] = useCheckCoverageMutation();
  const [pin, setPin] = useState<LatLng | null>(
    profile.address.lat && profile.address.lng ? { lat: profile.address.lat, lng: profile.address.lng } : null,
  );
  const [resolved, setResolved] = useState<{ line1: string; city: string } | null>(null);
  const [verdict, setVerdict] = useState<CoverageResult | null>(null);

  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) setVerdict(null);
  }

  const run = async (lat: number | null, lng: number | null, city?: string) => {
    try {
      setVerdict(await checkCoverage({ latitude: lat, longitude: lng, city: city ?? null }).unwrap());
    } catch {
      setVerdict(null);
    }
  };

  const choose = (line1: string, city: string, lat?: number, lng?: number, label: "Home" | "Work" | "Other" = "Other") => {
    updateProfile({ address: { label, line1, city, lat, lng } });
    void run(lat ?? null, lng ?? null, city);
  };

  return (
    <Modal open={open} onClose={onClose} eyebrow="Delivery location" title="Where should we bring it?" size="lg">
      <div className="grid gap-6 md:grid-cols-[1fr_1.1fr]">
        <div className="space-y-3">
          {isAuthenticated ? (
            <>
              <p className="t-eyebrow">Saved places</p>
              {isLoading && <div className="skel h-16" />}
              {!isLoading && addresses.length === 0 && (
                <div className="rounded-[16px] border border-dashed border-[var(--hair-strong)] p-4 text-[14px] text-mute">
                  No saved places yet.{" "}
                  <Link href="/addresses" onClick={onClose} className="t-link font-semibold text-ink">
                    Add one
                  </Link>{" "}
                  for one-tap checkout.
                </div>
              )}
              {addresses.map((a) => {
                const selected = profile.address.line1 === a.address;
                return (
                  <button
                    key={a.id}
                    onClick={() =>
                      choose(a.address, a.landmark ?? "", a.latitude ? Number(a.latitude) : undefined, a.longitude ? Number(a.longitude) : undefined, (["Home", "Work"].includes(a.label) ? a.label : "Other") as "Home" | "Work" | "Other")
                    }
                    className={cn(
                      "flex w-full items-start gap-3 rounded-[16px] border p-3.5 text-left transition-all",
                      selected ? "border-ink bg-ink text-paper" : "hairline bg-chalk hover:border-ink",
                    )}
                  >
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", selected ? "bg-paper/10" : "bg-paper-2")}>
                      <Icon name={a.label === "Home" ? "home" : a.label === "Work" ? "store" : "pin"} size={17} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[14px] font-semibold">
                        {a.label}
                        {a.isDefault && <span className={cn("t-eyebrow !text-[9.5px]", selected && "!text-paper/60")}>Default</span>}
                      </span>
                      <span className={cn("line-clamp-2 text-[13px]", selected ? "text-paper/70" : "text-mute")}>{a.address}</span>
                    </span>
                  </button>
                );
              })}
              <Link href="/addresses" onClick={onClose} className="btn btn-ghost btn-sm mt-1">
                <Icon name="settings" size={15} /> Manage addresses
              </Link>
            </>
          ) : (
            <div className="panel-ink grain p-5">
              <p className="t-serif text-[26px] leading-tight">Save home, work, mum’s place.</p>
              <p className="mt-2 text-[14px] text-paper/70">Sign in to keep addresses with landmarks so riders never get lost.</p>
              <Link href="/login?redirect=/addresses" onClick={onClose} className="btn btn-accent btn-sm mt-4">
                Sign in
              </Link>
            </div>
          )}
          {verdict && <CoverageVerdict result={verdict} address={resolved?.line1 ?? profile.address.line1} lat={pin?.lat} lng={pin?.lng} />}
        </div>

        <div>
          <p className="t-eyebrow mb-3">Or drop a pin</p>
          <div className="overflow-hidden rounded-[18px] border hairline">
            <LocationPickerMap
              value={pin}
              onChange={(p) => {
                setPin(p);
                void run(p.lat, p.lng);
              }}
              onAddressResolved={(addr) => setResolved(addr)}
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-[13.5px] text-mute">
              {checking ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner size={14} /> Checking coverage…
                </span>
              ) : resolved ? (
                resolved.line1
              ) : pin ? (
                `${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)}`
              ) : (
                "Tap the map or use your location"
              )}
            </p>
            <button
              className="btn btn-primary btn-sm"
              disabled={!pin}
              onClick={() => {
                if (!pin) return;
                choose(resolved?.line1 ?? `${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)}`, resolved?.city ?? "", pin.lat, pin.lng);
                onClose();
              }}
            >
              Use this spot
            </button>
          </div>
          {verdict && verdict.status === "inside" && <Stamp status="inside" className="mt-3">Deliverable{verdict.zone ? ` in ${verdict.zone.name}` : ""}</Stamp>}
        </div>
      </div>
    </Modal>
  );
}
