import type { Metadata } from "next";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { FavoritesView } from "@/components/discovery/FavoritesView";

export const metadata: Metadata = { title: "Saved" };

export default function FavoritesPage() {
  return (
    <CustomerShell>
      <FavoritesView />
    </CustomerShell>
  );
}
