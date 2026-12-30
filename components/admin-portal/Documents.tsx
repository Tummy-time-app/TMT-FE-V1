"use client";

import { useState } from "react";
import { isPrivatePhoto } from "@/features/media/mediaApi";
import { Icon } from "@/components/ds/Icon";
import { KV } from "@/components/ds/Layout";
import { Modal } from "@/components/ds/Modal";
import { PrivatePhoto } from "@/components/ds/PrivatePhoto";

const LABELS: Record<string, string> = {
  idType: "ID type",
  idNumber: "ID number",
  idImage: "Photo of the ID",
  selfie: "Selfie",
  govId: "Owner’s government ID",
  regDoc: "CAC registration",
  businessId: "CAC / RC number",
};

const CARD = "panel lift flex items-center gap-2 p-3 text-left text-[13px] font-semibold";

/** What a store or rider sent with their application: details as text, photos as buttons. */
export function Documents({ docs }: { docs?: Record<string, unknown> | null }) {
  const [open, setOpen] = useState<{ label: string; photo: string } | null>(null);
  const all = Object.entries(docs ?? {})
    .filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== "")
    .map(([k, value]) => ({ label: LABELS[k] ?? k.replace(/([A-Z])/g, " $1").toLowerCase(), value }));
  if (all.length === 0) return null;
  const isLink = (v: string) => /^https?:\/\//i.test(v);
  const files = all.filter((d) => isPrivatePhoto(d.value) || isLink(d.value));
  const text = all.filter((d) => !files.includes(d));

  return (
    <div>
      <p className="field-label mb-2">Documents</p>
      {text.length > 0 && <div className="mb-3 space-y-2">{text.map((d) => <KV key={d.label} k={d.label} v={d.value} />)}</div>}
      <div className="grid grid-cols-2 gap-2">
        {files.map((d) =>
          isPrivatePhoto(d.value) ? (
            <button key={d.label} type="button" className={CARD} onClick={() => setOpen({ label: d.label, photo: d.value })}>
              <Icon name="doc" size={16} /> {d.label} <Icon name="eye" size={14} className="ml-auto" />
            </button>
          ) : (
            <a key={d.label} href={d.value} target="_blank" rel="noreferrer" className={CARD}>
              <Icon name="doc" size={16} /> {d.label} <Icon name="arrowUpRight" size={13} className="ml-auto" />
            </a>
          ),
        )}
      </div>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.label} size="xl">
        <div className="grid min-h-48 place-items-center">
          {open && <PrivatePhoto key={open.photo} photo={open.photo} alt={open.label} className="max-h-[70dvh] max-w-full rounded-[14px]" />}
        </div>
      </Modal>
    </div>
  );
}
