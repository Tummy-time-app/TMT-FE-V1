"use client";

import { RouteError } from "@/components/ds/RouteError";

export default function FoodsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} message="We couldn’t load the dishes." />;
}
