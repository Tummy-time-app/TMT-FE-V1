"use client";

import { useRef, useState } from "react";
import { useRequestSignedUploadMutation, type MediaFolder } from "@/features/vendor/vendorOpsApi";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "./Icon";
import { Spinner } from "./Feedback";

/**
 * Image picker that uploads through the media service's signed URL
 * (POST /api/v1/vendor/restaurants/media/signed-upload), with a paste-a-URL
 * fallback when uploads aren't configured.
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

  const upload = async (file: File) => {
    setError(null);
    if (file.size > 5 * 1024 * 1024) return setError("Keep images under 5 MB.");
    setBusy(true);
    try {
      const s = await sign({ folder, contentType: file.type, sizeBytes: file.size }).unwrap();
      if (!s.success || !s.uploadUrl || !s.publicUrl) throw new Error(s.error ?? "Uploads aren’t set up yet. Paste an image link instead.");
      let res: Response;
      if (s.fields) {
        const fd = new FormData();
        Object.entries(s.fields).forEach(([k, v]) => fd.append(k, v));
        fd.append("file", file);
        res = await fetch(s.uploadUrl, { method: s.method ?? "POST", body: fd });
      } else {
        res = await fetch(s.uploadUrl, { method: s.method ?? "PUT", headers: { "Content-Type": file.type, ...(s.headers ?? {}) }, body: file });
      }
      if (!res.ok) throw new Error(`Upload failed (${res.status}).`);
      onChange(s.publicUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : normalizeApiError(e as never).message);
      setManual(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="field">
      <span className="field-label">
        <span>{label}</span>
        <button type="button" className="text-[12px] font-semibold text-mute hover:text-ink" onClick={() => setManual((m) => !m)}>
          {manual ? "Upload instead" : "Paste a link"}
        </button>
      </span>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className={cn("group relative grid w-full place-items-center overflow-hidden rounded-[16px] border-2 border-dashed border-paper-3 bg-paper text-mute transition-colors hover:border-ink", aspect)}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-[13px]"><Icon name="upload" size={22} /> PNG, JPG or WebP · up to 5 MB</span>
        )}
        {busy && <span className="absolute inset-0 grid place-items-center bg-paper/70"><Spinner size={22} /></span>}
        {value && !busy && <span className="absolute bottom-2 right-2 rounded-full bg-ink/80 px-3 py-1 text-[12px] font-semibold text-paper opacity-0 transition-opacity group-hover:opacity-100">Replace</span>}
      </button>
      {manual && <input className="input mt-2" placeholder="https://…" value={value} onChange={(e) => onChange(e.target.value)} />}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}
