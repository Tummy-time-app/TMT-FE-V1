"use client";

import { useState } from "react";
import { useLazyGetRiderDocumentsQuery, useListRidersQuery, useVerifyRiderMutation } from "@/features/admin/adminRidersApi";
import { useCreateApprovalMutation, useReviewRiderOnboardingMutation } from "@/features/admin/governanceApi";
import type { AdminRider } from "@/features/admin/types";
import { dateShort, titleCase } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Stamp } from "@/components/ds/Feedback";
import { Avatar, KV } from "@/components/ds/Layout";
import { Modal } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";
import { AdminHeader, Pager, ReasonDialog, SearchBox, TablePanel } from "./AdminKit";
import { Documents } from "./Documents";
import { OnboardingReview } from "./OnboardingReview";

const LIMIT = 20;

/** Fetched only when asked for, because each look goes in the audit log. */
function RiderDocuments({ riderId }: { riderId: string }) {
  const [load, { data, isFetching, isError, error }] = useLazyGetRiderDocumentsQuery();
  if (data) return Object.values(data).some(Boolean) ? <Documents docs={data} /> : <p className="text-[14px] text-mute">This rider hasn’t added their ID yet.</p>;
  return (
    <div>
      <p className="field-label mb-2">Documents</p>
      <button className="btn btn-soft btn-sm" disabled={isFetching} onClick={() => load(riderId)}><Icon name="eye" size={14} /> {isFetching ? "Opening…" : "Show ID details"}</button>
      <p className="mt-2 text-[12.5px] text-mute">Opening a rider’s ID is recorded in the audit log.</p>
      {isError && <p className="field-error">{normalizeApiError(error as never).message}</p>}
    </div>
  );
}

function Drawer({ r, onClose }: { r: AdminRider; onClose: () => void }) {
  const [review] = useReviewRiderOnboardingMutation();
  const [verify, v] = useVerifyRiderMutation();
  const [approval] = useCreateApprovalMutation();
  const [askApproval, setAskApproval] = useState(false);
  const toast = useToast();
  return (
    <Modal open side size="lg" onClose={onClose} eyebrow="Rider" title={r.name}>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Avatar name={r.name} size={56} tone="accent" />
          <div className="flex flex-wrap gap-2">
            <Stamp status={r.verificationStatus}>{r.verificationStatus}</Stamp>
            <Stamp status={r.isOnline ? "online" : "offline"} live={r.isOnline}>{r.isOnline ? "Online" : "Offline"}</Stamp>
          </div>
        </div>
        <div className="space-y-2">
          <KV k="Email" v={r.email} mono />
          <KV k="Phone" v={r.phone} mono />
          <KV k="Vehicle" v={`${titleCase(r.vehicleType)}${r.plateNumber ? `, ${r.plateNumber}` : ""}`} />
          <KV k="Type" v={r.employmentType === "company_supported" ? "Fleet-supported" : "Independent"} />
          <KV k="Rides in" v={r.state ?? "Not chosen. Gets no new jobs."} />
          <KV k="Rating" v={Number(r.rating).toFixed(1)} />
          <KV k="Joined" v={r.createdAt ? dateShort(r.createdAt) : "-"} />
        </div>
        <RiderDocuments riderId={r.id} />
        <section className="rounded-[18px] border hairline p-4">
          <p className="mb-3 font-semibold">Onboarding decision</p>
          <OnboardingReview
            fields={["vehicleType", "plateNumber", "state", "identityDocs", "emergencyContact", "bankAccountNumber"]}
            onSubmit={async (d) => {
              try {
                await review({ id: r.id, ...d }).unwrap();
                toast.success("Decision recorded");
                onClose();
              } catch (e) {
                throw new Error(normalizeApiError(e as never).message);
              }
            }}
          />
        </section>
        <div className="flex flex-wrap gap-2 border-t hairline pt-4">
          <span className="w-full text-[12.5px] text-mute">Verification</span>
          <button className="btn btn-soft btn-sm" onClick={() => setAskApproval(true)}><Icon name="approve" size={14} /> Request verification (maker-checker)</button>
          <button className="btn btn-ghost btn-sm" disabled={v.isLoading} onClick={async () => { try { await verify({ id: r.id, userId: r.userId, status: "verified" }).unwrap(); toast.success("Rider verified"); } catch (e) { toast.error("Failed", normalizeApiError(e as never).message); } }}>Verify now</button>
          <button className="btn btn-ghost btn-sm text-pepper" disabled={v.isLoading} onClick={async () => { try { await verify({ id: r.id, userId: r.userId, status: "rejected" }).unwrap(); toast.success("Rider rejected"); } catch (e) { toast.error("Failed", normalizeApiError(e as never).message); } }}>Reject</button>
        </div>
      </div>
      <ReasonDialog
        open={askApproval}
        onClose={() => setAskApproval(false)}
        title="Request rider verification"
        body="A second admin approves before the rider can take jobs."
        confirmLabel="Send for approval"
        onConfirm={async (reason) => {
          try {
            await approval({ actionType: "rider.verify", resource: "riders", targetId: r.id, payload: { userId: r.userId, status: "verified" }, reason }).unwrap();
            toast.success("Sent for approval");
            setAskApproval(false);
          } catch (e) {
            throw new Error(normalizeApiError(e as never).message);
          }
        }}
      />
    </Modal>
  );
}

export function AdminRidersView() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState<AdminRider | null>(null);
  const { data, isLoading, isError, error, refetch } = useListRidersQuery({ page, limit: LIMIT });
  const list = (data?.data ?? []).filter((r) => (filter === "all" || (filter === "online" ? r.isOnline : r.verificationStatus === filter)) && `${r.name} ${r.email} ${r.phone} ${r.plateNumber ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div>
      <AdminHeader title="Riders" sub="Verification queue and the live fleet." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="Name, phone, plate" />
        {["all", "pending", "verified", "rejected", "online"].map((f) => <button key={f} className="chip" data-active={filter === f || undefined} onClick={() => setFilter(f)}>{titleCase(f)}</button>)}
      </div>
      <TablePanel loading={isLoading} footer={data && <Pager page={page} totalPages={data.pagination.totalPages} total={data.pagination.total} onChange={setPage} />}>
        {list.length === 0 ? (
          <Empty compact icon="bike" title="No riders" />
        ) : (
          <table className="dtable">
            <thead><tr><th>Rider</th><th>Phone</th><th>Vehicle</th><th>Status</th><th>Rating</th><th /></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className="cursor-pointer" onClick={() => setOpen(r)}>
                  <td><div className="flex items-center gap-3"><Avatar name={r.name} size={30} tone="accent" /><span className="font-semibold">{r.name}</span></div></td>
                  <td className="t-num text-mute">{r.phone}</td>
                  <td>{titleCase(r.vehicleType)}{r.plateNumber ? <span className="t-num ml-1 text-mute">{r.plateNumber}</span> : null}</td>
                  <td><Stamp status={r.verificationStatus}>{r.verificationStatus}</Stamp></td>
                  <td className="t-num">{Number(r.rating).toFixed(1)}</td>
                  <td>{r.isOnline && <span className="stamp stamp-dot stamp-live text-leaf">Online</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TablePanel>
      {open && <Drawer r={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
