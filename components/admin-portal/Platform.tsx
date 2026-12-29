"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  useCreateApprovalMutation,
  useCreateConfigMutation,
  useCreateZoneMutation,
  useGetDeliveryPricingQuery,
  useSaveDeliveryPricingMutation,
  useDeleteSynonymMutation,
  useDeleteZoneMutation,
  useGetConfigHistoryQuery,
  useGetConfigRegistryQuery,
  useListConfigsQuery,
  useListSynonymsQuery,
  useListZonesQuery,
  useUpdateConfigMutation,
  useUpdateZoneMutation,
  useUpsertSynonymMutation,
  type ConfigRule,
  type PlatformConfig,
  type ZoneInput,
} from "@/features/admin/governanceApi";
import type { DeliveryZone } from "@/features/discovery/discoveryApi";
import { feeForDistance, type DeliveryPricing } from "@/lib/deliveryFee";
import { dateTime, naira, relativeTime } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner, Stamp } from "@/components/ds/Feedback";
import { ConfirmDialog, Modal } from "@/components/ds/Modal";
import { Notice, Select, TextInput } from "@/components/ds/Form";
import { StateSelect } from "@/components/ds/StateSelect";
import { useToast } from "@/components/ds/Toast";
import { AdminHeader, SearchBox } from "./AdminKit";

const MapView = dynamic(() => import("@/components/maps/Map").then((m) => m.Map), { ssr: false, loading: () => <div className="skel h-full" /> });

/* ------------------------------------------------------------------ config */

function parseValue(raw: string, type: string): { ok: true; v: unknown } | { ok: false; e: string } {
  try {
    if (type === "number") {
      const n = Number(raw);
      return Number.isFinite(n) && raw.trim() !== "" ? { ok: true, v: n } : { ok: false, e: "Enter a number." };
    }
    if (type === "boolean") return { ok: true, v: raw === "true" };
    if (type === "object") return { ok: true, v: JSON.parse(raw) };
    return { ok: true, v: raw };
  } catch {
    return { ok: false, e: "That isn’t valid JSON." };
  }
}
const show = (v: unknown) => (typeof v === "object" ? JSON.stringify(v) : String(v));

