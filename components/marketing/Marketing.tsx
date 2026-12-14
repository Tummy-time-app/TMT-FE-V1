import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ds/Icon";
import { HelpSearch } from "./HelpSearch";

/* ------------------------------------------------------------- primitives */

function Hero({ eyebrow, title, children, tone = "paper" }: { eyebrow: string; title: ReactNode; children?: ReactNode; tone?: "paper" | "ink" }) {
  return (
    <header className={tone === "ink" ? "grain relative overflow-hidden rounded-[32px] bg-ink px-7 py-16 text-paper sm:px-14 sm:py-24" : "pb-4 pt-6"}>
      <div className="mx-auto max-w-[1320px]">
        <p className={`t-eyebrow ${tone === "ink" ? "!text-paper/50" : ""}`}>{eyebrow}</p>
        <h1 className="t-display mt-3 max-w-5xl text-[clamp(52px,9vw,140px)]">{title}</h1>
        {children && <div className={`mt-6 max-w-2xl text-[17px] leading-relaxed ${tone === "ink" ? "text-paper/70" : "text-mute"}`}>{children}</div>}
      </div>
    </header>
  );
}

function Numbered({ items }: { items: { title: string; body: string; icon?: IconName }[] }) {
  return (
    <ol className="grid border-t hairline sm:grid-cols-2 lg:grid-cols-4">
      {items.map((it, i) => (
        <li key={it.title} className="border-b hairline py-8 pr-6 sm:[&:nth-child(odd)]:border-r lg:border-r lg:pl-6 lg:first:pl-0 lg:last:border-r-0">
          <div className="flex items-center justify-between">
            <span className="t-num text-[13px] text-mute">{String(i + 1).padStart(2, "0")}</span>
            {it.icon && <Icon name={it.icon} size={20} className="text-pepper" />}
          </div>
          <h3 className="mt-8 text-[24px]">{it.title}</h3>
          <p className="mt-2 text-[15px] text-mute">{it.body}</p>
        </li>
      ))}
    </ol>
  );
}

function Band({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`mt-24 ${className}`}>{children}</section>;
}

function CTA({ title, body, primary, secondary }: { title: ReactNode; body: string; primary: { href: string; label: string }; secondary?: { href: string; label: string } }) {
  return (
    <section className="grain relative mt-24 overflow-hidden rounded-[32px] bg-pepper p-8 text-paper sm:p-14">
      <h2 className="t-display max-w-3xl text-[clamp(36px,5vw,72px)]">{title}</h2>
      <p className="mt-4 max-w-xl text-[16px] text-paper/80">{body}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={primary.href} className="btn btn-lg bg-paper text-ink hover:bg-chalk">{primary.label} <Icon name="arrowRight" size={18} /></Link>
        {secondary && <Link href={secondary.href} className="btn btn-lg border border-paper/40 text-paper hover:bg-paper/10">{secondary.label}</Link>}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ about */

export function AboutView() {
  return (
    <>
      <Hero eyebrow="About TummyTime" title={<>Your street, <span className="t-serif text-pepper">delivered.</span></>}>
        TummyTime connects people with the restaurants, stores, market stalls and riders around them, and gives every one of those
        businesses the tools to sell online without giving up what makes them local.
      </Hero>
      <Band>
        <h2 className="mb-8 text-[clamp(28px,4vw,48px)]">One app, four ways in.</h2>
        <Numbered
          items={[
            { icon: "utensils", title: "Food", body: "Order from kitchens across every cuisine, delivered hot." },
            { icon: "basket", title: "Groceries", body: "Daily essentials and fresh market produce near you." },
            { icon: "store", title: "Shops", body: "The corner shop, the pharmacy, the thing you forgot." },
            { icon: "bag", title: "Personal shopper", body: "Send a list. Someone shops it and brings it over." },
          ]}
        />
      </Band>
      <Band className="grid gap-12 lg:grid-cols-[1fr_1.2fr]">
        <h2 className="t-display text-[clamp(40px,5vw,72px)]">Why we <span className="t-serif">built it</span>.</h2>
        <div className="space-y-5 text-[17px] leading-relaxed text-ink/80">
          <p>Ordering from the businesses around you shouldn’t mean a dozen phone calls, a bank transfer and a guess about when it’ll arrive.</p>
          <p>Every order on TummyTime supports a local business. We built the platform so vendors can run their kitchen or shop, manage stock and see their money, and so riders can work on their own schedule and see what every trip pays.</p>
        </div>
      </Band>
      <Band>
        <h2 className="mb-8 text-[clamp(28px,4vw,48px)]">What we care about</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { t: "Local first", b: "We’d rather help ten businesses on your street thrive than chase scale for its own sake.", c: "bg-leaf text-paper" },
            { t: "Fair by default", b: "Vendors and riders should know exactly what they’re earning. No surprises.", c: "bg-ink text-paper" },
            { t: "Built to last", b: "We’re building for the long run, one reliable delivery at a time.", c: "bg-palm text-ink" },
          ].map((v) => (
            <div key={v.t} className={`grain relative overflow-hidden rounded-[26px] p-8 ${v.c}`}>
              <h3 className="font-display text-[30px] font-bold">{v.t}</h3>
              <p className="mt-3 text-[15.5px] opacity-80">{v.b}</p>
            </div>
          ))}
        </div>
      </Band>
      <CTA title="Hungry yet?" body="Find what’s open near you right now." primary={{ href: "/vendors/restaurants", label: "Browse kitchens" }} secondary={{ href: "/business", label: "Sell or ride with us" }} />
    </>
  );
}

