"use client";

import { useState } from "react";
import { useDeleteVendorMutation, useListVendorsQuery, useUpdateVendorApprovalMutation } from "@/features/admin/adminVendorsApi";
import { useReviewVendorOnboardingMutation } from "@/features/admin/governanceApi";
import type { Restaurant } from "@/features/restaurants/types";
import { dateShort, titleCase } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { ConfirmDialog, Modal } from "@/components/ds/Modal";
import { Empty, ErrorState, Stamp } from "@/components/ds/Feedback";
import { KV } from "@/components/ds/Layout";
import { useToast } from "@/components/ds/Toast";
import { Cover } from "@/components/discovery/Cover";
import { AdminHeader, Pager, SearchBox, TablePanel } from "./AdminKit";
import { OnboardingReview } from "./OnboardingReview";

const LIMIT = 20;
type V = Restaurant & { onboardingStatus?: string; verificationDocs?: Record<string, unknown> | null; bankVerified?: boolean; bankAccountName?: string | null; email?: string | null };

function Drawer({ v, onClose }: { v: V; onClose: () => void }) {
  const [review] = useReviewVendorOnboardingMutation();
  const [approve, a] = useUpdateVendorApprovalMutation();
  const [del, d] = useDeleteVendorMutation();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const toast = useToast();
  const docs = Object.entries(v.verificationDocs ?? {}).filter(([, x]) => typeof x === "string" && x);

  return (
    <Modal open side size="lg" onClose={onClose} eyebrow={titleCase(v.businessType ?? "vendor")} title={v.name}>
      <div className="space-y-6">
        <Cover src={v.coverImageUrl ?? v.imageUrl} name={v.name} className="aspect-[16/7]" />
        <div className="flex flex-wrap gap-2">
          {v.verificationStatus && <Stamp status={v.verificationStatus}>{v.verificationStatus}</Stamp>}
          {v.onboardingStatus && <Stamp status={v.onboardingStatus}>{v.onboardingStatus.replace(/_/g, " ")}</Stamp>}
          <Stamp status={v.isOpen ? "open" : "closed"}>{v.isOpen ? "Open" : "Closed"}</Stamp>
        </div>
        <div className="space-y-2">
          <KV k="Address" v={v.address} />
          <KV k="State" v={v.state ?? "Not set. Customers can’t order."} />
          <KV k="Phone" v={v.phone ?? "-"} mono />
          <KV k="Cuisine" v={v.cuisine ?? "-"} />
          <KV k="Bank" v={v.bankVerified ? `Verified, ${v.bankAccountName}` : "Not verified"} />
          <KV k="Joined" v={v.createdAt ? dateShort(v.createdAt) : "-"} />
        </div>
        {docs.length > 0 && (
          <div>
            <p className="field-label mb-2">Documents</p>
            <div className="grid grid-cols-2 gap-2">
              {docs.map(([k, url]) => (
                <a key={k} href={String(url)} target="_blank" rel="noreferrer" className="panel lift flex items-center gap-2 p-3 text-[13px] font-semibold capitalize">
                  <Icon name="doc" size={16} /> {k.replace(/([A-Z])/g, " $1")} <Icon name="arrowUpRight" size={13} className="ml-auto" />
                </a>
              ))}
            </div>
          </div>
        )}
        <section className="rounded-[18px] border hairline p-4">
          <p className="mb-3 font-semibold">Onboarding decision</p>
          <OnboardingReview
            fields={["name", "address", "state", "phone", "logoUrl", "coverImageUrl", "openingHours", "verificationDocs", "bankAccountNumber"]}
            onSubmit={async (dec) => {
              try {
                await review({ id: v.id, ...dec }).unwrap();
                toast.success("Decision recorded");
                onClose();
              } catch (e) {
                throw new Error(normalizeApiError(e as never).message);
              }
            }}
          />
        </section>
        <div className="flex flex-wrap gap-2 border-t hairline pt-4">
          <span className="w-full text-[12.5px] text-mute">Quick verification (legacy)</span>
          <button className="btn btn-soft btn-sm" disabled={a.isLoading} onClick={async () => { try { await approve({ id: v.id, verificationStatus: "VERIFIED" }).unwrap(); toast.success("Verified"); } catch (e) { toast.error("Failed", normalizeApiError(e as never).message); } }}>Mark verified</button>
          <button className="btn btn-soft btn-sm" disabled={a.isLoading} onClick={async () => { try { await approve({ id: v.id, verificationStatus: "REJECTED" }).unwrap(); toast.success("Rejected"); } catch (e) { toast.error("Failed", normalizeApiError(e as never).message); } }}>Mark rejected</button>
          <button className="btn btn-ghost btn-sm ml-auto text-pepper" onClick={() => setConfirmDelete(true)}><Icon name="trash" size={14} /> Delete store</button>
        </div>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        danger
        busy={d.isLoading}
        title={`Delete ${v.name}?`}
        body="The storefront and its menu are removed. This can’t be undone."
        confirmLabel="Delete"
        onConfirm={async () => {
          try {
            await del({ id: v.id }).unwrap();
            onClose();
          } catch (e) {
            toast.error("Couldn’t delete", normalizeApiError(e as never).message);
          }
        }}
      />
    </Modal>
  );
}

export function AdminVendorsView() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState<V | null>(null);
  const { data, isLoading, isError, error, refetch } = useListVendorsQuery({ page, limit: LIMIT });
  const list = ((data?.data ?? []) as V[]).filter((v) => (filter === "all" || v.verificationStatus === filter) && `${v.name} ${v.address}`.toLowerCase().includes(q.toLowerCase()));
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div>
      <AdminHeader title="Vendors" sub="Kitchens, shops and market stalls." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="Search this page" />
        {["all", "PENDING", "VERIFIED", "REJECTED"].map((f) => <button key={f} className="chip" data-active={filter === f || undefined} onClick={() => setFilter(f)}>{f === "all" ? "All" : titleCase(f.toLowerCase())}</button>)}
      </div>
      <TablePanel loading={isLoading} footer={data && <Pager page={page} totalPages={data.pagination.totalPages} total={data.pagination.total} onChange={setPage} />}>
        {list.length === 0 ? (
          <Empty compact icon="store" title="No vendors" />
        ) : (
          <table className="dtable">
            <thead><tr><th>Store</th><th>Type</th><th>Verification</th><th>Onboarding</th><th>Status</th></tr></thead>
            <tbody>
              {list.map((v) => (
                <tr key={v.id} className="cursor-pointer" onClick={() => setOpen(v)}>
                  <td><div className="flex items-center gap-3"><Cover src={v.imageUrl} name={v.name} className="size-9 shrink-0" rounded="rounded-[8px]" /><div className="min-w-0"><p className="truncate font-semibold">{v.name}</p><p className="truncate text-[12px] text-mute">{v.address}</p></div></div></td>
                  <td className="capitalize">{v.businessType ?? "-"}</td>
                  <td>{v.verificationStatus ? <Stamp status={v.verificationStatus}>{titleCase(v.verificationStatus.toLowerCase())}</Stamp> : "-"}</td>
                  <td>{v.onboardingStatus ? <Stamp status={v.onboardingStatus}>{v.onboardingStatus.replace(/_/g, " ")}</Stamp> : <span className="text-mute-2">-</span>}</td>
                  <td>{v.isOpen ? "Open" : "Closed"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TablePanel>
      {open && <Drawer v={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
