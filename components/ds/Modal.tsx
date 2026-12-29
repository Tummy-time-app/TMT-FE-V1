"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils/cn";
import { Icon } from "./Icon";

/**
 * Centered dialog on desktop, bottom sheet on mobile. Esc / backdrop
 * closes; focus moves into the panel and scroll is locked while open.
 */
export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  size = "md",
  side = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  eyebrow?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  /** Slide in from the right as a drawer instead of centering. */
  side?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Callers pass a new onClose on every render. Read it through a ref so the
  // effect below runs only on opening, and doesn't pull focus back while typing.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => {
      const el = panelRef.current?.querySelector<HTMLElement>("input, textarea, select, button:not([data-close])");
      (el ?? panelRef.current)?.focus();
    }, 40);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const width = { sm: "sm:max-w-md", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-4xl" }[size];

  return createPortal(
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 bg-ink/45 backdrop-blur-[3px]"
        style={{ animation: "fade .25s ease both" }}
        onClick={onClose}
      />
      <div
        className={cn(
          "pointer-events-none absolute inset-0 flex",
          side ? "justify-end" : "items-end justify-center sm:items-center sm:p-6",
        )}
      >
        <div
          ref={panelRef}
          tabIndex={-1}
          className={cn(
            "pointer-events-auto relative flex max-h-[92dvh] w-full flex-col bg-chalk shadow-[var(--shadow-3)] outline-none",
            side
              ? "h-full max-h-none max-w-xl"
              : cn("rounded-t-[28px] sm:rounded-[28px]", width),
          )}
          style={{
            animation: side
              ? "slide-in-right .45s var(--ease-out-expo) both"
              : "sheet-up .5s var(--ease-out-expo) both",
          }}
        >
          {(title || eyebrow) && (
            <header className="flex items-start justify-between gap-4 px-6 pb-2 pt-6 sm:px-7">
              <div>
                {eyebrow && <p className="t-eyebrow mb-1.5">{eyebrow}</p>}
                {title && <h2 className="text-[26px]">{title}</h2>}
              </div>
              <button data-close onClick={onClose} className="btn btn-soft btn-sm btn-icon -mr-1 shrink-0" aria-label="Close">
                <Icon name="close" size={16} />
              </button>
            </header>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 sm:px-7">{children}</div>
          {footer && <footer className="flex flex-wrap justify-end gap-2 border-t hairline px-6 py-4 sm:px-7">{footer}</footer>}
        </div>
      </div>
      <style>{`
        @keyframes sheet-up { from { transform: translateY(40px); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes slide-in-right { from { transform: translateX(40px); opacity: 0 } to { transform: none; opacity: 1 } }
      `}</style>
    </div>,
    document.body,
  );
}

/** Small confirm dialog for destructive or irreversible actions. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel = "Confirm",
  danger = false,
  busy = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  body?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  children?: ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className={cn("btn", danger ? "btn-accent" : "btn-primary")} style={danger ? { background: "var(--color-pepper)", color: "#fff" } : undefined} onClick={onConfirm} disabled={busy}>
            {busy ? "Working…" : confirmLabel}
          </button>
        </>
      }
    >
      {body && <div className="text-[15px] text-ink-3">{body}</div>}
      {children}
    </Modal>
  );
}