/* --------------------------------------------------------------- business */

export function BusinessView() {
  return (
    <>
      <Hero tone="ink" eyebrow="TummyTime for Business" title={<>Grow with <span className="t-serif text-palm">TummyTime.</span></>}>
        Run a store or want to deliver? There’s a place for you on the platform.
      </Hero>
      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        {[
          {
            accent: "vendor",
            icon: "store" as IconName,
            title: "Sell on TummyTime",
            body: "Bring your restaurant, grocery, market stall or shop to customers across your city.",
            points: ["Store and menu set up in minutes", "Orders, stock and promotions in one dashboard", "Earnings and settlements as you go", "Verified bank payouts"],
            cta: { href: "/vendor/signup", label: "Register your business" },
            login: "/vendor/login",
          },
          {
            accent: "rider",
            icon: "bike" as IconName,
            title: "Ride for TummyTime",
            body: "Deliver orders in your area and get paid for every trip.",
            points: ["Work on your own schedule", "Get paired with nearby orders", "See earnings after every delivery", "Bike, car, or on foot"],
            cta: { href: "/rider/signup", label: "Become a rider" },
            login: "/rider/login",
          },
        ].map((p) => (
          <article key={p.title} data-accent={p.accent} className="ticket flex flex-col p-8 sm:p-10">
            <span className="grid size-14 place-items-center rounded-[18px] bg-[var(--accent)] text-[var(--accent-ink)]"><Icon name={p.icon} size={26} /></span>
            <h2 className="t-display mt-8 text-[clamp(36px,4vw,56px)]">{p.title}</h2>
            <p className="mt-3 text-[16px] text-mute">{p.body}</p>
            <div className="ticket-tear" />
            <ul className="space-y-3">
              {p.points.map((pt) => (
                <li key={pt} className="flex items-center gap-3 text-[15px]"><Icon name="check" size={17} className="text-[var(--accent)]" strokeWidth={2.4} /> {pt}</li>
              ))}
            </ul>
            <div className="mt-auto flex flex-wrap items-center gap-4 pt-10">
              <Link href={p.cta.href} className="btn btn-accent btn-lg">{p.cta.label} <Icon name="arrowRight" size={18} /></Link>
              <Link href={p.login} className="t-link text-[14px]">Already registered? Sign in</Link>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- careers */

export function CareersView() {
  return (
    <>
      <Hero eyebrow="Careers" title={<>Help build <span className="t-serif text-pepper">TummyTime.</span></>}>
        We’re a small team working on food, groceries, local shops and the delivery network that connects them.
      </Hero>
      <Band>
        <h2 className="mb-8 text-[clamp(28px,4vw,48px)]">Where we’re building</h2>
        <Numbered
          items={[
            { icon: "store", title: "Vendor success", body: "Help restaurants and shops get the most out of TummyTime." },
            { icon: "bike", title: "Rider operations", body: "Keep deliveries fast, reliable and fair for riders." },
            { icon: "layers", title: "Engineering", body: "Build the platform vendors, riders and customers run on." },
            { icon: "help", title: "Customer support", body: "Be there when an order or a store needs a hand." },
          ]}
        />
      </Band>
      <Band>
        <div className="panel flex flex-wrap items-center justify-between gap-6 p-8">
          <div>
            <p className="t-eyebrow">Open roles</p>
            <p className="mt-2 font-display text-[26px] font-bold">Nothing listed right now.</p>
            <p className="mt-1 text-mute">Roles will be posted here as they open. Want to earn with us today?</p>
          </div>
          <Link href="/business" className="btn btn-primary">TummyTime for Business</Link>
        </div>
      </Band>
    </>
  );
}

/* ------------------------------------------------------------------- blog */

const POSTS = [
  { tag: "Product", title: "Groceries, shops and personal shopper are here", body: "TummyTime is now more than food delivery: order groceries, support a local shop, or send a personal shopper, all from one app." },
  { tag: "Vendors", title: "Setting up your store now takes minutes, not days", body: "A guided setup walks vendors from sign-up to a live storefront (menu, categories and stock) without leaving the app." },
  { tag: "Behind the build", title: "Why we’re building block by block", body: "How we’re rolling out vendor tools in phases: orders and menus first, promotions and analytics next." },
];

export function BlogView() {
  const [lead, ...rest] = POSTS;
  return (
    <>
      <Hero eyebrow="Journal" title={<>Notes from <span className="t-serif text-pepper">the kitchen.</span></>}>
        Product updates, vendor stories, and what we’re building next. By the TummyTime team.
      </Hero>
      <Band className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <article className="grain relative flex min-h-[420px] flex-col justify-end overflow-hidden rounded-[32px] bg-ink p-8 text-paper sm:p-12">
          <span className="stamp mb-auto self-start text-palm">{lead.tag}</span>
          <h2 className="t-display text-[clamp(36px,4.5vw,64px)]">{lead.title}</h2>
          <p className="mt-4 max-w-xl text-[16px] text-paper/70">{lead.body}</p>
        </article>
        <div className="grid gap-6">
          {rest.map((p) => (
            <article key={p.title} className="ticket p-7">
              <p className="t-eyebrow">{p.tag}</p>
              <h3 className="mt-3 text-[26px] leading-tight">{p.title}</h3>
              <p className="mt-2 text-[15px] text-mute">{p.body}</p>
            </article>
          ))}
        </div>
      </Band>
    </>
  );
}

/* ---------------------------------------------------------------- contact */

export function ContactView() {
  const routes: { icon: IconName; title: string; body: string; href: string; cta: string }[] = [
    { icon: "receipt", title: "A problem with an order", body: "Track it, cancel it, or see what happened. Every order has its own page.", href: "/orders", cta: "Your orders" },
    { icon: "help", title: "General questions", body: "Payments, refunds, rewards, delivery areas. Most answers are a search away.", href: "/help", cta: "Help centre" },
    { icon: "store", title: "Partner with us", body: "Register a store or sign up to ride.", href: "/business", cta: "TummyTime for Business" },
  ];
  return (
    <>
      <Hero eyebrow="Contact" title={<>Talk to <span className="t-serif text-pepper">us.</span></>}>
        Most questions have a faster answer below than a message would.
      </Hero>
      <Band className="grid gap-4 md:grid-cols-3">
        {routes.map((r) => (
          <Link key={r.href} href={r.href} className="ticket lift group flex flex-col p-7">
            <Icon name={r.icon} size={24} className="text-pepper" />
            <h2 className="mt-8 text-[26px]">{r.title}</h2>
            <p className="mt-2 flex-1 text-[15px] text-mute">{r.body}</p>
            <span className="mt-6 inline-flex items-center gap-1.5 font-semibold">{r.cta} <Icon name="arrowRight" size={16} className="transition-transform group-hover:translate-x-1" /></span>
          </Link>
        ))}
      </Band>
      <p className="mt-10 text-[14px] text-mute">A support inbox and live chat aren’t connected in this build yet.</p>
    </>
  );
}

/* ------------------------------------------------------------------- help */

export const FAQS: { cat: string; q: string; a: string }[] = [
  { cat: "Orders", q: "How do I track my order?", a: "Open Orders from your account menu and pick the order. You’ll see live status, your rider and a handover PIN." },
  { cat: "Orders", q: "Can I cancel an order?", a: "Yes, until the kitchen starts preparing it. Open the order and tap Cancel. Wallet payments are refunded automatically." },
  { cat: "Orders", q: "What’s the handover PIN?", a: "A 4-digit code on your order page. Give it to the rider at the door so we know it reached the right person." },
  { cat: "Delivery", q: "How do I change my delivery address?", a: "Use “Deliver to” in the header, or manage saved addresses under Account → Addresses. We check coverage as soon as you drop a pin." },
  { cat: "Delivery", q: "Do you deliver to my area?", a: "Drop a pin in the Deliver-to sheet. If we’re not there yet you can join the waitlist and we’ll tell you when we arrive." },
  { cat: "Payments", q: "Which payment methods can I use?", a: "Pay from your TummyTime wallet or pay on delivery. Pick at checkout." },
  { cat: "Payments", q: "How do refunds work?", a: "Refunds for cancelled or declined orders go back to your wallet straight away." },
  { cat: "Rewards", q: "How does cashback work?", a: "Every delivered order earns cashback into your wallet: ₦2 for every ₦500 spent, minimum ₦2." },
  { cat: "Rewards", q: "What are loyalty points worth?", a: "100 points = ₦10 of wallet credit. You earn 20 points per delivered order and 1 point per ₦100 on top-ups of ₦8,000 or more." },
  { cat: "Rewards", q: "How do I get free delivery?", a: "Every 3 delivered orders earns a free-delivery credit." },
  { cat: "Account", q: "How do I sign out other devices?", a: "Account → Sign-in & security lists every device you’re signed in on. Sign out any of them, or all at once." },
  { cat: "Account", q: "How do I delete my account?", a: "Account → Privacy & data → Delete account. It can’t be undone." },
];

export function HelpCentreView() {
  return (
    <>
      <Hero eyebrow="Help centre" title={<>How can we <span className="t-serif text-pepper">help?</span></>} />
      <HelpSearch faqs={FAQS} />
    </>
  );
}
