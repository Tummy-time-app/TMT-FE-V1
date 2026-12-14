"use client";

import { useState } from "react";
import type { ReviewDecision } from "@/features/admin/governanceApi";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Spinner } from "@/components/ds/Feedback";
import { Notice } from "@/components/ds/Form";

const DECISIONS: { v: ReviewDecision; label: string; icon: IconName; tone: string }[] = [
  { v: "approved", label: "Approve", icon: "check", tone: "border-leaf bg-leaf text-paper" },
  { v: "requires_correction", label: "Request changes", icon: "edit", tone: "border-palm bg-palm text-ink" },
  { v: "under_review", label: "Mark under review", icon: "eye", tone: "border-ink bg-ink text-paper" },
  { v: "rejected", label: "Reject", icon: "close", tone: "border-pepper bg-pepper text-paper" },
  { v: "suspended", label: "Suspend", icon: "lock", tone: "border-pepper bg-pepper text-paper" },
];

/** Decision + reason + per-field correction notes, for vendor and rider onboarding. */
export function OnboardingReview({ fields, onSubmit }: { fields: string[]; onSubmit: (d: { status: ReviewDecision; reason: string; correctionNotes: Record<string, string> | null }) => Promise<void> }) {
  const [status, setStatus] = useState<ReviewDecision>("approved");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cleanNotes = Object.fromEntries(Object.entries(notes).filter(([, v]) => v.trim()));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {DECISIONS.map((d) => (
          <button key={d.v} onClick={() => setStatus(d.v)} className={cn("flex items-center gap-2 rounded-[12px] border px-3 py-2.5 text-[13.5px] font-semibold transition-all", status === d.v ? d.tone : "hairline bg-chalk hover:border-ink")}>
            <Icon name={d.icon} size={15} /> {d.label}
          </button>
        ))}
      </div>
      {status === "requires_correction" && (
        <div className="space-y-2 rounded-[14px] bg-paper p-3">
          <p className="text-[12.5px] font-semibold text-mute">What needs fixing? (shown to the applicant)</p>
          {fields.map((f) => (
            <div key={f} className="flex items-center gap-2">
              <span className="w-32 shrink-0 text-[13px] capitalize">{f.replace(/([A-Z])/g, " $1")}</span>
              <input className="input !h-9 text-[13.5px]" value={notes[f] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [f]: e.target.value }))} placeholder="Leave empty if fine" />
            </div>
          ))}
        </div>
      )}
      <textarea className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (recorded in the audit log)" />
      {error && <Notice tone="error">{error}</Notice>}
      <button
        className="btn btn-accent btn-block"
        disabled={busy || reason.trim().length < 3 || (status === "requires_correction" && !Object.keys(cleanNotes).length)}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await onSubmit({ status, reason: reason.trim(), correctionNotes: status === "requires_correction" ? cleanNotes : null });
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Spinner size={16} /> : "Submit decision"}
      </button>
    </div>
  );
}
