"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import {
  useCheckCoverageMutation,
  useCreateAddressMutation,
  useDeleteAddressMutation,
  useListAddressesQuery,
  useSetDefaultAddressMutation,
  useUpdateAddressMutation,
  type Address,
  type CoverageResult,
} from "@/features/discovery/discoveryApi";
import { useProfile } from "@/lib/ProfileContext";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner } from "@/components/ds/Feedback";
import { ConfirmDialog, Modal } from "@/components/ds/Modal";
import { Notice, TextArea, TextInput } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { CoverageVerdict } from "@/components/discovery/CoverageVerdict";
import { AccountFrame } from "./AccountFrame";

const LocationPickerMap = dynamic(() => import("@/components/maps/LocationPickerMap").then((m) => m.LocationPickerMap), {
  ssr: false,
  loading: () => <div className="skel h-[280px] rounded-[18px]" />,
});

const LABELS = ["Home", "Work", "Other"];

type Draft = { label: string; address: string; building: string; landmark: string; deliveryInstructions: string; phone: string; lat: number | null; lng: number | null; isDefault: boolean };

function toDraft(a?: Address): Draft {
  return {
    label: a?.label ?? "Home",
    address: a?.address ?? "",
    building: a?.building ?? "",
    landmark: a?.landmark ?? "",
    deliveryInstructions: a?.deliveryInstructions ?? "",
    phone: a?.phone ?? "",
    lat: a?.latitude ? Number(a.latitude) : null,
    lng: a?.longitude ? Number(a.longitude) : null,
    isDefault: a?.isDefault ?? false,
  };
}

