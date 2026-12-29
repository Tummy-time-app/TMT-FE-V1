import type { UserRole } from "./types";

/** Admins with full access can use every portal. Narrower admin roles are blocked by the backend. */
export function canUseAllPortals(role: UserRole | null | undefined): boolean {
  return role === "admin" || role === "super_admin";
}

export const PORTALS = [
  { href: "/admin", label: "Admin console", icon: "shield" },
  { href: "/vendor", label: "Vendor portal", icon: "store" },
  { href: "/rider", label: "Rider portal", icon: "bike" },
] as const;

/**
 * Where a role lands after login when there's no `?redirect=` to honor.
 * Wired into LoginForm.tsx.
 */
export function defaultRouteForRole(role: UserRole): string {
  switch (role) {
    case "restaurant_owner":
    case "vendor_owner":
    case "vendor_manager":
    case "vendor_kitchen":
    case "vendor_accountant":
      return "/vendor";
    case "admin":
    case "super_admin":
    case "operations":
    case "finance":
    case "customer_support":
    case "vendor_management":
    case "rider_management":
    case "marketing":
      return "/admin";
    case "rider":
      return "/rider";
    default:
      return "/";
  }
}
