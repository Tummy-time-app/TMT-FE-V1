"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

type Tone = "default" | "success" | "error";
interface ToastItem {
  id: number;
  title: string;
  body?: string;
  tone: Tone;
  leaving?: boolean;
}

interface ToastApi {
  show: (title: string, opts?: { body?: string; tone?: Tone }) => void;
  success: (title: string, body?: string) => void;
  error: (title: string, body?: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TONE_ICON: Record<Tone, IconName> = { default: "info", success: "check", error: "alert" };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 260);
  }, []);

  const show = useCallback<ToastApi["show"]>(
    (title, opts) => {
      const id = ++seq.current;
      setItems((prev) => [...prev.slice(-3), { id, title, body: opts?.body, tone: opts?.tone ?? "default" }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (title, body) => show(title, { body, tone: "success" }),
      error: (title, body) => show(title, { body, tone: "error" }),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl bg-ink px-4 py-3.5 text-paper shadow-[var(--shadow-3)]"
            style={{
              animation: t.leaving ? "fade .25s reverse both" : "rise .5s var(--ease-out-expo) both",
            }}
          >
            <span
              className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${
                t.tone === "success" ? "bg-leaf-bright" : t.tone === "error" ? "bg-pepper" : "bg-ink-3"
              }`}
            >
              <Icon name={TONE_ICON[t.tone]} size={14} strokeWidth={2.4} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold leading-snug">{t.title}</p>
              {t.body && <p className="mt-0.5 text-[13px] leading-snug text-paper/65">{t.body}</p>}
            </div>
            <button onClick={() => dismiss(t.id)} className="text-paper/50 hover:text-paper" aria-label="Dismiss">
              <Icon name="close" size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
