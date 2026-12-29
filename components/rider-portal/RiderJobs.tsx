"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { useAcceptDeliveryMutation, useGetActiveDeliveriesQuery, useGetAvailableDeliveriesQuery } from "@/features/rider/riderOrdersApi";
import { useListRestaurantsQuery } from "@/features/restaurants/restaurantsApi";
import type { Order } from "@/features/orders/types";
import type { Restaurant } from "@/features/restaurants/types";
import { ORDER_STATUS_META } from "@/features/orders/statusMeta";
import { nairaExact, relativeTime, shortId } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner } from "@/components/ds/Feedback";
import { Notice } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { OnlineToggle } from "./RiderPortalShell";
import { useRiderGuard } from "./useRiderGuard";
import { useRouter } from "next/navigation";

export function km(a?: { lat?: number | null; lng?: number | null } | null, b?: { lat?: number | null; lng?: number | null } | null) {
  if (a?.lat == null || a?.lng == null || b?.lat == null || b?.lng == null) return null;
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Where an accepted job has got to. The one being delivered now comes first. */
const STAGE: Partial<Record<Order["status"], { rank: number; label: string; action: string }>> = {
  out_for_delivery: { rank: 0, label: "Delivering now", action: "Continue delivery" },
  picked_up: { rank: 0, label: "Delivering now", action: "Continue delivery" },
  rider_arrived: { rank: 1, label: "At the kitchen", action: "Collect order" },
  ready_for_pickup: { rank: 2, label: "Not started", action: "Start delivery" },
};
const rank = (o: Order) => STAGE[o.status]?.rank ?? 3;

/** With `onAccept`, a job still on offer. Without it, one this rider has accepted. */
function JobCard({ o, r, onAccept, busy }: { o: Order; r?: Restaurant; onAccept?: () => void; busy?: boolean }) {
  const stage = STAGE[o.status];
  const dist = km(r ? { lat: r.lat, lng: r.lng } : null, { lat: o.deliveryLat, lng: o.deliveryLng });
  const items = o.items.reduce((s, i) => s + i.quantity, 0);
  return (
    <article className={cn("ticket reveal flex flex-col p-5", !onAccept && rank(o) === 0 && "ring-2 ring-[var(--accent)]")} data-shown>
      {!onAccept && <p className="mb-3 text-[13px] font-semibold text-[var(--accent-deep)]">{stage?.label}</p>}
      <div className="flex items-start justify-between">
        <span className="t-num text-[13px] text-mute">{shortId(o.id)}, {o.createdAt ? relativeTime(o.createdAt) : ""}</span>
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
        <span className="text-mute">{items} item{items === 1 ? "" : "s"}, prepaid</span>
        {o.riderPay != null && <span>You earn <strong className="t-num text-[17px]">{nairaExact(o.riderPay)}</strong></span>}
      </div>
      {onAccept ? (
        <button className="btn btn-accent btn-block mt-4" disabled={busy} onClick={onAccept}>{busy ? <Spinner size={16} /> : <>Accept job <Icon name="arrowRight" size={16} /></>}</button>
      ) : (
        <Link href={`/rider/deliveries/${o.id}`} className="btn btn-primary btn-block mt-4">{stage?.action ?? "Open"} <Icon name="arrowRight" size={16} /></Link>
      )}
    </article>
  );
}

export function RiderDeliveriesList() {
  const router = useRouter();
  const toast = useToast();
  const { user, isAdmin, canSeeJobs: online, riderProfile: profile } = useRiderGuard();
  const { data: open, isLoading, isFetching, isError, error, refetch } = useGetAvailableDeliveriesQuery(undefined, { skip: !online, pollingInterval: 15000, refetchOnMountOrArgChange: true });
  const active = useGetActiveDeliveriesQuery(undefined, { skip: !user, pollingInterval: 15000, refetchOnMountOrArgChange: true });
  const mine = useMemo(() => [...(active.data ?? [])].sort((a, b) => rank(a) - rank(b)), [active.data]);
  // Just accepted: it can be in both lists until the next refresh.
  const available = useMemo(() => (open ?? []).filter((o) => !mine.some((m) => m.id === o.id)), [open, mine]);
  const { data: restaurants = [] } = useListRestaurantsQuery(undefined);
  const byId = useMemo(() => new Map(restaurants.map((r) => [r.id, r])), [restaurants]);
  const [accept, { isLoading: accepting, originalArgs }] = useAcceptDeliveryMutation();

  const loading = <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-72 rounded-[20px]" />)}</div>;
  const failed = (e: unknown, retry: () => void) => <ErrorState message={normalizeApiError(e as never).message} onRetry={retry} />;
  const offline = (
    <div className="grid min-h-[50vh] place-items-center text-center">
      <div>
        <span className="mx-auto grid size-20 place-items-center rounded-full bg-paper-2"><Icon name="power" size={32} className="text-mute" /></span>
        <h2 className="t-display mt-6 text-[44px]">You’re offline.</h2>
        <p className="mt-2 text-mute">{mine.length ? "You can finish the deliveries above. Go online to see new jobs." : "Go online to see delivery jobs near you."}</p>
        <div className="mt-8">{user && <OnlineToggle userId={user.id} online={false} big />}</div>
      </div>
    </div>
  );

  const acceptJob = async (o: Order) => {
    if (!user || (!profile && !isAdmin)) return;
    try {
      await accept({ id: o.id, riderId: user.id, name: user.name, phone: user.phone, vehicle: profile?.vehicleType, plateNumber: profile?.plateNumber ?? undefined }).unwrap();
      toast.success("Job accepted", "Head to the kitchen.");
      router.push(`/rider/deliveries/${o.id}`);
    } catch (e) {
      toast.error("Couldn’t accept", normalizeApiError(e as never).message);
    }
  };

  return (
    <div className="space-y-12">
      {(mine.length > 0 || (active.isError && !active.data)) && (
        <section>
          <SectionHead title="Your deliveries" count={mine.length} sub="Jobs you’ve accepted and not finished." />
          {active.isError && !active.data ? (
            failed(active.error, active.refetch)
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{mine.map((o) => <JobCard key={o.id} o={o} r={byId.get(o.restaurantId)} />)}</div>
          )}
        </section>
      )}
      {!online ? (
        offline
      ) : (
        <section>
          <SectionHead title="Available jobs" count={available.length} sub={<>{isFetching && <Spinner size={12} />} {profile?.state ? `In ${profile.state}. ` : ""}Refreshes every 15 seconds. Jobs taken by another rider are removed.</>} />
          {profile && !profile.state && (
            <Notice tone="warn" title="Choose the state you ride in" className="mb-6">
              We only offer you deliveries in your state. <Link href="/rider/profile" className="font-semibold underline">Set it on your profile</Link>.
            </Notice>
          )}
          {isLoading ? (
            loading
          ) : isError && !open ? (
            failed(error, refetch)
          ) : available.length === 0 ? (
            <Empty icon="bike" title={mine.length ? "No new jobs right now" : "No jobs right now"} body="Stay online. Orders appear here the moment a kitchen marks them ready." />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {available.map((o) => <JobCard key={o.id} o={o} r={byId.get(o.restaurantId)} busy={accepting && originalArgs?.id === o.id} onAccept={() => void acceptJob(o)} />)}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function SectionHead({ title, count, sub }: { title: string; count: number; sub: ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h2 className="t-display text-[clamp(32px,4vw,48px)]">{title}</h2>
        <p className="flex items-center gap-2 text-mute">{sub}</p>
      </div>
      <span className="t-num text-[40px] font-semibold">{count}</span>
    </div>
  );
}

export function ActiveJobLink({ job }: { job: Order }) {
  return (
    <Link href={`/rider/deliveries/${job.id}`} className="panel lift flex items-center gap-4 p-4">
      <span className="grid size-11 place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]"><Icon name="navigation" size={18} /></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold">Job {shortId(job.id)}</span><span className="block truncate text-[13px] text-mute">{ORDER_STATUS_META[job.status]?.label}{job.deliveryAddress ? `, ${job.deliveryAddress}` : ""}</span></span>
      <Icon name="chevronRight" size={16} className="text-mute-2" />
    </Link>
  );
}
