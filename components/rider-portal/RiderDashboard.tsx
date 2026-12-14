"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useGetRiderProfileQuery } from "@/features/rider/riderProfileApi";
import { useGetRiderEarningsHistoryQuery, useGetRiderEarningsSummaryQuery } from "@/features/rider/riderEarningsApi";
import { useGetAvailableDeliveriesQuery } from "@/features/rider/riderOrdersApi";
import { greeting, naira } from "@/lib/format";
import { Icon } from "@/components/ds/Icon";
import { Stat } from "@/components/ds/Layout";
import { useActiveJobs } from "./activeJobs";
import { ActiveJobLink } from "./RiderJobs";
import { OnlineToggle } from "./RiderPortalShell";

export function RiderDashboard() {
  const { user } = useAuth();
  const { data: profile } = useGetRiderProfileQuery(user?.id ?? "", { skip: !user });
  const online = !!profile?.isOnline;
  const { data: summary } = useGetRiderEarningsSummaryQuery(user?.id ?? "", { skip: !user });
  const { data: history = [] } = useGetRiderEarningsHistoryQuery(user?.id ?? "", { skip: !user });
  const { data: jobs = [] } = useGetAvailableDeliveriesQuery(undefined, { skip: !online, pollingInterval: 20000 });
  const { ids } = useActiveJobs();

  const today = useMemo(() => {
    const d = new Date().toDateString();
    const list = history.filter((h) => new Date(h.createdAt).toDateString() === d);
    return { count: list.length, amount: list.reduce((s, h) => s + Number(h.amount), 0) };
  }, [history]);
  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d.toDateString();
    });
    return days.map((d) => history.filter((h) => new Date(h.createdAt).toDateString() === d).reduce((s, h) => s + Number(h.amount), 0));
  }, [history]);

  return (
    <div className="space-y-8">
      <div className={`grain relative overflow-hidden rounded-[32px] p-8 sm:p-10 ${online ? "bg-leaf text-paper" : "bg-ink text-paper"}`}>
        <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-[var(--accent)]/30 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="t-eyebrow !text-paper/60">{greeting()}, {user?.name?.split(" ")[0]}</p>
            <h1 className="t-display mt-2 text-[clamp(40px,6vw,72px)]">{online ? (jobs.length ? `${jobs.length} job${jobs.length === 1 ? "" : "s"} waiting.` : "Waiting for jobs…") : "Ready to ride?"}</h1>
            <p className="mt-2 text-paper/70">{online ? "Your location is shared with dispatch while you’re online." : "Go online to start receiving delivery jobs."}</p>
          </div>
          {user && <OnlineToggle userId={user.id} online={online} big />}
        </div>
        {online && jobs.length > 0 && (
          <Link href="/rider/deliveries" className="relative mt-8 inline-flex items-center gap-2 rounded-full bg-paper px-5 py-3 font-semibold text-ink">See jobs <Icon name="arrowRight" size={16} /></Link>
        )}
      </div>

      {ids.length > 0 && (
        <section>
          <h2 className="mb-3 text-[22px]">In progress</h2>
          <div className="grid gap-3 sm:grid-cols-2">{ids.map((id) => <ActiveJobLink key={id} id={id} />)}</div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat tone="accent" label="Today" value={naira(today.amount)} sub={`${today.count} deliveries`} icon="wallet" />
        <Stat label="All-time earnings" value={summary ? naira(summary.totalEarnings) : "—"} icon="trend" spark={week.some(Boolean) ? week : undefined} />
        <Stat label="Deliveries" value={summary?.completedDeliveries ?? "—"} icon="bike" />
        <Stat label="Rating" value={profile ? Number(profile.rating).toFixed(1) : "—"} icon="star" sub={profile ? `${profile.vehicleType}${profile.plateNumber ? ` · ${profile.plateNumber}` : ""}` : undefined} />
      </div>
    </div>
  );
}