function ConfigEditor({ cfg, rule, onClose }: { cfg: PlatformConfig | null; rule?: ConfigRule; onClose: () => void }) {
  const type = cfg?.valueType ?? rule?.valueType ?? "string";
  const [key, setKey] = useState(cfg?.key ?? rule?.key ?? "");
  const [raw, setRaw] = useState(cfg ? (type === "object" ? JSON.stringify(cfg.value, null, 2) : String(cfg.value)) : rule?.prdConfirmedDefault != null ? show(rule.prdConfirmedDefault) : "");
  const [reason, setReason] = useState("");
  const [viaApproval, setViaApproval] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [update, u] = useUpdateConfigMutation();
  const [create, c] = useCreateConfigMutation();
  const [approval, a] = useCreateApprovalMutation();
  const history = useGetConfigHistoryQuery(cfg?.key ?? "", { skip: !cfg });
  const toast = useToast();

  const save = async () => {
    setError(null);
    const p = parseValue(raw, type);
    if (!p.ok) return setError(p.e);
    if (rule?.min != null && typeof p.v === "number" && p.v < rule.min) return setError(`Minimum is ${rule.min}.`);
    if (rule?.max != null && typeof p.v === "number" && p.v > rule.max) return setError(`Maximum is ${rule.max}.`);
    if (reason.trim().length < 5) return setError("Give a reason (at least 5 characters).");
    try {
      if (cfg && viaApproval) {
        await approval({ actionType: "config.update", resource: "config", targetId: cfg.key, payload: { key: cfg.key, value: p.v, expectedVersion: cfg.currentVersion }, reason: reason.trim() }).unwrap();
        toast.success("Sent for approval");
      } else if (cfg) {
        await update({ key: cfg.key, value: p.v, reason: reason.trim(), expectedVersion: cfg.currentVersion }).unwrap();
        toast.success(`${cfg.key} updated`);
      } else {
        await create({ key: key.trim(), value: p.v, valueType: type, ruleId: rule?.ruleId ?? null, description: rule?.description ?? null, isSensitive: rule?.isSensitive ?? false, reason: reason.trim() }).unwrap();
        toast.success(`${key} created`);
      }
      onClose();
    } catch (e) {
      const err = normalizeApiError(e as never);
      setError(err.status === 409 ? "Someone else changed this value while you were editing. Close and reopen to see the latest." : err.message);
    }
  };

  return (
    <Modal
      open
      side
      size="lg"
      onClose={onClose}
      eyebrow={cfg ? `Version ${cfg.currentVersion}${cfg.ruleId ? `, ${cfg.ruleId}` : ""}` : "New setting"}
      title={cfg?.key ?? (key || "Configuration")}
      footer={
        <div className="flex w-full items-center gap-3">
          {cfg && (
            <label className="flex flex-1 items-center gap-2 text-[13px]">
              <input type="checkbox" className="check" checked={viaApproval} onChange={(e) => setViaApproval(e.target.checked)} /> Route through maker-checker
            </label>
          )}
          <button className="btn btn-accent" disabled={u.isLoading || c.isLoading || a.isLoading} onClick={save}>
            {u.isLoading || c.isLoading || a.isLoading ? <Spinner size={16} /> : viaApproval ? "Request change" : "Save"}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {(cfg?.description ?? rule?.description) && <p className="text-[14.5px] text-mute">{cfg?.description ?? rule?.description}</p>}
        {!cfg && !rule && <TextInput label="Key" className="t-num" value={key} onChange={(e) => setKey(e.target.value)} placeholder="delivery.base_fee" />}
        <div className="field">
          <span className="field-label">
            Value <span className="t-num text-mute">{type}{rule?.min != null ? `, min ${rule.min}` : ""}{rule?.max != null ? `, max ${rule.max}` : ""}</span>
          </span>
          {type === "boolean" ? (
            <div className="segmented"><button data-active={raw === "true" || undefined} onClick={() => setRaw("true")}>On</button><button data-active={raw !== "true" || undefined} onClick={() => setRaw("false")}>Off</button></div>
          ) : type === "object" ? (
            <textarea className="input t-num min-h-40 text-[13px]" value={raw} onChange={(e) => setRaw(e.target.value)} />
          ) : (
            <input className="input t-num !text-[18px]" value={raw} onChange={(e) => setRaw(e.target.value)} />
          )}
        </div>
        <TextInput label="Reason for change" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Approved in ops review, ticket #…" />
        {error && <Notice tone="error">{error}</Notice>}
        {cfg && (
          <div>
            <p className="field-label mb-2">History</p>
            {history.isLoading ? (
              <div className="skel h-24" />
            ) : (history.data?.history ?? []).length === 0 ? (
              <p className="text-[13px] text-mute">No previous versions.</p>
            ) : (
              <ol className="space-y-2">
                {history.data!.history.map((h) => (
                  <li key={h.id} className="rounded-[12px] border hairline p-3 text-[13px]">
                    <div className="flex justify-between"><span className="t-num font-bold">v{h.version}</span><span className="text-mute">{dateTime(h.createdAt)}</span></div>
                    <p className="t-num mt-1 break-all"><s className="text-mute">{show(h.previousValue)}</s> → <b>{show(h.newValue)}</b></p>
                    <p className="mt-1 italic text-mute">“{h.reason}”</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

export function ConfigView() {
  const configs = useListConfigsQuery();
  const registry = useGetConfigRegistryQuery();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<{ cfg: PlatformConfig | null; rule?: ConfigRule } | null>(null);
  const ruleFor = useMemo(() => new Map((registry.data ?? []).map((r) => [r.key, r])), [registry.data]);
  const unset = (registry.data ?? []).filter((r) => !(configs.data ?? []).some((c) => c.key === r.key));
  const list = (configs.data ?? []).filter((c) => `${c.key} ${c.description ?? ""}`.toLowerCase().includes(q.toLowerCase()));

  if (configs.isError) return <ErrorState message={normalizeApiError(configs.error as never).message} onRetry={configs.refetch} />;
  return (
    <div>
      <AdminHeader title="Configuration" sub="Live platform settings. Every change is versioned and needs a reason." actions={<button className="btn btn-accent" onClick={() => setOpen({ cfg: null })}><Icon name="plus" size={16} /> New setting</button>} />
      <div className="mb-4"><SearchBox value={q} onChange={setQ} placeholder="Filter settings" /></div>
      {configs.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-28 rounded-[18px]" />)}</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((c) => (
            <button key={c.key} onClick={() => setOpen({ cfg: c, rule: ruleFor.get(c.key) })} className="panel lift p-5 text-left">
              <div className="flex items-start justify-between gap-3">
                <p className="t-num truncate text-[13.5px] font-bold">{c.key}</p>
                <span className="t-num shrink-0 text-[11.5px] text-mute">v{c.currentVersion}</span>
              </div>
              <p className="t-num mt-3 truncate text-[22px] font-semibold">{c.isSensitive ? "••••••" : show(c.value)}</p>
              <p className="mt-1 truncate text-[12.5px] text-mute">{c.description ?? "No description"}, updated {relativeTime(c.updatedAt)}</p>
            </button>
          ))}
        </div>
      )}
      {unset.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-[20px]">Known settings not yet set</h2>
          <div className="flex flex-wrap gap-2">{unset.map((r) => <button key={r.key} className="chip t-num" onClick={() => setOpen({ cfg: null, rule: r })}><Icon name="plus" size={13} /> {r.key}</button>)}</div>
        </section>
      )}
      {open && <ConfigEditor cfg={open.cfg} rule={open.rule} onClose={() => setOpen(null)} />}
    </div>
  );
}

/* ------------------------------------------------------------------- zones */

/** Always have a tab, even before their first zone. Any other state gets one with its first zone. The point is where the map opens for a new zone. */
const ZONE_STATES: Record<string, { lat: number; lng: number }> = {
  Lagos: { lat: 6.5244, lng: 3.3792 },
  Imo: { lat: 5.4836, lng: 7.0333 },
};

type ZoneDraft = { name: string; city: string; state: string; minLat: string; maxLat: string; minLng: string; maxLng: string; deliveryFee: string; serviceFee: string; minimumOrder: string; status: ZoneInput["status"]; unavailableMessage: string };

function zDraft(z?: DeliveryZone): ZoneDraft {
  return {
    name: z?.name ?? "", city: z?.city ?? "", state: z?.state ?? "", minLat: z?.minLat ?? "", maxLat: z?.maxLat ?? "", minLng: z?.minLng ?? "", maxLng: z?.maxLng ?? "",
    deliveryFee: z?.deliveryFee ? String(Number(z.deliveryFee)) : "", serviceFee: z?.serviceFee ? String(Number(z.serviceFee)) : "", minimumOrder: z?.minimumOrder ? String(Number(z.minimumOrder)) : "",
    status: z?.status ?? "active", unavailableMessage: z?.unavailableMessage ?? "",
  };
}

function ZoneEditor({ zone, state, onSaved, onClose }: { zone: DeliveryZone | null; /** Filled in for a new zone. */ state: string; onSaved: (state: string) => void; onClose: () => void }) {
  const [d, setD] = useState<ZoneDraft>(zone ? zDraft(zone) : { ...zDraft(), state });
  const [corner, setCorner] = useState<0 | 1>(0);
  const [error, setError] = useState<string | null>(null);
  const [create, c] = useCreateZoneMutation();
  const [update, u] = useUpdateZoneMutation();
  const toast = useToast();
  const set = (p: Partial<ZoneDraft>) => setD((x) => ({ ...x, ...p }));
  const box = [d.minLat, d.maxLat, d.minLng, d.maxLng].every((v) => v !== "" && Number.isFinite(Number(v)));
  const center = box ? { lat: (Number(d.minLat) + Number(d.maxLat)) / 2, lng: (Number(d.minLng) + Number(d.maxLng)) / 2 } : (ZONE_STATES[d.state] ?? ZONE_STATES.Lagos);

  const save = async () => {
    setError(null);
    if (!d.name.trim()) return setError("Name the zone.");
    if (!d.state) return setError("Choose the state the zone is in.");
    if (!box) return setError("Set all four bounds (tap the map twice, or type them).");
    if (Number(d.minLat) >= Number(d.maxLat) || Number(d.minLng) >= Number(d.maxLng)) return setError("Minimums must be less than maximums.");
    const body: ZoneInput = {
      name: d.name.trim(), city: d.city || undefined, state: d.state || undefined,
      minLat: Number(d.minLat), maxLat: Number(d.maxLat), minLng: Number(d.minLng), maxLng: Number(d.maxLng),
      deliveryFee: d.deliveryFee ? Number(d.deliveryFee) : undefined, serviceFee: d.serviceFee ? Number(d.serviceFee) : undefined, minimumOrder: d.minimumOrder ? Number(d.minimumOrder) : undefined,
      status: d.status, unavailableMessage: d.unavailableMessage || null,
    };
    try {
      if (zone) await update({ id: zone.id, ...body }).unwrap();
      else await create(body).unwrap();
      toast.success(zone ? "Zone updated" : "Zone created");
      onSaved(d.state);
      onClose();
    } catch (e) {
      setError(normalizeApiError(e as never).message);
    }
  };

  return (
    <Modal open size="xl" onClose={onClose} eyebrow={zone ? "Edit zone" : "New zone"} title={d.name || "Delivery zone"} footer={<button className="btn btn-accent" onClick={save} disabled={c.isLoading || u.isLoading}>{c.isLoading || u.isLoading ? <Spinner size={16} /> : "Save zone"}</button>}>
      <div className="grid gap-6 md:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="h-[340px] overflow-hidden rounded-[18px] border hairline">
            <MapView
              center={center}
              zoom={box ? 12 : 11}
              height={340}
              markers={box ? [{ id: "sw", kind: "vendor", lat: Number(d.minLat), lng: Number(d.minLng), label: "SW" }, { id: "ne", kind: "customer", lat: Number(d.maxLat), lng: Number(d.maxLng), label: "NE" }] : []}
              route={box ? [{ lat: Number(d.minLat), lng: Number(d.minLng) }, { lat: Number(d.minLat), lng: Number(d.maxLng) }, { lat: Number(d.maxLat), lng: Number(d.maxLng) }, { lat: Number(d.maxLat), lng: Number(d.minLng) }, { lat: Number(d.minLat), lng: Number(d.minLng) }] : undefined}
              onPick={(p) => {
                if (corner === 0) set({ minLat: p.lat.toFixed(6), minLng: p.lng.toFixed(6), maxLat: "", maxLng: "" });
                else {
                  const lat = [Number(d.minLat), p.lat].sort((a, b) => a - b);
                  const lng = [Number(d.minLng), p.lng].sort((a, b) => a - b);
                  set({ minLat: lat[0].toFixed(6), maxLat: lat[1].toFixed(6), minLng: lng[0].toFixed(6), maxLng: lng[1].toFixed(6) });
                }
                setCorner(corner === 0 ? 1 : 0);
              }}
            />
          </div>
          <p className="mt-2 text-[12.5px] text-mute">{corner === 0 ? "Tap the map for the first corner." : "Now tap the opposite corner."}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(["minLat", "maxLat", "minLng", "maxLng"] as const).map((k) => <TextInput key={k} label={k} className="t-num !h-10 text-[13px]" value={d[k]} onChange={(e) => set({ [k]: e.target.value })} />)}
          </div>
        </div>
        <div className="space-y-4">
          <TextInput label="Zone name" value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="Lekki Phase 1" />
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="City" value={d.city} onChange={(e) => set({ city: e.target.value })} />
            <StateSelect value={d.state} onChange={(state) => set({ state })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <TextInput label="Flat delivery ₦" inputMode="numeric" className="t-num" value={d.deliveryFee} onChange={(e) => set({ deliveryFee: e.target.value.replace(/\D/g, "") })} />
            <TextInput label="Service ₦" inputMode="numeric" className="t-num" value={d.serviceFee} onChange={(e) => set({ serviceFee: e.target.value.replace(/\D/g, "") })} />
            <TextInput label="Min order ₦" inputMode="numeric" className="t-num" value={d.minimumOrder} onChange={(e) => set({ minimumOrder: e.target.value.replace(/\D/g, "") })} />
          </div>
          <p className="-mt-2 text-[12.5px] text-mute">Flat delivery is only for stores that aren’t on the map yet. Everyone else is charged by distance.</p>
          <Select label="Status" value={d.status} onChange={(e) => set({ status: e.target.value as ZoneDraft["status"] })}>
            <option value="active">Active</option>
            <option value="temporarily_unavailable">Temporarily unavailable</option>
            <option value="inactive">Inactive</option>
          </Select>
          {d.status !== "active" && <TextInput label="Message to customers" value={d.unavailableMessage} onChange={(e) => set({ unavailableMessage: e.target.value })} placeholder="Paused due to flooding. Back soon." />}
          {error && <Notice tone="error">{error}</Notice>}
        </div>
      </div>
    </Modal>
  );
}

const PRICE_FIELDS: { k: keyof DeliveryPricing; label: string }[] = [
  { k: "baseFee", label: "Starting fee ₦" },
  { k: "baseKm", label: "Covers the first (km)" },
  { k: "perKmFee", label: "Each extra km ₦" },
  { k: "maxKm", label: "Furthest delivery (km)" },
];

/** What delivery costs in one state, by distance from the store. */
function DeliveryPrices({ state }: { state: string }) {
  const { data, isError, refetch } = useGetDeliveryPricingQuery();
  const [save, { isLoading }] = useSaveDeliveryPricingMutation();
  const [draft, setDraft] = useState<Partial<Record<keyof DeliveryPricing, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  if (isError) return <Notice tone="error" className="mb-6">We couldn’t load {state}’s delivery fees. <button className="font-semibold underline" onClick={refetch}>Try again</button></Notice>;
  if (!data) return <div className="skel mb-6 h-44 rounded-[20px]" />;

  const saved = data.pricing.find((p) => p.state === state) ?? data.defaults;
  const text = (k: keyof DeliveryPricing) => draft[k] ?? String(saved[k]);
  const next = Object.fromEntries(PRICE_FIELDS.map(({ k }) => [k, text(k).trim() === "" ? NaN : Number(text(k))])) as unknown as DeliveryPricing;
  const problem = !PRICE_FIELDS.every(({ k }) => Number.isFinite(next[k])) ? "Fill in all four numbers." : next.maxKm <= 0 || next.maxKm < next.baseKm ? "The furthest delivery can’t be shorter than the distance the starting fee covers." : null;
  const changed = PRICE_FIELDS.some(({ k }) => next[k] !== saved[k]);
  const examples = problem ? [] : [...new Set([next.baseKm, 5, 10, 20, next.maxKm])].filter((km) => km >= next.baseKm && km <= next.maxKm).sort((a, b) => a - b);

  return (
    <form
      className="panel mb-6 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        if (problem) return;
        try {
          await save({ state, ...next }).unwrap();
          setDraft({});
          toast.success(`${state} delivery fees saved`, "New orders use them straight away.");
        } catch (err) {
          setError(normalizeApiError(err as never).message);
        }
      }}
    >
      <h2 className="text-[20px]">Delivery fee in {state}</h2>
      <p className="mt-1 text-[13.5px] text-mute">Customers pay by how far they are from the store. Riders’ pay follows, as a share of this fee.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-[repeat(4,1fr)_auto] lg:items-end">
        {PRICE_FIELDS.map(({ k, label }) => (
          <TextInput key={k} label={label} inputMode="decimal" className="t-num" value={text(k)} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value.replace(/[^\d.]/g, "") }))} />
        ))}
        <button className="btn btn-accent" disabled={!changed || !!problem || isLoading}>{isLoading ? <Spinner size={14} /> : "Save fees"}</button>
      </div>
      {problem ? <p className="mt-3 text-[13px] text-pepper">{problem}</p> : <p className="t-num mt-3 text-[13px] text-mute">{examples.map((km) => `${km} km: ${naira(feeForDistance(km, next))}`).join("  ·  ")}</p>}
      {error && <Notice tone="error" className="mt-3">{error}</Notice>}
    </form>
  );
}

