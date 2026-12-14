"use client";

import {
  forwardRef,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "./Icon";

interface FieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  aside?: ReactNode;
  className?: string;
  children: (id: string) => ReactNode;
}

/** Label + control + hint/error, wired with a shared id for a11y. */
export function Field({ label, hint, error, aside, className, children }: FieldProps) {
  const id = useId();
  return (
    <div className={cn("field", className)}>
      {label && (
        <label htmlFor={id} className="field-label">
          <span>{label}</span>
          {aside}
        </label>
      )}
      {children(id)}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  icon?: IconName;
  aside?: ReactNode;
  wrapperClassName?: string;
};

export const TextInput = forwardRef<HTMLInputElement, InputProps>(function TextInput(
  { label, hint, error, icon, aside, wrapperClassName, className, ...rest },
  ref,
) {
  return (
    <Field label={label} hint={hint} error={error} aside={aside} className={wrapperClassName}>
      {(id) => (
        <div className="input-group">
          {icon && (
            <span className="input-adorn">
              <Icon name={icon} size={18} />
            </span>
          )}
          <input ref={ref} id={id} aria-invalid={!!error || undefined} className={cn("input", className)} {...rest} />
        </div>
      )}
    </Field>
  );
});

export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputProps, "type">>(function PasswordInput(
  { label, hint, error, aside, wrapperClassName, className, ...rest },
  ref,
) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} hint={hint} error={error} aside={aside} className={wrapperClassName}>
      {(id) => (
        <div className="input-group">
          <span className="input-adorn">
            <Icon name="lock" size={18} />
          </span>
          <input
            ref={ref}
            id={id}
            type={show ? "text" : "password"}
            aria-invalid={!!error || undefined}
            className={cn("input pr-12", className)}
            {...rest}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-3 grid size-8 place-items-center rounded-full text-mute hover:bg-paper-2 hover:text-ink"
            aria-label={show ? "Hide password" : "Show password"}
          >
            <Icon name={show ? "eyeOff" : "eye"} size={17} />
          </button>
        </div>
      )}
    </Field>
  );
});

export const TextArea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: ReactNode; hint?: ReactNode; error?: string | null; wrapperClassName?: string }
>(function TextArea({ label, hint, error, wrapperClassName, className, ...rest }, ref) {
  return (
    <Field label={label} hint={hint} error={error} className={wrapperClassName}>
      {(id) => <textarea ref={ref} id={id} aria-invalid={!!error || undefined} className={cn("input", className)} {...rest} />}
    </Field>
  );
});

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & { label?: ReactNode; hint?: ReactNode; error?: string | null; wrapperClassName?: string }
>(function Select({ label, hint, error, wrapperClassName, className, children, ...rest }, ref) {
  return (
    <Field label={label} hint={hint} error={error} className={wrapperClassName}>
      {(id) => (
        <select ref={ref} id={id} aria-invalid={!!error || undefined} className={cn("input", className)} {...rest}>
          {children}
        </select>
      )}
    </Field>
  );
});

/** Six separate boxes for a one-time code; supports paste and backspace travel. */
export function OtpInput({
  value,
  onChange,
  length = 6,
  autoFocus = true,
  invalid = false,
}: {
  value: string;
  onChange: (v: string) => void;
  length?: number;
  autoFocus?: boolean;
  invalid?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  const setAt = (i: number, d: string) => {
    const next = (value.slice(0, i) + d + value.slice(i + 1)).replace(/\D/g, "").slice(0, length);
    onChange(next);
  };

  return (
    <div className="flex gap-2 sm:gap-2.5" onPaste={(e) => {
      const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
      if (text) {
        e.preventDefault();
        onChange(text);
        refs.current[Math.min(text.length, length - 1)]?.focus();
      }
    }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          autoFocus={autoFocus && i === 0}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          value={d}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={invalid || undefined}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(-1);
            if (!v) return;
            setAt(i, v);
            refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              if (d) setAt(i, "");
              else if (i > 0) {
                onChange(value.slice(0, i - 1) + value.slice(i));
                refs.current[i - 1]?.focus();
              }
            } else if (e.key === "ArrowLeft") refs.current[i - 1]?.focus();
            else if (e.key === "ArrowRight") refs.current[i + 1]?.focus();
          }}
          className={cn(
            "t-num h-14 w-full min-w-0 rounded-[12px] border bg-chalk text-center text-[24px] font-semibold transition-all sm:h-16 sm:text-[28px]",
            "border-[var(--hair-strong)] focus:border-ink focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_18%,transparent)] focus:outline-none",
            d && "border-ink",
            invalid && "border-pepper",
          )}
        />
      ))}
    </div>
  );
}

/** Inline banner for form-level errors and notices. */
export function Notice({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: "info" | "error" | "success" | "warn";
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const styles = {
    info: "bg-sky-soft text-[#1b3b86]",
    error: "bg-pepper-soft text-pepper-deep",
    success: "bg-leaf-soft text-leaf",
    warn: "bg-palm-soft text-[#7a4f00]",
  }[tone];
  const icon: IconName = { info: "info", error: "alert", success: "check", warn: "alert" }[tone] as IconName;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex items-start gap-3 rounded-[14px] px-4 py-3", styles, className)}>
      <Icon name={icon} size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 text-[14px] leading-snug">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5 opacity-85")}>{children}</div>}
      </div>
      {action}
    </div>
  );
}
