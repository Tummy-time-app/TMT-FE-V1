import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { ProfileView } from "@/components/profile/ProfileView";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <CustomerShell>
      <ProfileView />
    </CustomerShell>
  );
}