export function ZonesView() {
  const { data = [], isLoading, isError, error, refetch } = useListZonesQuery();
  const [del, d] = useDeleteZoneMutation();
  const [tab, setTab] = useState("Lagos");
  const [edit, setEdit] = useState<{ zone: DeliveryZone | null } | null>(null);
  const [toDelete, setToDelete] = useState<DeliveryZone | null>(null);
  const toast = useToast();
  const states = [...new Set([...Object.keys(ZONE_STATES), ...data.map((z) => z.state)])];
  // Its last zone may have been moved or deleted.
  const state = states.includes(tab) ? tab : states[0];
  const zones = data.filter((z) => z.state === state);
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div>
      <AdminHeader title="Delivery zones" sub="What delivery costs, and where customers can order." actions={<button className="btn btn-accent" onClick={() => setEdit({ zone: null })}><Icon name="plus" size={16} /> New zone</button>} />
      <div className="mb-6 flex flex-wrap gap-2">
        {states.map((x) => (
          <button key={x} className="chip" data-active={x === state || undefined} aria-pressed={x === state} onClick={() => setTab(x)}>
            {x} {!isLoading && <span className="t-num opacity-60">{data.filter((z) => z.state === x).length}</span>}
          </button>
        ))}
      </div>
      <DeliveryPrices key={state} state={state} />
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-44 rounded-[20px]" />)}</div>
      ) : zones.length === 0 ? (
        <Empty icon="map" title={`No zones in ${state} yet`} body={`Customers in ${state} can’t order until there is one.`} action={<button className="btn btn-accent" onClick={() => setEdit({ zone: null })}>Draw the first zone</button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {zones.map((z) => (
            <article key={z.id} className={cn("ticket p-5", z.status !== "active" && "opacity-80")}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-[20px] font-bold">{z.name}</p>
                  <p className="text-[13px] text-mute">{[z.city, z.state].filter(Boolean).join(", ")}</p>
                </div>
                <Stamp status={z.status}>{z.status.replace(/_/g, " ")}</Stamp>
              </div>
              <div className="ticket-tear" />
              <div className="grid grid-cols-2 text-center">
                {[{ k: "Service", v: z.serviceFee }, { k: "Min order", v: z.minimumOrder }].map((x) => (
                  <div key={x.k}><p className="t-num text-[16px] font-semibold">{naira(Number(x.v))}</p><p className="text-[11.5px] text-mute">{x.k}</p></div>
                ))}
              </div>
              {z.unavailableMessage && z.status !== "active" && <p className="mt-3 text-[12.5px] italic text-mute">“{z.unavailableMessage}”</p>}
              <div className="mt-4 flex gap-2">
                <button className="btn btn-soft btn-sm flex-1" onClick={() => setEdit({ zone: z })}><Icon name="edit" size={14} /> Edit</button>
                <button className="btn btn-icon btn-sm btn-bare text-pepper" aria-label="Delete" onClick={() => setToDelete(z)}><Icon name="trash" size={15} /></button>
              </div>
            </article>
          ))}
        </div>
      )}
      {edit && <ZoneEditor zone={edit.zone} state={state} onSaved={setTab} onClose={() => setEdit(null)} />}
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        danger
        busy={d.isLoading}
        title={`Delete ${toDelete?.name}?`}
        body="Addresses inside it will show as not covered. Consider setting it inactive instead."
        confirmLabel="Delete zone"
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
    </div>
  );
}

