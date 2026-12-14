"use client";

import { useMemo, useState } from "react";
import { useGetMenuQuery } from "@/features/restaurants/restaurantsApi";
import { useGetMenuAuditLogsQuery } from "@/features/vendor/vendorOpsApi";
import { dateTime, naira, relativeTime, titleCase } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Empty, ErrorState } from "@/components/ds/Feedback";

const ICON: Record<string, IconName> = { create: "plus", update: "edit", delete: "trash", price_change: "tag", bulk_price_update: "percent", availability: "eye" };

/** Every menu change with who, what, and why (MENU audit log). */
export function StoreMenuHistory({ storeId }: { storeId: string }) {
  const { data = [], isLoading, isError, error, refetch } = useGetMenuAuditLogsQuery(storeId);
  const { data: items = [] } = useGetMenuQuery(storeId);
  const [filter, setFilter] = useState("all");
  const names = useMemo(() => new Map(items.map((i) => [i.id, i.name])), [items]);
  const actions = useMemo(() => [...new Set(data.map((d) => d.action))], [data]);
  const list = data.filter((d) => filter === "all" || d.action === filter);

  return (
    <div className="max-w-4xl">
      <h1 className="t-display text-[clamp(32px,4vw,48px)]">Change history</h1>
      <p className="mt-1 text-mute">Every price change and edit to your menu, newest first.</p>
      {actions.length > 1 && (
        <div className="scroll-x mt-6 flex gap-2">
          <button className="chip" data-active={filter === "all" || undefined} onClick={() => setFilter("all")}>All</button>
          {actions.map((a) => <button key={a} className="chip" data-active={filter === a || undefined} onClick={() => setFilter(a)}>{titleCase(a.replace(/_/g, " "))}</button>)}
        </div>
      )}
      <div className="mt-8">
        {isError ? (
          <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />
        ) : isLoading ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-20 rounded-[16px]" />)}</div>
        ) : list.length === 0 ? (
          <Empty icon="history" title="No changes recorded" body="Edits and price changes will be logged here." />
        ) : (
          <ol className="relative border-l-2 border-paper-3 pl-8">
            {list.map((l) => {
              const prev = l.previousPrice != null ? Number(l.previousPrice) : null;
              const next = l.newPrice != null ? Number(l.newPrice) : null;
              return (
                <li key={l.id} className="relative pb-6 last:pb-0">
                  <span className="absolute -left-[45px] top-1 grid size-8 place-items-center rounded-full bg-ink text-paper ring-4 ring-paper"><Icon name={ICON[l.action] ?? "edit"} size={14} /></span>
                  <div className="panel p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold">
                        {titleCase(l.action.replace(/_/g, " "))}
                        {l.menuItemId && <span className="text-mute"> · {names.get(l.menuItemId) ?? "Deleted item"}</span>}
                      </p>
                      <span className="t-num text-[12px] text-mute" title={dateTime(l.createdAt)}>{relativeTime(l.createdAt)}</span>
                    </div>
                    {prev != null && next != null && (
                      <p className="t-num mt-2 flex items-center gap-2 text-[15px]">
                        <s className="text-mute">{naira(prev)}</s> <Icon name="arrowRight" size={14} /> <b>{naira(next)}</b>
                        <span className={next > prev ? "text-pepper" : "text-leaf"}>{next > prev ? "+" : ""}{Math.round(((next - prev) / prev) * 100)}%</span>
                      </p>
                    )}
                    {l.reason && <p className="mt-2 text-[13.5px] italic text-mute">“{l.reason}”</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
