import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ds/Layout";
import { Icon } from "@/components/ds/Icon";

type Variant = "customer" | "vendor" | "rider" | "admin";

const COPY: Record<Variant, { kicker: string; line1: string; line2: string; body: string; img?: string; bg: string; accent: string }> = {
  customer: {
    kicker: "Everything you need",
    line1: "Fastest Delivery",
    line2: "& Easy Pickup",
    body: "Order food from restaurants, shops, and local markets — delivered fast or ready for easy pickup.",
    img: "/images/hamburger-1.png",
    bg: "bg-pepper",
    accent: "text-palm",
  },
  vendor: {
    kicker: "For kitchens & shops",
    line1: "Run the pass",
    line2: "from your phone.",
    body: "Accept orders, flip busy mode, update prices in bulk and see exactly what lands in your account.",
    img: "/images/hamburger-1.png",
    bg: "bg-palm",
    accent: "text-pepper-deep",
  },
  rider: {
    kicker: "For riders",
    line1: "Your bike.",
    line2: "Your hours.",
    body: "Go online when it suits you, see every trip's earnings, and get paid on a schedule you can plan around.",
    bg: "bg-leaf",
    accent: "text-palm",
  },
  admin: {
    kicker: "Staff only",
    line1: "Mission",
    line2: "control.",
    body: "Every sensitive action is permission-checked, two-factor protected and written to an append-only audit trail.",
    bg: "bg-ink",
    accent: "text-sky",
  },
};

export function AuthShell({ children, variant = "customer" }: { children: ReactNode; variant?: Variant }) {
  const c = COPY[variant];
  const dark = variant !== "vendor";
  return (
    <div
      className="page-enter grid min-h-dvh lg:grid-cols-[1.05fr_1fr]"
      data-accent={variant === "customer" ? undefined : variant}
    >
      <aside className={`grain relative hidden overflow-hidden p-10 lg:flex lg:flex-col ${c.bg} ${dark ? "text-paper" : "text-ink"}`}>
        <Link href="/" className="relative z-10 w-fit">
          <Logo mono />
        </Link>
        <div className="relative z-10 mt-auto max-w-lg">
          <p className="t-eyebrow !text-current opacity-60">{c.kicker}</p>
          <h2 className="t-display mt-4 text-[clamp(64px,7vw,112px)]">
            {c.line1}
            <br />
            <span className={`t-serif font-normal ${c.accent}`}>{c.line2}</span>
          </h2>
          <p className="mt-6 max-w-md text-[16.5px] opacity-80">{c.body}</p>
          <div className="mt-10 flex items-center gap-5 text-[13px] opacity-70">
            <span className="flex items-center gap-2"><Icon name="shield" size={16} /> Encrypted sessions</span>
            <span className="flex items-center gap-2"><Icon name="clock" size={16} /> 08:00–22:00 WAT</span>
          </div>
        </div>
        {c.img ? (
          <Image src={c.img} alt="" width={640} height={640} priority className="pointer-events-none absolute -right-24 -top-4 w-[92%] rotate-[-8deg] drop-shadow-[0_50px_50px_rgba(0,0,0,.35)]" />
        ) : (
          <svg viewBox="0 0 200 200" className="absolute -right-24 -top-24 w-[70%] animate-spin-slow opacity-20" aria-hidden>
            <circle cx="100" cy="100" r="90" fill="none" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 5" />
            <circle cx="100" cy="100" r="66" fill="none" stroke="currentColor" strokeWidth="0.6" />
            <circle cx="100" cy="100" r="40" fill="none" stroke="currentColor" strokeWidth="0.6" strokeDasharray="1 3" />
          </svg>
        )}
      </aside>
      <main className="relative flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between lg:justify-end">
          <Link href="/" className="lg:hidden">
            <Logo />
          </Link>
          <Link href="/help" className="text-[13px] font-semibold text-mute hover:text-ink">
            Need help?
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10" style={{ animation: "rise .7s var(--ease-out-expo) both" }}>
          {children}
        </div>
        <p className="text-center text-[12px] text-mute">
          By continuing you agree to TummyTime’s <Link href="/help" className="t-link">Terms</Link> and{" "}
          <Link href="/help" className="t-link">Privacy Policy</Link>.
        </p>
      </main>
    </div>
  );
}

export function AuthHeading({ eyebrow, title, sub }: { eyebrow?: string; title: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-8">
      {eyebrow && <p className="t-eyebrow mb-3">{eyebrow}</p>}
      <h1 className="text-[40px] leading-[0.98] sm:text-[46px]">{title}</h1>
      {sub && <p className="mt-3 text-[15px] text-mute">{sub}</p>}
    </div>
  );
}
