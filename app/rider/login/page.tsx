import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Rider sign in" };

export default function RiderLoginPage() {
  return (
    <AuthShell variant="rider">
      <Suspense>
        <LoginForm
          eyebrow="Rider app"
          heading="Ready to ride?"
          subtext="Go online, take trips, watch the naira stack up."
          signupHref="/rider/signup"
          signupPrompt="Not riding with us yet?"
          signupLabel="Become a rider"
          allowPhone={false}
          googlePortal="rider"
        />
      </Suspense>
    </AuthShell>
  );
}
