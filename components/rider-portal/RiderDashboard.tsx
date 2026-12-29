"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useGetRiderEarningsQuery } from "@/features/rider/riderEarningsApi";
import { useGetActiveDeliveriesQuery, useGetAvailableDeliveriesQuery } from "@/features/rider/riderOrdersApi";
import { naira } from "@/lib/format";
import { Icon } from "@/components/ds/Icon";
import { Stat } from "@/components/ds/Layout";
import { ActiveJobLink } from "./RiderJobs";
import { OnlineToggle } from "./RiderPortalShell";
import { useRiderGuard } from "./useRiderGuard";

export function RiderDashboard() {
  const { user, isAdmin, canSeeJobs: online, riderProfile: profile } = useRiderGuard();
  const { data: earnings } = useGetRiderEarningsQuery(user?.id ?? "", { skip: !user });
  const history = useMemo(() => earnings?.deliveries ?? [], [earnings]);
  const { data: jobs = [] } = useGetAvailableDeliveriesQuery(undefined, { skip: !online, pollingInterval: 20000 });
  const { data: active = [] } = useGetActiveDeliveriesQuery(undefined, { skip: !user, pollingInterval: 20000 });

  const today = useMemo(() => {
    const d = new Date().toDateString();
    const list = history.filter((h) => new Date(h.deliveredAt).toDateString() === d);
    return { count: list.length, amount: list.reduce((s, h) => s + (h.amount ?? 0), 0) };
  }, [history]);
  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d.toDateString();
    });
    return days.map((d) => history.filter((h) => new Date(h.deliveredAt).toDateString() === d).reduce((s, h) => s + (h.amount ?? 0), 0));
  }, [history]);

  return (
    <div className="space-y-8">
      <div className={`grain relative overflow-hidden rounded-[32px] p-8 sm:p-10 ${online ? "bg-leaf text-paper" : "bg-ink text-paper"}`}>
        <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-[var(--accent)]/30 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="t-display text-[clamp(40px,6vw,72px)]">{online ? (jobs.length ? `${jobs.length} job${jobs.length === 1 ? "" : "s"} waiting.` : "Waiting for jobs…") : "Ready to ride?"}</h1>
            <p className="mt-2 text-paper/70">{isAdmin ? "You’re viewing the rider portal as an admin." : online ? "Your location is shared with dispatch while you’re online." : "Go online to start receiving delivery jobs."}</p>
          </div>
          {user && !isAdmin && <OnlineToggle userId={user.id} online={online} big />}
        </div>
        {online && jobs.length > 0 && (
          <Link href="/rider/deliveries" className="relative mt-8 inline-flex items-center gap-2 rounded-full bg-paper px-5 py-3 font-semibold text-ink">See jobs <Icon name="arrowRight" size={16} /></Link>
        )}
      </div>

      {active.length > 0 && (
        <section>
          <h2 className="mb-3 text-[22px]">In progress</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{active.map((job) => <ActiveJobLink key={job.id} job={job} />)}</div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat tone="accent" label="Today" value={earnings ? naira(today.amount) : "-"} sub={`${today.count} ${today.count === 1 ? "delivery" : "deliveries"}`} icon="wallet" />
        <Stat label="All-time earnings" value={earnings ? naira(earnings.total) : "-"} icon="trend" spark={week.some(Boolean) ? week : undefined} />
        <Stat label="Deliveries" value={earnings?.deliveries.length ?? "-"} icon="bike" />
        <Stat label="Rating" value={profile ? Number(profile.rating).toFixed(1) : "-"} icon="star" sub={profile ? `${profile.vehicleType}${profile.plateNumber ? `, ${profile.plateNumber}` : ""}` : undefined} />
      </div>
    </div>
  );
}
