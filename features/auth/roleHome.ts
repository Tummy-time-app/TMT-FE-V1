import type { User, UserRole } from "./types";

type RoleHolder = Pick<User, "role" | "roles"> | null | undefined;

/** Whether the account has any of these roles. */
export function hasRole(user: RoleHolder, wanted: readonly UserRole[]): boolean {
  return !!user && (user.roles ?? [user.role]).some((r) => wanted.includes(r));
}

/** Admin and store staff accounts can't add roles; the backend enforces the same rule. */
export function canAddRoles(user: RoleHolder): boolean {
  return hasRole(user, ["customer", "rider", "vendor_owner", "restaurant_owner"]);
}

/** Admins with full access can use every portal. Narrower admin roles are blocked by the backend. */
export function canUseAllPortals(role: UserRole | null | undefined): boolean {
  return role === "admin" || role === "super_admin";
}

export const PORTALS = [
  { href: "/admin", label: "Admin console", icon: "shield" },
  { href: "/vendor", label: "Vendor portal", icon: "store" },
  { href: "/rider", label: "Rider portal", icon: "bike" },
] as const;

/** The portals this account can open from the menus. */
export function portalsFor(user: RoleHolder): (typeof PORTALS)[number][] {
  if (!user) return [];
  if (canUseAllPortals(user.role)) return [...PORTALS];
  const homes = (user.roles ?? [user.role]).map(defaultRouteForRole);
  return PORTALS.filter((p) => homes.includes(p.href));
}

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
