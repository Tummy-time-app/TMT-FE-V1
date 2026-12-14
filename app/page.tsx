import { Suspense } from "react";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { SiteFooter } from "@/components/shell/SiteFooter";
import { VerifiedBanner } from "@/components/landing/VerifiedBanner";
import { HomeHero } from "@/components/landing/HomeHero";
import { OrderJourney } from "@/components/landing/OrderJourney";
import { EarnSplit, LiveFeed, Marquee, RewardsStrip, ServiceTiles } from "@/components/landing/HomeSections";

export default function Home() {
  return (
    <>
      <SiteHeader tone="transparent" />
      <Suspense>
        <VerifiedBanner />
      </Suspense>
      <main className="page-enter">
        {/* Desktop: hero + ticker together fill the first screen below the header (40px strip + 76px island). */}
        <div className="lg:flex lg:min-h-[calc(100svh-116px)] lg:flex-col">
          <HomeHero />
          <Marquee />
        </div>
        <OrderJourney />
        <LiveFeed />
        <ServiceTiles />
        <RewardsStrip />
        <EarnSplit />
      </main>
      <SiteFooter />
    </>
  );
}
