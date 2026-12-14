"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useGetRiderProfileQuery } from "@/features/rider/riderProfileApi";
import { useAcceptDeliveryMutation, useGetAvailableDeliveriesQuery } from "@/features/rider/riderOrdersApi";
import { useListRestaurantsQuery } from "@/features/restaurants/restaurantsApi";
import type { Order } from "@/features/orders/types";
import type { Restaurant } from "@/features/restaurants/types";
import { naira, relativeTime, shortId } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Empty, Spinner } from "@/components/ds/Feedback";
import { useToast } from "@/components/ds/Toast";
import { useActiveJobs } from "./activeJobs";
import { OnlineToggle } from "./RiderPortalShell";
import { useRouter } from "next/navigation";

export function km(a?: { lat?: number | null; lng?: number | null } | null, b?: { lat?: number | null; lng?: number | null } | null) {
  if (a?.lat == null || a?.lng == null || b?.lat == null || b?.lng == null) return null;
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

function JobCard({ o, r, onAccept, busy }: { o: Order; r?: Restaurant; onAccept: () => void; busy: boolean }) {
  const dist = km(r ? { lat: r.lat, lng: r.lng } : null, { lat: o.deliveryLat, lng: o.deliveryLng });
  const items = o.items.reduce((s, i) => s + i.quantity, 0);
  return (
    <article className="ticket reveal flex flex-col p-5" data-shown>
      <div className="flex items-start justify-between">
        <span className="t-num text-[13px] text-mute">#{shortId(o.id)} · {o.createdAt ? relativeTime(o.createdAt) : ""}</span>
        {dist != null && <span className="t-num rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[12.5px] font-bold">{dist.toFixed(1)} km</span>}
      </div>
      <ol className="relative mt-4 space-y-4 border-l-2 border-dashed border-paper-3 pl-5">
        <li className="relative">
          <span className="absolute -left-[27px] top-1 size-3 rounded-full bg-ink ring-4 ring-chalk" />
          <p className="text-[12px] text-mute">Pick up</p>
          <p className="font-semibold">{r?.name ?? "Kitchen"}</p>
          <p className="truncate text-[13px] text-mute">{r?.address}</p>
        </li>
        <li className="relative">
          <span className="absolute -left-[27px] top-1 size-3 rounded-full bg-[var(--accent)] ring-4 ring-chalk" />
          <p className="text-[12px] text-mute">Drop off</p>
          <p className="truncate font-semibold">{o.deliveryAddress ?? "Customer address"}</p>
        </li>
      </ol>
      <div className="ticket-tear" />
      <div className="flex items-center justify-between text-[13px]">
        <span className="text-mute">{items} item{items === 1 ? "" : "s"} · {o.paymentMethod === "wallet" ? "prepaid" : <b className="text-ink">collect {naira(Number(o.totalAmount))}</b>}</span>
      </div>
      <button className="btn btn-accent btn-block mt-4" disabled={busy} onClick={onAccept}>{busy ? <Spinner size={16} /> : <>Accept job <Icon name="arrowRight" size={16} /></>}</button>
    </article>
  );
}

export function RiderDeliveriesList() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const { data: profile } = useGetRiderProfileQuery(user?.id ?? "", { skip: !user });
  const online = !!profile?.isOnline;
  const { data = [], isLoading, isFetching } = useGetAvailableDeliveriesQuery(undefined, { skip: !online, pollingInterval: 15000 });
  const { data: restaurants = [] } = useListRestaurantsQuery(undefined);
  const byId = useMemo(() => new Map(restaurants.map((r) => [r.id, r])), [restaurants]);
  const [accept, { isLoading: accepting, originalArgs }] = useAcceptDeliveryMutation();
  const { add } = useActiveJobs();

  if (!online)
    return (
      <div className="grid min-h-[60vh] place-items-center text-center">
        <div>
          <span className="mx-auto grid size-20 place-items-center rounded-full bg-paper-2"><Icon name="power" size={32} className="text-mute" /></span>
          <h1 className="t-display mt-6 text-[44px]">You’re offline.</h1>
          <p className="mt-2 text-mute">Go online to see delivery jobs near you.</p>
          <div className="mt-8">{user && <OnlineToggle userId={user.id} online={false} big />}</div>
        </div>
      </div>
    );

  return (
    <div>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="t-display text-[clamp(32px,4vw,48px)]">Jobs near you</h1>
          <p className="flex items-center gap-2 text-mute">{isFetching && <Spinner size={12} />} Refreshes every 15 seconds</p>
        </div>
        <span className="t-num text-[40px] font-semibold">{data.length}</span>
      </div>
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-72 rounded-[20px]" />)}</div>
      ) : data.length === 0 ? (
        <Empty icon="bike" title="No jobs right now" body="Stay online. Orders appear here the moment a kitchen marks them ready." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((o) => (
            <JobCard
              key={o.id}
              o={o}
              r={byId.get(o.restaurantId)}
              busy={accepting && originalArgs?.id === o.id}
              onAccept={async () => {
                if (!user || !profile) return;
                try {
                  await accept({ id: o.id, riderId: user.id, name: user.name, phone: user.phone, vehicle: profile.vehicleType, plateNumber: profile.plateNumber ?? undefined }).unwrap();
                  add(o.id);
                  toast.success("Job accepted", "Head to the kitchen.");
                  router.push(`/rider/deliveries/${o.id}`);
                } catch (e) {
                  toast.error("Couldn’t accept", normalizeApiError(e as never).message);
                }
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ActiveJobLink({ id }: { id: string }) {
  return (
    <Link href={`/rider/deliveries/${id}`} className="panel lift flex items-center gap-4 p-4">
      <span className="grid size-11 place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]"><Icon name="navigation" size={18} /></span>
      <span className="flex-1"><span className="block font-semibold">Job #{shortId(id)}</span><span className="text-[13px] text-mute">Tap to continue</span></span>
      <Icon name="chevronRight" size={16} className="text-mute-2" />
    </Link>
  );
}
