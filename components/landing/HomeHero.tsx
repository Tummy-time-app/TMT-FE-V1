"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useCheckCoverageMutation, useGetHomeFeedQuery, type CoverageResult } from "@/features/discovery/discoveryApi";
import { useProfile } from "@/lib/ProfileContext";
import { Icon } from "@/components/ds/Icon";
import { Spinner } from "@/components/ds/Feedback";
import { CoverageVerdict } from "@/components/discovery/CoverageVerdict";
import { openSearch } from "@/components/search/CommandPalette";

export function HomeHero() {
  const { profile } = useProfile();
  const { data: feed } = useGetHomeFeedQuery(
    profile.address.lat && profile.address.lng ? { lat: profile.address.lat, lng: profile.address.lng } : undefined,
  );
  const [city, setCity] = useState("");
  const [check, { isLoading }] = useCheckCoverageMutation();
  const [verdict, setVerdict] = useState<CoverageResult | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const hours = feed?.operatingHours;
  const open = hours?.acceptingOrders ?? null;

  const runCity = async () => {
    if (!city.trim()) return;
    try {
      setCoords(null);
      setVerdict(await check({ city: city.trim() }).unwrap());
    } catch {
      setVerdict(null);
    }
  };

  const useGps = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        setLocating(false);
        const c = { lat: p.coords.latitude, lng: p.coords.longitude };
        setCoords(c);
        try {
          setVerdict(await check({ latitude: c.lat, longitude: c.lng }).unwrap());
        } catch {
          setVerdict(null);
        }
      },
      () => setLocating(false),
      { timeout: 10000 },
    );
  };

  return (
    <section className="relative overflow-hidden lg:flex lg:flex-1 lg:items-center">
      <div className="mx-auto grid w-full max-w-[1320px] gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:py-12 short:py-6">
        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-2" style={{ animation: "rise .7s var(--ease-out-expo) both" }}>
            {open === null ? null : open ? (
              <span className="stamp stamp-dot stamp-live text-leaf-bright">Kitchens open · last order 21:30</span>
            ) : (
              <span className="stamp stamp-dot text-pepper">Closed · back {hours?.nextOpeningTime}</span>
            )}
            {feed?.zone && <span className="stamp text-ink">{feed.zone.name}</span>}
          </div>

          <h1 className="t-display mt-6 text-[clamp(46px,7.2vw,108px)] short:mt-2 short:text-[clamp(44px,5.6vw,84px)]" style={{ animation: "rise .9s var(--ease-out-expo) 80ms both" }}>
            Fastest Delivery
            <br />
            &amp; <span className="t-serif font-normal tracking-[-0.03em] text-pepper">Easy Pickup</span>
          </h1>

          <p className="mt-6 max-w-[520px] text-[17px] leading-relaxed text-ink-3 short:mt-4 short:text-[16px]" style={{ animation: "rise .9s var(--ease-out-expo) 160ms both" }}>
            Order food from restaurants, shops, and local markets — delivered fast or ready for easy pickup.
          </p>

          <div className="mt-8 max-w-[560px] short:mt-6" style={{ animation: "rise .9s var(--ease-out-expo) 240ms both" }}>
            <div className="flex items-center gap-2 rounded-full border border-[var(--hair-strong)] bg-chalk p-1.5 shadow-[var(--shadow-2)] focus-within:border-ink">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-pepper text-white">
                <Icon name="pin" size={18} strokeWidth={2.2} />
              </span>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && runCity()}
                placeholder="Which city? e.g. Owerri"
                className="h-11 min-w-0 flex-1 bg-transparent text-[15.5px] outline-none placeholder:text-mute-2"
                aria-label="Your city"
              />
              <button onClick={useGps} className="btn btn-ghost btn-sm btn-icon hidden sm:inline-flex" aria-label="Use my location" title="Use my location">
                {locating ? <Spinner size={15} /> : <Icon name="navigation" size={15} />}
              </button>
              <button onClick={runCity} disabled={isLoading || !city.trim()} className="btn btn-primary">
                {isLoading ? <Spinner size={16} /> : "Check"}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 pl-2 text-[13px] text-mute">
              <span>Do we deliver to you?</span>
              <button onClick={() => openSearch()} className="t-link font-semibold text-ink">
                or just search a dish <span className="kbd ml-1">/</span>
              </button>
            </div>
            {verdict && (
              <div className="mt-4">
                <CoverageVerdict result={verdict} address={city || (coords ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : "")} lat={coords?.lat} lng={coords?.lng} />
              </div>
            )}
          </div>

          <div className="mt-10 flex items-center gap-6 short:mt-6" style={{ animation: "rise .9s var(--ease-out-expo) 320ms both" }}>
            <Link href="/foods" className="btn btn-accent btn-lg">
              Order now <Icon name="arrowRight" size={18} />
            </Link>
            <Link href="/vendors/restaurants" className="group inline-flex items-center gap-2 text-[15px] font-semibold">
              Browse kitchens
              <Icon name="arrowUpRight" size={16} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>

        </div>

        {/* Visual: three plates orbiting the pepper disc. Plates cluster inside the disc around the chilli; positions are % of the disc. */}
        <div className="relative min-h-[460px] lg:min-h-[560px] short:min-h-[440px] short:scale-[.8]" aria-hidden>
          <div className="absolute right-[-2%] top-[2%] size-[min(620px,120vw)]">
            <div className="absolute inset-0 rounded-full bg-pepper" style={{ animation: "rise 1.1s var(--ease-out-expo) both" }}>
              <div className="grain absolute inset-0 rounded-full" />
              <svg viewBox="0 0 200 200" className="absolute inset-0 size-full animate-[spin_40s_linear_infinite]">
                <defs>
                  <path id="ring" d="M100,100 m-82,0 a82,82 0 1,1 164,0 a82,82 0 1,1 -164,0" />
                </defs>
                <text fill="#fff" fontSize="7.2" letterSpacing="3.2" fontFamily="var(--font-mono)" opacity=".8">
                  <textPath href="#ring">JOLLOF • SUYA • EGUSI • ASUN • ZOBO • PUFF-PUFF • AMALA • NKWOBI • </textPath>
                </text>
              </svg>
            </div>

            <div className="absolute left-[54%] top-[52%] w-[18%] -translate-x-1/2 -translate-y-1/2 rotate-12" style={{ animation: "rise 1.1s var(--ease-out-expo) 420ms both" }}>
              <Image src="/images/chilli.png" alt="" width={260} height={260} className="drop-shadow-[0_20px_20px_rgba(21,17,14,.3)]" />
            </div>

            {/* Jollof — upper left */}
            <div className="absolute left-[27%] top-[31%] w-[42%] -translate-x-1/2 -translate-y-1/2" style={{ animation: "rise 1.1s var(--ease-out-expo) 150ms both" }}>
              <Image src="/images/jollof.png" alt="" width={451} height={553} priority className="drop-shadow-[0_30px_30px_rgba(21,17,14,.35)]" />
            </div>

            {/* Burger — upper right; a transparent cut-out, so no plate needed */}
            <div className="absolute left-[76%] top-[38%] w-[36%] -translate-x-1/2 -translate-y-1/2" style={{ animation: "rise 1.1s var(--ease-out-expo) 230ms both" }}>
              <Image src="/images/hamburger-1.png" alt="" width={864} height={1152} className="drop-shadow-[0_30px_30px_rgba(21,17,14,.35)]" />
            </div>

            {/* Fried rice — bottom */}
            <div className="absolute left-[43%] top-[78%] w-[38%] -translate-x-1/2 -translate-y-1/2" style={{ animation: "rise 1.1s var(--ease-out-expo) 310ms both" }}>
              <Image src="/images/friedrice.png" alt="" width={500} height={500} className="drop-shadow-[0_30px_30px_rgba(21,17,14,.35)]" />
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}
