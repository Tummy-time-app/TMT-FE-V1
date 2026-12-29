"use client";

import { useMemo, useState } from "react";
import { useAuth } from "@/features/auth/hooks";
import {
  ADMIN_ACTIONS,
  ADMIN_RESOURCES,
  ADMIN_ROLES,
  useDecideApprovalMutation,
  useGetRolePermissionsQuery,
  useListApprovalsQuery,
  useSearchAuditLogsQuery,
  useSetPermissionMutation,
  type AdminAction,
  type AdminResource,
  type AdminRole,
  type Approval,
  type ApprovalStatus,
  type AuditLog,
  type AuditQuery,
} from "@/features/admin/governanceApi";
import { dateTime, relativeTime, shortId, titleCase } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Stamp } from "@/components/ds/Feedback";
import { Select, TextInput } from "@/components/ds/Form";
import { KV } from "@/components/ds/Layout";
import { Modal } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";
import { AdminHeader, Pager, ReasonDialog, TablePanel } from "./AdminKit";

const fmt = (v: unknown) => (v === undefined ? "-" : typeof v === "string" ? v : JSON.stringify(v));

/** Side-by-side before/after with changed keys highlighted. */
export function Diff({ before, after }: { before: Record<string, unknown> | null; after: Record<string, unknown> | null }) {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  if (!keys.length) return <p className="text-[13px] text-mute">No state recorded.</p>;
  return (
    <div className="overflow-hidden rounded-[14px] border hairline">
      <div className="grid grid-cols-[minmax(110px,0.8fr)_1fr_1fr] bg-paper-2 px-3 py-2 text-[12.5px] font-semibold text-mute">
        <span>Field</span><span>Before</span><span>After</span>
      </div>
      {keys.map((k) => {
        const b = before?.[k];
        const a = after?.[k];
        const changed = JSON.stringify(b) !== JSON.stringify(a);
        return (
          <div key={k} className={cn("grid grid-cols-[minmax(110px,0.8fr)_1fr_1fr] gap-2 border-t hairline px-3 py-2 text-[12.5px]", changed && "bg-palm/10")}>
            <span className="font-semibold">{k}</span>
            <span className={cn("t-num break-all", changed ? "text-pepper line-through decoration-pepper/40" : "text-mute")}>{fmt(b)}</span>
            <span className={cn("t-num break-all", changed ? "font-semibold text-leaf" : "text-mute")}>{fmt(a)}</span>
          </div>
        );
      })}
    </div>
  );
}

/* --------------------------------------------------------------- approvals */

const ACTION_LABEL: Record<string, string> = {
  "user.suspend": "Suspend user",
  "user.unsuspend": "Unsuspend user",
  "rider.verify": "Verify rider",
  "config.update": "Change configuration",
};

function ApprovalCard({ a, me }: { a: Approval; me?: string }) {
  const [decide] = useDecideApprovalMutation();
  const [dialog, setDialog] = useState<"approve" | "reject" | null>(null);
  const toast = useToast();
  const mine = a.creatorId === me;
  const [now] = useState(() => Date.now());
  const expires = new Date(a.expiresAt).getTime() - now;

  return (
    <article className="ticket p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-[20px] font-bold">{ACTION_LABEL[a.actionType] ?? a.actionType}</p>
          <p className="t-num text-[12.5px] text-mute">{a.resource} {shortId(a.targetId)}, requested {relativeTime(a.createdAt)} by {titleCase(a.creatorRole.replace(/_/g, " "))}</p>
        </div>
        <Stamp status={a.status}>{a.status}</Stamp>
      </div>
      <p className="mt-3 rounded-[12px] bg-paper p-3 text-[14px]">“{a.reason}”</p>
      {Object.keys(a.payload ?? {}).length > 0 && <pre className="t-num mt-2 overflow-x-auto rounded-[12px] bg-ink p-3 text-[12px] text-paper/80">{JSON.stringify(a.payload, null, 2)}</pre>}
      {a.status === "pending" ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="flex-1 text-[12.5px] text-mute">{expires > 0 ? `Expires ${relativeTime(a.expiresAt)}` : "Expired"}</span>
          {mine ? (
            <span className="text-[12.5px] font-semibold text-mute">You raised this. Another admin must decide.</span>
          ) : (
            <>
              <button className="btn btn-ghost btn-sm" onClick={() => setDialog("reject")}>Reject</button>
              <button className="btn btn-accent btn-sm" onClick={() => setDialog("approve")}><Icon name="check" size={14} /> Approve & execute</button>
            </>
          )}
        </div>
      ) : (
        a.decisionReason && <p className="mt-3 text-[13px] text-mute">Decision: “{a.decisionReason}”{a.decidedAt && `, ${dateTime(a.decidedAt)}`}</p>
      )}
      <ReasonDialog
        open={!!dialog}
        onClose={() => setDialog(null)}
        danger={dialog === "reject"}
        title={dialog === "approve" ? "Approve and execute?" : "Reject this request?"}
        body={dialog === "approve" ? "The action runs immediately after approval." : undefined}
        confirmLabel={dialog === "approve" ? "Approve" : "Reject"}
        onConfirm={async (reason) => {
          try {
            await decide({ id: a.id, decision: dialog!, reason }).unwrap();
            toast.success(dialog === "approve" ? "Approved" : "Rejected");
            setDialog(null);
          } catch (e) {
            throw new Error(normalizeApiError(e as never).message);
          }
        }}
      />
    </article>
  );
}

