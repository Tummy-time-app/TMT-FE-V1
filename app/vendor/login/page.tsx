import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Vendor sign in" };

export default function VendorLoginPage() {
  return (
    <AuthShell variant="vendor">
      <Suspense>
        <LoginForm
          eyebrow="Vendor portal"
          heading="Back to the pass."
          subtext="Orders, menu, payouts — all in one place."
          signupHref="/vendor/signup"
          signupPrompt="New kitchen?"
          signupLabel="Register your business"
          allowPhone={false}
          googlePortal="vendor"
        />
      </Suspense>
    </AuthShell>
  );
}
