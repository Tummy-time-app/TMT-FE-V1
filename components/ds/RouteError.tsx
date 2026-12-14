"use client";

import Link from "next/link";
import { Icon } from "./Icon";

/** Error boundary body for route segments. */
export function RouteError({ error, reset, message }: { error: Error & { digest?: string }; reset: () => void; message?: string }) {
  return (
    <div className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-6 py-16 text-center">
      <div>
        <span className="stamp mx-auto rotate-[-4deg] text-pepper">Kitchen mishap</span>
        <h1 className="t-display mt-6 text-[clamp(40px,7vw,72px)]">That didn’t cook right.</h1>
        <p className="mt-3 text-[15.5px] text-mute">{message ?? "Something went wrong on this page."} Try again, or head back home.</p>
        {error.digest && <p className="t-num mt-2 text-[12px] text-mute-2">ref {error.digest}</p>}
        <div className="mt-8 flex justify-center gap-2">
          <button className="btn btn-primary" onClick={reset}><Icon name="refresh" size={16} /> Try again</button>
          <Link href="/" className="btn btn-ghost">Home</Link>
        </div>
      </div>
    </div>
  );
}
