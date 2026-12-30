"use client";

import { useEffect, useRef, useState } from "react";
import { isPrivatePhoto, useRequestSignedUploadMutation, type MediaFolder } from "@/features/media/mediaApi";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "./Icon";
import { Spinner } from "./Feedback";
import { PrivatePhoto } from "./PrivatePhoto";
import { shrinkPhoto } from "@/lib/shrinkPhoto";

const FAILED = "That photo didn’t upload. Check your connection and try again.";

/**
 * Image picker that sends the photo straight to storage with a signed upload.
 * Store photos can also be a pasted link. ID documents can't: they are kept
 * private, and `value` is then a reference rather than a link.
 */
export function ImageField({
  label,
  value,
  onChange,
  folder,
  aspect = "aspect-[16/9]",
  hint,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: MediaFolder;
  aspect?: string;
  hint?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [sign] = useRequestSignedUploadMutation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const isPrivate = folder === "verification-docs";
  // The photo just uploaded, shown from this device.
  const [local, setLocal] = useState<{ value: string; src: string } | null>(null);
  useEffect(() => () => { if (local) URL.revokeObjectURL(local.src); }, [local]);

  const upload = async (picked: File) => {
    setError(null);
    setBusy(true);
    try {
      const file = await shrinkPhoto(picked);
      if (file.size > 5 * 1024 * 1024) return setError("That photo is over 5 MB. Please choose a smaller one.");
      const s = await sign({ folder, contentType: file.type, sizeBytes: file.size }).unwrap();
      if (!s.success || !s.uploadUrl || !s.publicUrl) return setError(s.error ?? FAILED);
      let res: Response;
      if (s.fields) {
        const fd = new FormData();
        Object.entries(s.fields).forEach(([k, v]) => fd.append(k, v));
        fd.append("file", file);
        res = await fetch(s.uploadUrl, { method: s.method ?? "POST", body: fd });
      } else {
        res = await fetch(s.uploadUrl, { method: s.method ?? "PUT", headers: { "Content-Type": file.type, ...(s.headers ?? {}) }, body: file });
      }
      if (!res.ok) return setError(FAILED);
      if (isPrivate) setLocal({ value: s.publicUrl, src: URL.createObjectURL(file) });
      onChange(s.publicUrl);
    } catch (e) {
      setError(e instanceof Error ? FAILED : normalizeApiError(e as never).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="field">
      <span className="field-label">
        <span>{label}</span>
        {isPrivate ? (
          <span className="flex items-center gap-1 text-[12px] font-normal text-mute"><Icon name="shield" size={13} /> Private</span>
        ) : (
          <button type="button" className="text-[12px] font-semibold text-mute hover:text-ink" onClick={() => setManual((m) => !m)}>
            {manual ? "Upload instead" : "Paste a link"}
          </button>
        )}
      </span>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = ""; // so the same photo can be tried again
        if (file) upload(file);
      }} />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={busy}
        aria-label={`${value ? "Replace" : "Upload"}: ${label}`}
        className={cn("group relative grid w-full place-items-center overflow-hidden rounded-[16px] border-2 border-dashed border-paper-3 bg-paper text-mute transition-colors hover:border-ink", aspect)}
      >
        {value && isPrivatePhoto(value) && local?.value !== value ? (
          <PrivatePhoto photo={value} className="absolute inset-0 size-full object-cover" />
        ) : value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={local?.value === value ? local.src : value} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-[13px]"><Icon name="upload" size={22} /> PNG, JPG or WebP</span>
        )}
        {busy && <span className="absolute inset-0 grid place-items-center bg-paper/70"><Spinner size={22} /></span>}
        {value && !busy && <span className="absolute bottom-2 right-2 rounded-full bg-ink/80 px-3 py-1 text-[12px] font-semibold text-paper opacity-0 transition-opacity group-hover:opacity-100">Replace</span>}
      </button>
      {manual && <input className="input mt-2" placeholder="https://…" value={value} onChange={(e) => onChange(e.target.value)} />}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}
