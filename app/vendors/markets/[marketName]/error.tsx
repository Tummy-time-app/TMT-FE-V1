"use client";

import { RouteError } from "@/components/ds/RouteError";

export default function MarketDetailError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} message="We hit an unexpected error loading this market." />;
}
