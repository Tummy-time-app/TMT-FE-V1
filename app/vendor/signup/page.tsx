import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Sell on TummyTime" };

export default function VendorSignupPage() {
  return (
    <AuthShell variant="vendor">
      <RegisterForm
        role="restaurant_owner"
        redirectTo="/vendor"
        eyebrow="Vendor sign up"
        heading="Open your doors."
        sub="Create your owner account. Store setup, KYC and payouts come next."
        loginHref="/vendor/login"
      />
    </AuthShell>
  );
}
