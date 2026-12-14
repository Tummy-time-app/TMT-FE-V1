import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Become a rider" };

export default function RiderSignupPage() {
  return (
    <AuthShell variant="rider">
      <RegisterForm
        role="rider"
        redirectTo="/rider/onboarding"
        eyebrow="Rider sign up"
        heading="Let’s get you rolling."
        sub="Create your account, then add your vehicle, ID and bank details."
        loginHref="/rider/login"
      />
    </AuthShell>
  );
}
