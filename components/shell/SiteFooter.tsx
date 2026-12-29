import Link from "next/link";
import { Logo } from "@/components/ds/Layout";
import { Icon } from "@/components/ds/Icon";

const COLS = [
  {
    title: "Eat",
    links: [
      ["Food near you", "/foods"],
      ["Kitchens", "/vendors/restaurants"],
      ["Shops", "/vendors/shops"],
      ["Local markets", "/vendors/markets"],
      ["Personal shopper (soon)", "/personal-shopper"],
      ["Offers", "/offers"],
    ],
  },
  {
    title: "Earn",
    links: [
      ["Sell on TummyTime", "/business"],
      ["Vendor sign up", "/vendor/signup"],
      ["Ride with us", "/riders"],
      ["Rider sign up", "/rider/signup"],
      ["Careers", "/careers"],
    ],
  },
  {
    title: "Company",
    links: [
      ["About", "/about"],
      ["Journal", "/blog"],
      ["Help centre", "/help"],
      ["Contact", "/contact"],
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="relative mt-24 overflow-hidden bg-ink text-paper">
      <div className="grain absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto max-w-[1320px] px-4 pb-10 pt-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <Logo mono className="text-paper" />
            <p className="t-serif mt-6 max-w-sm text-[34px] leading-[1.05] text-paper/90">
              Hot food, fresh market runs and the little things, right on time.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {["App Store", "Google Play"].map((s) => (
                <span key={s} className="inline-flex items-center gap-2 rounded-full border border-paper/20 px-4 py-2 text-[13px] text-paper/80">
                  <Icon name="device" size={15} /> {s} (soon)
                </span>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLS.map((c) => (
              <div key={c.title}>
                <p className="t-eyebrow !text-paper/40">{c.title}</p>
                <ul className="mt-4 space-y-2.5">
                  {c.links.map(([label, href]) => (
                    <li key={href}>
                      <Link href={href} className="text-[14.5px] text-paper/80 transition-colors hover:text-paper">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-16 select-none overflow-hidden">
          <p className="t-display whitespace-nowrap text-[clamp(64px,17vw,260px)] text-paper/[0.06]" aria-hidden>
            tummytime
          </p>
        </div>

        <div className="mt-2 flex flex-col gap-4 border-t border-paper/10 pt-6 text-[12.5px] text-paper/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} TummyTime Technologies Ltd. Made in Nigeria.</p>
          <div className="flex flex-wrap gap-5">
            <span className="t-num">Open daily 08:00 – 22:00 WAT</span>
            <Link href="/help" className="hover:text-paper">Terms</Link>
            <Link href="/help" className="hover:text-paper">Privacy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
