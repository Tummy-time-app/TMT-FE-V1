import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { AdminLoginFlow } from "@/components/auth/AdminLoginFlow";

export const metadata: Metadata = { title: "Staff sign in" };

/** Admin accounts are never self-service: password → TOTP (enrol on first login). */
export default function AdminLoginPage() {
  return (
    <AuthShell variant="admin">
      <AdminLoginFlow />
    </AuthShell>
  );
}
