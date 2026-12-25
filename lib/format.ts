/** Display formatters shared across every surface. */

const nairaFmt = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });
const nairaFmt2 = new Intl.NumberFormat("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function naira(value: number | string | null | undefined, opts: { decimals?: boolean } = {}): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "₦0";
  const sign = n < 0 ? "−" : "";
  return `${sign}₦${(opts.decimals ? nairaFmt2 : nairaFmt).format(Math.abs(n))}`;
}

/** For amounts the customer actually pays: shows kobo when there are any. */
export function nairaExact(value: number | string | null | undefined): string {
  return naira(value, { decimals: !Number.isInteger(Number(value ?? 0)) });
}

export function compactNaira(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  if (Math.abs(n) >= 1_000_000) return `₦${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (Math.abs(n) >= 1_000) return `₦${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return naira(n);
}

export function num(value: number | string | null | undefined): string {
  return new Intl.NumberFormat("en-NG").format(Number(value ?? 0));
}

export function dateShort(value: string | number | Date | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export function dateTime(value: string | number | Date | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export function timeOnly(value: string | number | Date | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });
}

export function relativeTime(value: string | number | Date | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value).getTime();
  if (Number.isNaN(d)) return "-";
  const diff = (Date.now() - d) / 1000;
  const abs = Math.abs(diff);
  const fmt = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (abs < 45) return "just now";
  if (abs < 3600) return fmt.format(-Math.round(diff / 60), "minute");
  if (abs < 86400) return fmt.format(-Math.round(diff / 3600), "hour");
  if (abs < 86400 * 7) return fmt.format(-Math.round(diff / 86400), "day");
  return dateShort(value);
}

export function initials(name: string | null | undefined): string {
  if (!name) return "TT";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "TT";
}

export function shortId(id: string | null | undefined): string {
  if (!id) return "-";
  return `#${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

export function titleCase(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}


/** Stable device id for session-aware endpoints (deviceId / x-device-id). */
export function deviceIdentity(): { deviceId: string; deviceName: string } {
  if (typeof window === "undefined") return { deviceId: "server", deviceName: "Server" };
  let id = "";
  try {
    id = window.localStorage.getItem("tt_device_id") ?? "";
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem("tt_device_id", id);
    }
  } catch {
    id = "ephemeral";
  }
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "macOS" : /Win/.test(ua) ? "Windows" : "Linux";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return { deviceId: id, deviceName: `${browser} on ${os}` };
}
