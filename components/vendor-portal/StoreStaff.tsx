"use client";

import { useState, type FormEvent } from "react";
import { useAddStaffMutation, useGetStaffQuery, useRemoveStaffMutation } from "@/features/vendor/staffApi";
import type { StaffMember, StaffRole } from "@/features/vendor/types";
import { titleCase } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner } from "@/components/ds/Feedback";
import { Avatar } from "@/components/ds/Layout";
import { Notice, PasswordInput, Select, TextInput } from "@/components/ds/Form";
import { ConfirmDialog, Modal } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";

const ROLE_NOTE: Record<StaffRole, string> = {
  vendor_kitchen: "Sees and updates orders",
  vendor_manager: "Handles orders and staff",
  vendor_accountant: "Sees orders, can’t change them",
};
const roleName = (role: string) => titleCase(role.replace(/^vendor_/, "").replace(/_/g, " "));
const BLANK = { name: "", email: "", phone: "", password: "", role: "vendor_kitchen" as StaffRole };

function AddStaff({ storeId, onClose }: { storeId: string; onClose: () => void }) {
  const [f, setF] = useState(BLANK);
  const [error, setError] = useState<string | null>(null);
  const [add, { isLoading }] = useAddStaffMutation();
  const toast = useToast();
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await add({ ...f, name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), restaurantId: storeId }).unwrap();
      toast.success(`${f.name.trim()} added`, "Give them the email and password to sign in with.");
      onClose();
    } catch (err) {
      const { status, message } = normalizeApiError(err as never);
      setError(status === 409 ? "That email or phone already has a TummyTime account. Use a different one." : message);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title="Add a staff member"
      footer={<button form="add-staff" className="btn btn-primary btn-block" disabled={isLoading}>{isLoading ? <Spinner size={16} /> : "Add to store"}</button>}
    >
      <form id="add-staff" onSubmit={submit} className="space-y-4">
        <p className="text-[14px] text-mute">This makes a new account for them. They can’t use an email or phone that already has one.</p>
        <TextInput label="Full name" required maxLength={255} value={f.name} onChange={(e) => set({ name: e.target.value })} />
        <Select label="Role" hint={ROLE_NOTE[f.role]} value={f.role} onChange={(e) => set({ role: e.target.value as StaffRole })}>
          {(Object.keys(ROLE_NOTE) as StaffRole[]).map((r) => <option key={r} value={r}>{roleName(r)}</option>)}
        </Select>
        <TextInput label="Email" type="email" required autoComplete="off" value={f.email} onChange={(e) => set({ email: e.target.value })} />
        <TextInput label="Phone" type="tel" required autoComplete="off" value={f.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="0803 123 4567" />
        <PasswordInput label="Password" hint="At least 8 characters. Share it with them privately." required minLength={8} maxLength={128} autoComplete="new-password" value={f.password} onChange={(e) => set({ password: e.target.value })} />
        {error && <Notice tone="error">{error}</Notice>}
      </form>
    </Modal>
  );
}

export function StoreStaff({ storeId }: { storeId: string }) {
  const { data = [], isLoading, isError, error, refetch } = useGetStaffQuery(storeId);
  const [remove, { isLoading: removing }] = useRemoveStaffMutation();
  const [target, setTarget] = useState<StaffMember | null>(null);
  const [adding, setAdding] = useState(false);
  const toast = useToast();

  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-display text-[clamp(32px,4vw,48px)]">Staff</h1>
          <p className="mt-1 text-mute">People with access to this store.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Add staff</button>
      </div>
      {adding && <AddStaff storeId={storeId} onClose={() => setAdding(false)} />}
      <div className="mt-8">
        {isLoading ? (
          <div className="skel h-48 rounded-[20px]" />
        ) : data.length === 0 ? (
          <Empty icon="users" title="Just you for now" body="Add the people who help you run this store." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.map((m) => (
              <li key={m.id} className="panel flex items-center gap-4 p-4">
                <Avatar name={m.name} size={44} tone="accent" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{m.name}</p>
                  <p className="truncate text-[13px] text-mute">{m.email}</p>
                  <p className="mt-1 text-[12px]"><b>{roleName(m.role)}</b> <span className="text-mute">, {ROLE_NOTE[m.role as StaffRole] ?? "Store access"}</span></p>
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
