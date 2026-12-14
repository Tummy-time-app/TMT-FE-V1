import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerShell } from "@/components/shell/CustomerShell";
import { SearchView } from "@/components/search/SearchView";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage() {
  return (
    <CustomerShell>
      <Suspense fallback={null}>
        <SearchView />
      </Suspense>
    </CustomerShell>
  );
}
