"use client";

import { useMemo, useState } from "react";
import { useListUsersQuery } from "@/features/admin/adminUsersApi";
import { useCreateApprovalMutation, useGetAdminUserQuery, useRevealPiiMutation, type MaskedUser } from "@/features/admin/governanceApi";
import type { AdminUser } from "@/features/admin/types";
import { dateShort, dateTime, titleCase } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Stamp } from "@/components/ds/Feedback";
import { Avatar, KV } from "@/components/ds/Layout";
import { Modal } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";
import { AdminHeader, Pager, ReasonDialog, SearchBox, TablePanel } from "./AdminKit";

const LIMIT = 20;

/** "Customer, Rider" for an account with several roles. */
const roleNames = (u: AdminUser) => (u.roles ?? [u.role]).map((r) => titleCase(r.replace(/_/g, " "))).join(", ");

function Detail({ u, onClose }: { u: AdminUser; onClose: () => void }) {
  const masked = useGetAdminUserQuery(u.id);
  const [reveal] = useRevealPiiMutation();
  const [approve] = useCreateApprovalMutation();
  const [revealed, setRevealed] = useState<MaskedUser | null>(null);
  const [dialog, setDialog] = useState<"reveal" | "suspend" | "unsuspend" | null>(null);
  const toast = useToast();
  const m = revealed ?? masked.data;
  const suspended = m?.accountStatus === "suspended";

  return (
    <Modal open side onClose={onClose} eyebrow={roleNames(u)} title={u.name}>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Avatar name={u.name} size={56} tone="accent" />
          <div className="flex flex-wrap gap-2">
            {m?.accountStatus && <Stamp status={m.accountStatus}>{m.accountStatus}</Stamp>}
            {m?.isEmailVerified && <Stamp tone="leaf">Email verified</Stamp>}
            {m?.isPhoneVerified && <Stamp tone="leaf">Phone verified</Stamp>}
          </div>
        </div>
        <div className="space-y-2">
          <KV k="User ID" v={u.id} mono />
          <KV k="Email" v={m?.email ?? u.email} mono />
          <KV k="Phone" v={m?.phone ?? u.phone ?? "-"} mono />
          <KV k="Joined" v={u.createdAt ? dateTime(u.createdAt) : "-"} />
        </div>
        {masked.isError && <p className="text-[13px] text-mute">Profile unavailable: {normalizeApiError(masked.error as never).message}</p>}
        <div className="flex flex-wrap gap-2">
          {!revealed && <button className="btn btn-ghost" onClick={() => setDialog("reveal")}><Icon name="eye" size={16} /> Reveal phone number</button>}
          <button className="btn btn-danger" onClick={() => setDialog(suspended ? "unsuspend" : "suspend")}><Icon name="lock" size={16} /> {suspended ? "Request unsuspend" : "Request suspension"}</button>
        </div>
        <p className="text-[12.5px] text-mute">Suspensions use maker-checker: a second admin must approve before it takes effect.</p>
      </div>
      <ReasonDialog
        open={dialog === "reveal"}
        onClose={() => setDialog(null)}
        title="Reveal phone number?"
        body="The full phone number is shown to you once, and the reveal is logged against your account."
        confirmLabel="Reveal"
        onConfirm={async (reason) => {
          try {
            const r = await reveal({ id: u.id, reason }).unwrap();
            setRevealed(r.user);
            setDialog(null);
          } catch (e) {
            throw new Error(normalizeApiError(e as never).message);
          }
        }}
      />
      <ReasonDialog
        open={dialog === "suspend" || dialog === "unsuspend"}
        onClose={() => setDialog(null)}
        danger
        title={dialog === "suspend" ? `Suspend ${u.name}?` : `Unsuspend ${u.name}?`}
        body="This creates an approval request. Nothing changes until another admin approves it."
        confirmLabel="Send for approval"
        onConfirm={async (reason) => {
          try {
            await approve({ actionType: dialog === "suspend" ? "user.suspend" : "user.unsuspend", resource: "users", targetId: u.id, payload: {}, reason }).unwrap();
            toast.success("Sent for approval");
            setDialog(null);
          } catch (e) {
            throw new Error(normalizeApiError(e as never).message);
          }
        }}
      />
    </Modal>
  );
}

export function AdminCustomersView() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  const [open, setOpen] = useState<AdminUser | null>(null);
  const { data, isLoading, isError, error, refetch } = useListUsersQuery({ page, limit: LIMIT });
  const roles = useMemo(() => ["all", ...new Set((data?.data ?? []).flatMap((u) => u.roles ?? [u.role]))], [data]);
  const list = (data?.data ?? []).filter((u) => (role === "all" || (u.roles ?? [u.role]).includes(role)) && `${u.name} ${u.email} ${u.phone ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div>
      <AdminHeader title="People" sub="Customers, vendors, riders and staff accounts." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="Search this page" />
        <div className="scroll-x flex gap-2">{roles.map((r) => <button key={r} className="chip" data-active={role === r || undefined} onClick={() => setRole(r)}>{r === "all" ? "All roles" : titleCase(r.replace(/_/g, " "))}</button>)}</div>
      </div>
      <TablePanel loading={isLoading} footer={data && <Pager page={page} totalPages={data.pagination.totalPages} total={data.pagination.total} onChange={setPage} />}>
        {list.length === 0 ? (
          <Empty compact icon="users" title="No one here" />
        ) : (
          <table className="dtable">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Verified</th><th>Joined</th></tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id} className="cursor-pointer" onClick={() => setOpen(u)}>
                  <td><div className="flex items-center gap-3"><Avatar name={u.name} size={30} /><span className="font-semibold">{u.name}</span></div></td>
                  <td className="t-num text-mute">{u.email}</td>
                  <td>{roleNames(u)}</td>
                  <td>{u.isEmailVerified ? <Icon name="check" size={16} className="text-leaf" /> : <span className="text-mute-2">-</span>}</td>
                  <td className="text-mute">{u.createdAt ? dateShort(u.createdAt) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TablePanel>
      {open && <Detail u={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
