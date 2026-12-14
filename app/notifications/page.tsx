import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { NotificationsView } from "@/components/notifications/NotificationsView";

export const metadata: Metadata = { title: "Updates" };

export default function NotificationsPage() {
  return (
    <CustomerShell width="narrow">
      <NotificationsView />
    </CustomerShell>
  );
}
