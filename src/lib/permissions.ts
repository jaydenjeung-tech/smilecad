import type { UserRole } from "./types";

export function canCreateOrders(role: UserRole): boolean {
  return role === "us_lab" || role === "admin";
}

export function canManageProduction(role: UserRole): boolean {
  return role === "smilecad" || role === "admin";
}

export function roleLabel(role: UserRole): string {
  if (role === "us_lab") return "US Lab";
  if (role === "admin") return "Admin";
  return "Manufacturer";
}