/* ---------------------------------------------------------------- synonyms */

export function SynonymsView() {
  const { data = [], isLoading, isError, error, refetch } = useListSynonymsQuery();
  const [upsert, u] = useUpsertSynonymMutation();
  const [del] = useDeleteSynonymMutation();
  const [term, setTerm] = useState("");
  const [syns, setSyns] = useState("");
  const [q, setQ] = useState("");
  const toast = useToast();
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;
  const list = data.filter((s) => `${s.term} ${s.synonyms.join(" ")}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="max-w-4xl">
      <AdminHeader title="Search synonyms" sub="Teach search that ‘swallow’ means eba, amala and fufu." />
      <form
        className="panel mb-6 grid gap-3 p-5 sm:grid-cols-[200px_1fr_auto] sm:items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          const list = syns.split(",").map((s) => s.trim()).filter(Boolean);
          if (!term.trim() || !list.length) return;
          try {
            await upsert({ term: term.trim().toLowerCase(), synonyms: list }).unwrap();
            toast.success(`Saved “${term}”`);
            setTerm("");
            setSyns("");
          } catch (err) {
            toast.error("Couldn’t save", normalizeApiError(err as never).message);
          }
        }}
      >
        <TextInput label="Term" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="swallow" />
        <TextInput label="Also matches (comma separated)" value={syns} onChange={(e) => setSyns(e.target.value)} placeholder="eba, amala, fufu, pounded yam" />
        <button className="btn btn-accent" disabled={u.isLoading}>{u.isLoading ? <Spinner size={14} /> : "Save"}</button>
      </form>
      <div className="mb-4"><SearchBox value={q} onChange={setQ} placeholder="Filter" /></div>
      {isLoading ? (
        <div className="skel h-48 rounded-[20px]" />
      ) : list.length === 0 ? (
        <Empty compact icon="search" title="No synonyms" body="Add one above. Saving an existing term replaces its list." />
      ) : (
        <ul className="panel divide-y divide-[var(--line)]">
          {list.map((s) => (
            <li key={s.id} className="flex items-center gap-4 px-5 py-4">
              <button className="t-num w-40 shrink-0 text-left font-bold hover:text-[var(--accent)]" onClick={() => { setTerm(s.term); setSyns(s.synonyms.join(", ")); }}>{s.term}</button>
              <div className="flex flex-1 flex-wrap gap-1.5">{s.synonyms.map((x) => <span key={x} className="rounded-full bg-paper-2 px-2.5 py-0.5 text-[13px]">{x}</span>)}</div>
              <button
                className="btn btn-icon btn-sm btn-bare text-pepper"
                aria-label={`Delete ${s.term}`}
                onClick={async () => {
                  try {
                    await del(s.id).unwrap();
                  } catch (e) {
                    toast.error("Couldn’t delete", normalizeApiError(e as never).message);
                  }
                }}
              >
                <Icon name="trash" size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
