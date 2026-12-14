"use client";

import { useState } from "react";
import { useGetStaffQuery, useRemoveStaffMutation } from "@/features/vendor/staffApi";
import type { StaffMember } from "@/features/vendor/types";
import { titleCase } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState } from "@/components/ds/Feedback";
import { Avatar } from "@/components/ds/Layout";
import { ConfirmDialog } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";

const ROLE_NOTE: Record<string, string> = {
  vendor_manager: "Runs the store day to day",
  vendor_kitchen: "Sees and updates orders",
  vendor_accountant: "Sees earnings and settlements",
};

export function StoreStaff({ storeId }: { storeId: string }) {
  const { data = [], isLoading, isError, error, refetch } = useGetStaffQuery(storeId);
  const [remove, { isLoading: removing }] = useRemoveStaffMutation();
  const [target, setTarget] = useState<StaffMember | null>(null);
  const toast = useToast();

  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div className="max-w-4xl">
      <h1 className="t-display text-[clamp(32px,4vw,48px)]">Staff</h1>
      <p className="mt-1 text-mute">People with access to this store.</p>
      <div className="mt-8">
        {isLoading ? (
          <div className="skel h-48 rounded-[20px]" />
        ) : data.length === 0 ? (
          <Empty icon="users" title="Just you for now" body="Staff accounts linked to this store will show here." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.map((m) => (
              <li key={m.id} className="panel flex items-center gap-4 p-4">
                <Avatar name={m.name} size={44} tone="accent" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{m.name}</p>
                  <p className="truncate text-[13px] text-mute">{m.email}</p>
                  <p className="mt-1 text-[12px]"><b>{titleCase(m.role.replace(/^vendor_/, "").replace(/_/g, " "))}</b> <span className="text-mute">· {ROLE_NOTE[m.role] ?? "Store access"}</span></p>
                </div>
                <button className="btn btn-icon btn-sm btn-bare text-pepper" aria-label={`Remove ${m.name}`} onClick={() => setTarget(m)}><Icon name="trash" size={15} /></button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog
        open={!!target}
        onClose={() => setTarget(null)}
        danger
        busy={removing}
        title={`Remove ${target?.name}?`}
        body="They lose access to this store right away."
        confirmLabel="Remove access"
        onConfirm={async () => {
          if (!target) return;
          try {
            await remove({ id: target.id, restaurantId: storeId }).unwrap();
            setTarget(null);
          } catch (e) {
            toast.error("Couldn’t remove", normalizeApiError(e as never).message);
          }
        }}
      />
    </div>
  );
}
