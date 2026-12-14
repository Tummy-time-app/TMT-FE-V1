"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Spinner } from "@/components/ds/Feedback";
import { Modal } from "@/components/ds/Modal";
import { Notice } from "@/components/ds/Form";
import { Pagination } from "@/components/ds/Layout";

export function AdminHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="t-display text-[clamp(32px,4vw,48px)]">{title}</h1>
        {sub && <p className="mt-1 text-mute">{sub}</p>}
      </div>
      {actions}
    </div>
  );
}

export function TablePanel({ loading, children, footer }: { loading?: boolean; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="panel overflow-hidden">
      <div className="overflow-x-auto p-2">{loading ? <div className="space-y-2 p-3">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skel h-11" />)}</div> : children}</div>
      {footer && <div className="border-t hairline px-4 py-3">{footer}</div>}
    </div>
  );
}

export function Pager({ page, totalPages, total, onChange }: { page: number; totalPages: number; total: number; onChange: (p: number) => void }) {
  return (
    <div className="flex items-center justify-between text-[13px] text-mute">
      <span className="t-num">{total.toLocaleString()} total</span>
      {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onChange={onChange} />}
    </div>
  );
}

/**
 * Every privileged action asks why. The reason is stored in the audit
 * trail server-side, so the dialog refuses to submit without one.
 */
export function ReasonDialog({
  open,
  onClose,
  title,
  body,
  confirmLabel,
  danger,
  minLength = 5,
  onConfirm,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  minLength?: number;
  onConfirm: (reason: string) => Promise<void>;
  children?: ReactNode;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      open={open}
      onClose={() => { setReason(""); setError(null); onClose(); }}
      size="sm"
      eyebrow="Recorded in the audit log"
      title={title}
      footer={
        <button
          className={cn("btn btn-block", danger ? "btn-danger" : "btn-accent")}
          disabled={reason.trim().length < minLength || busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await onConfirm(reason.trim());
              setReason("");
            } catch (e) {
              setError(e instanceof Error ? e.message : String(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? <Spinner size={16} /> : confirmLabel}
        </button>
      }
    >
      <div className="space-y-4">
        {body && <div className="text-[14.5px] text-mute">{body}</div>}
        {children}
        <div className="field">
          <label className="field-label">Reason</label>
          <textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ticket number, what you checked, why" autoFocus />
          <p className="field-hint">At least {minLength} characters.</p>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
      </div>
    </Modal>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="input-group w-full sm:w-72">
      <span className="input-adorn"><Icon name="search" size={16} /></span>
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}