function AddressEditor({ open, onClose, editing }: { open: boolean; onClose: () => void; editing: Address | null }) {
  const [d, setD] = useState<Draft>(() => toDraft(editing ?? undefined));
  const [verdict, setVerdict] = useState<CoverageResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [create, c] = useCreateAddressMutation();
  const [update, u] = useUpdateAddressMutation();
  const [check, { isLoading: checking }] = useCheckCoverageMutation();
  const toast = useToast();
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));

  const onPin = async (pos: { lat: number; lng: number }) => {
    set({ lat: pos.lat, lng: pos.lng });
    try {
      setVerdict(await check({ latitude: pos.lat, longitude: pos.lng }).unwrap());
    } catch {
      setVerdict(null);
    }
  };

  const save = async () => {
    setError(null);
    if (d.address.trim().length < 5) return setError("Enter the street address.");
    if (d.lat === null || d.lng === null) return setError("Mark it on the map. Your delivery fee depends on how far it is from the store.");
    if (d.phone.replace(/\D/g, "").length < 10) return setError("Add a phone number the rider can call.");
    const body = {
      label: d.label,
      address: d.address.trim(),
      building: d.building || null,
      landmark: d.landmark || null,
      deliveryInstructions: d.deliveryInstructions || null,
      phone: d.phone,
      latitude: d.lat,
      longitude: d.lng,
      isDefault: d.isDefault,
    };
    try {
      if (editing) await update({ id: editing.id, ...body }).unwrap();
      else await create(body).unwrap();
      toast.success(editing ? "Address updated" : "Address saved");
      onClose();
    } catch (e) {
      setError(normalizeApiError(e as never).message);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      eyebrow={editing ? "Edit address" : "New address"}
      title="Where do we bring it?"
      footer={
        <div className="flex w-full items-center gap-3">
          <label className="flex flex-1 items-center gap-2 text-[14px]">
            <input type="checkbox" className="check" checked={d.isDefault} onChange={(e) => set({ isDefault: e.target.checked })} /> Make this my default
          </label>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={c.isLoading || u.isLoading} onClick={save}>
            {c.isLoading || u.isLoading ? <Spinner size={16} /> : "Save address"}
          </button>
        </div>
      }
    >
      <div className="grid gap-6 md:grid-cols-[1.05fr_1fr]">
        <div className="space-y-3">
          <LocationPickerMap
            value={d.lat != null && d.lng != null ? { lat: d.lat, lng: d.lng } : null}
            onChange={onPin}
            onAddressResolved={(a) => !d.address && set({ address: [a.line1, a.city].filter(Boolean).join(", ") })}
          />
          {checking && <p className="flex items-center gap-2 text-[13px] text-mute"><Spinner size={14} /> Checking coverage…</p>}
          {verdict && <CoverageVerdict result={verdict} address={d.address} lat={d.lat ?? undefined} lng={d.lng ?? undefined} />}
        </div>
        <div className="space-y-4">
          <div className="segmented w-full">
            {LABELS.map((l) => (
              <button key={l} className="flex-1" data-active={d.label === l || undefined} onClick={() => set({ label: l })}>{l}</button>
            ))}
          </div>
          <TextInput label="Street address" icon="pin" value={d.address} onChange={(e) => set({ address: e.target.value })} placeholder="12 Admiralty Way, Lekki" />
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Flat / building" value={d.building} onChange={(e) => set({ building: e.target.value })} placeholder="Block C, Flat 4" />
            <TextInput label="Landmark" value={d.landmark} onChange={(e) => set({ landmark: e.target.value })} placeholder="Opposite the filling station" />
          </div>
          <TextInput label="Phone" icon="phone" value={d.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="0803 000 0000" />
          <TextArea label="Note for the rider" rows={2} value={d.deliveryInstructions} onChange={(e) => set({ deliveryInstructions: e.target.value })} placeholder="Call when you reach the gate" />
          {error && <Notice tone="error">{error}</Notice>}
        </div>
      </div>
    </Modal>
  );
}

function List() {
  const { data = [], isLoading, isError, error, refetch } = useListAddressesQuery();
  const [editor, setEditor] = useState<{ open: boolean; editing: Address | null; key: number }>({ open: false, editing: null, key: 0 });
  const [toDelete, setToDelete] = useState<Address | null>(null);
  const [setDefault] = useSetDefaultAddressMutation();
  const [del, { isLoading: deleting }] = useDeleteAddressMutation();
  const { updateProfile } = useProfile();
  const toast = useToast();
  const open = (editing: Address | null) => setEditor((s) => ({ open: true, editing, key: s.key + 1 }));

  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <>
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">{[0, 1].map((i) => <div key={i} className="skel h-44 rounded-[20px]" />)}</div>
      ) : data.length === 0 ? (
        <Empty icon="pin" title="No saved addresses" body="Save home, work, or your mum’s place. Checkout will remember them." action={<button className="btn btn-primary" onClick={() => open(null)}><Icon name="plus" size={16} /> Add an address</button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {[...data].sort((a, b) => Number(b.isDefault) - Number(a.isDefault)).map((a) => (
            <article key={a.id} className={cn("ticket relative p-6", a.isDefault && "ring-2 ring-ink")}>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-display text-[20px] font-bold">
                  <Icon name={a.label === "Work" ? "store" : a.label === "Home" ? "home" : "pin"} size={18} /> {a.label}
                </span>
                {a.isDefault && <span className="stamp text-leaf">Default</span>}
              </div>
              <p className="mt-3 text-[15px] leading-snug">{a.address}</p>
              <p className="mt-1 text-[13px] text-mute">{[a.building, a.landmark].filter(Boolean).join(", ")}</p>
              {a.deliveryInstructions && <p className="mt-2 text-[13px] italic text-mute">“{a.deliveryInstructions}”</p>}
              <div className="ticket-tear" />
              <div className="flex flex-wrap items-center gap-2">
                <span className="t-num flex-1 text-[13px] text-mute">{a.phone}</span>
                {!a.isDefault && (
                  <button className="btn btn-soft btn-sm" onClick={async () => { try { await setDefault(a.id).unwrap(); toast.success(`${a.label} is now your default`); } catch (e) { toast.error("Couldn’t update", normalizeApiError(e as never).message); } }}>
                    Make default
                  </button>
                )}
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    updateProfile({ address: { label: (LABELS.includes(a.label) ? a.label : "Other") as "Home", line1: a.address, city: "", lat: a.latitude ? Number(a.latitude) : undefined, lng: a.longitude ? Number(a.longitude) : undefined } });
                    toast.success("Delivering here");
                  }}
                >
                  Deliver here
                </button>
                <button className="btn btn-icon btn-sm btn-bare" aria-label="Edit" onClick={() => open(a)}><Icon name="edit" size={16} /></button>
                <button className="btn btn-icon btn-sm btn-bare text-pepper" aria-label="Delete" onClick={() => setToDelete(a)}><Icon name="trash" size={16} /></button>
              </div>
            </article>
          ))}
          <button onClick={() => open(null)} className="grid min-h-44 place-items-center rounded-[20px] border-2 border-dashed border-paper-3 text-mute transition-colors hover:border-ink hover:text-ink">
            <span className="flex flex-col items-center gap-2 font-semibold"><Icon name="plus" size={22} /> Add address</span>
          </button>
        </div>
      )}
      {editor.open && <AddressEditor key={editor.key} open onClose={() => setEditor((s) => ({ ...s, open: false }))} editing={editor.editing} />}
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        danger
        busy={deleting}
        title={`Delete “${toDelete?.label}”?`}
        body={toDelete?.address}
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await del(toDelete.id).unwrap();
            setToDelete(null);
          } catch (e) {
            toast.error("Couldn’t delete", normalizeApiError(e as never).message);
          }
        }}
      />
    </>
  );
}

export function AddressesView() {
  return (
    <AccountFrame title={<>Addresses<span className="text-pepper">.</span></>}>
      {() => <List />}
    </AccountFrame>
  );
}