export function ApprovalsView() {
  const { user } = useAuth();
  const [status, setStatus] = useState<ApprovalStatus>("pending");
  const { data = [], isLoading, isError, error, refetch } = useListApprovalsQuery(status, { pollingInterval: 30000 });
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;
  return (
    <div className="max-w-4xl">
      <AdminHeader title="Approvals" sub="Maker-checker: sensitive actions need a second admin." />
      <div className="tabs mb-6">
        {(["pending", "approved", "rejected", "expired", "cancelled"] as ApprovalStatus[]).map((s) => <button key={s} data-active={status === s || undefined} onClick={() => setStatus(s)}>{titleCase(s)}</button>)}
      </div>
      {isLoading ? (
        <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="skel h-44 rounded-[20px]" />)}</div>
      ) : data.length === 0 ? (
        <Empty icon="approve" title={status === "pending" ? "Inbox zero" : `No ${status} requests`} body={status === "pending" ? "Nothing is waiting for a checker." : undefined} />
      ) : (
        <div className="space-y-4">{data.map((a) => <ApprovalCard key={a.id} a={a} me={user?.id} />)}</div>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- audit log */

const ENTITY_TYPES = ["", "user", "rider", "restaurant", "order", "config", "rbac", "approval", "menu_item", "zone"];

/** The start or end of a chosen day, on the admin's own clock, so both days are included. */
const dayEdge = (day: string, time: string) => new Date(`${day}T${time}`).toISOString();

export function AuditLogView() {
  const [q, setQ] = useState<AuditQuery>({ page: 1, limit: 25 });
  const [draft, setDraft] = useState({ entityType: "", entityId: "", actorId: "", action: "", from: "", to: "" });
  const [open, setOpen] = useState<AuditLog | null>(null);
  const { data, isLoading, isFetching, isError, error, refetch } = useSearchAuditLogsQuery(q);
  const apply = () => setQ({ page: 1, limit: 25, ...Object.fromEntries(Object.entries(draft).filter(([, v]) => v).map(([k, v]) => [k, k === "from" ? dayEdge(v, "00:00:00") : k === "to" ? dayEdge(v, "23:59:59.999") : v])) });

  return (
    <div>
      <AdminHeader title="Audit log" sub="Every privileged action, who did it, and why." />
      <form className="panel mb-4 flex flex-col gap-3 p-4 lg:flex-row lg:items-end" onSubmit={(e) => { e.preventDefault(); apply(); }}>
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Select label="Entity" value={draft.entityType} onChange={(e) => setDraft({ ...draft, entityType: e.target.value })}>
            {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t ? titleCase(t.replace(/_/g, " ")) : "Any entity"}</option>)}
          </Select>
          <TextInput label="Entity ID" value={draft.entityId} onChange={(e) => setDraft({ ...draft, entityId: e.target.value })} />
          <TextInput label="Actor ID" value={draft.actorId} onChange={(e) => setDraft({ ...draft, actorId: e.target.value })} />
          <TextInput label="Action" placeholder="pii.reveal" value={draft.action} onChange={(e) => setDraft({ ...draft, action: e.target.value })} />
          <TextInput label="From" type="date" max={draft.to || undefined} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
          <TextInput label="To" type="date" min={draft.from || undefined} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
        </div>
        <button className="btn btn-primary shrink-0"><Icon name="filter" size={15} /> Filter</button>
      </form>
      {isError ? (
        <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />
      ) : (
        <TablePanel loading={isLoading} footer={data && <Pager page={q.page ?? 1} totalPages={data.pagination.totalPages} total={data.pagination.total} onChange={(p) => setQ({ ...q, page: p })} />}>
          {data?.auditLogs.length === 0 ? (
            <Empty compact icon="history" title="No entries" body="Try widening the filters." />
          ) : (
            <table className={cn("dtable transition-opacity", isFetching && "opacity-60")}>
              <thead><tr><th>When</th><th>Action</th><th>Entity</th><th>Actor</th><th>Reason</th></tr></thead>
              <tbody>
                {data?.auditLogs.map((l) => (
                  <tr key={l.id} className="cursor-pointer" onClick={() => setOpen(l)}>
                    <td className="t-num whitespace-nowrap text-mute" title={dateTime(l.createdAt)}>{relativeTime(l.createdAt)}</td>
                    <td><span className="t-num rounded-[6px] bg-paper-2 px-1.5 py-0.5 text-[12.5px]">{l.action}</span></td>
                    <td className="t-num text-[12.5px]">{l.entityType} {shortId(l.entityId)}</td>
                    <td className="text-[13px]">{titleCase(l.actorRole.replace(/_/g, " "))} <span className="t-num text-mute">{l.actorId ? shortId(l.actorId) : "system"}</span></td>
                    <td className="max-w-[280px] truncate text-mute">{l.reason ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </TablePanel>
      )}
      {open && (
        <Modal open side size="lg" onClose={() => setOpen(null)} eyebrow={dateTime(open.createdAt)} title={open.action}>
          <div className="space-y-5">
            <div className="space-y-2">
              <KV k="Entity" v={`${open.entityType} ${open.entityId}`} mono />
              <KV k="Actor" v={`${open.actorRole}, ${open.actorId ?? "system"}`} mono />
              <KV k="IP" v={open.ipAddress ?? "-"} mono />
            </div>
            {open.reason && <p className="rounded-[12px] bg-paper p-3 text-[14px]">“{open.reason}”</p>}
            <Diff before={open.previousState} after={open.newState} />
            {open.metadata && <pre className="t-num overflow-x-auto rounded-[12px] bg-ink p-3 text-[12px] text-paper/80">{JSON.stringify(open.metadata, null, 2)}</pre>}
          </div>
        </Modal>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------- RBAC */

export function RbacView() {
  const [role, setRole] = useState<AdminRole>("operations");
  const { data, isLoading, isError, error, refetch } = useGetRolePermissionsQuery(role);
  const [setPerm] = useSetPermissionMutation();
  const [pending, setPending] = useState<{ resource: AdminResource; action: AdminAction; allowed: boolean } | null>(null);
  const toast = useToast();

  const effective = useMemo(() => {
    const m = new Map<string, { allowed: boolean; overridden: boolean }>();
    if (!data) return m;
    for (const r of ADMIN_RESOURCES) for (const a of ADMIN_ACTIONS) m.set(`${r}:${a}`, { allowed: !!data.defaults[r]?.includes(a), overridden: false });
    for (const o of data.overrides) m.set(`${o.resource}:${o.action}`, { allowed: o.allowed, overridden: true });
    return m;
  }, [data]);

  return (
    <div>
      <AdminHeader title="Access control" sub="What each staff role can do. Click a cell to override the default." />
      <div className="scroll-x mb-6 flex gap-2">
        {ADMIN_ROLES.map((r) => <button key={r} className="chip" data-active={role === r || undefined} onClick={() => setRole(r)}>{titleCase(r.replace(/_/g, " "))}</button>)}
      </div>
      {isError ? (
        <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />
      ) : isLoading ? (
        <div className="skel h-[480px] rounded-[20px]" />
      ) : (
        <div className="panel overflow-x-auto p-2">
          <table className="dtable">
            <thead>
              <tr>
                <th className="sticky left-0 bg-chalk">Resource</th>
                {ADMIN_ACTIONS.map((a) => <th key={a} className="text-center !text-[10.5px]">{a.replace(/_/g, " ")}</th>)}
              </tr>
            </thead>
            <tbody>
              {ADMIN_RESOURCES.map((r) => (
                <tr key={r}>
                  <td className="sticky left-0 bg-chalk font-semibold capitalize">{r.replace(/_/g, " ")}</td>
                  {ADMIN_ACTIONS.map((a) => {
                    const e = effective.get(`${r}:${a}`);
                    return (
                      <td key={a} className="text-center">
                        <button
                          onClick={() => role !== "super_admin" && setPending({ resource: r, action: a, allowed: !e?.allowed })}
                          disabled={role === "super_admin"}
                          title={e?.overridden ? "Overridden" : "Default"}
                          className={cn(
                            "relative mx-auto grid size-8 place-items-center rounded-[10px] transition-all",
                            e?.allowed ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "bg-paper-2 text-mute-2 hover:bg-paper-3",
                            role === "super_admin" && "cursor-default",
                          )}
                        >
                          <Icon name={e?.allowed ? "check" : "minus"} size={14} strokeWidth={2.6} />
                          {e?.overridden && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-palm ring-2 ring-chalk" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="flex items-center gap-2 px-3 py-3 text-[12.5px] text-mute">
            <span className="size-2.5 rounded-full bg-palm" /> overridden from the role default.{role === "super_admin" && " Super admin always has full access."}
          </p>
        </div>
      )}
      <ReasonDialog
        open={!!pending}
        onClose={() => setPending(null)}
        danger={pending?.allowed === false}
        title={pending ? `${pending.allowed ? "Allow" : "Deny"} ${titleCase(role.replace(/_/g, " "))} to ${pending.action.replace(/_/g, " ")} ${pending.resource.replace(/_/g, " ")}?` : ""}
        confirmLabel={pending?.allowed ? "Allow" : "Deny"}
        onConfirm={async (reason) => {
          if (!pending) return;
          try {
            await setPerm({ role, ...pending, reason }).unwrap();
            toast.success("Permission updated");
            setPending(null);
          } catch (e) {
            throw new Error(normalizeApiError(e as never).message);
          }
        }}
      />
    </div>
  );
}
