import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** Customer-facing chrome: sticky header, content column, ink footer. */
export function CustomerShell({
  children,
  className,
  width = "wide",
  footer = true,
}: {
  children: ReactNode;
  className?: string;
  width?: "narrow" | "medium" | "wide" | "full";
  footer?: boolean;
}) {
  const w = { narrow: "max-w-[760px]", medium: "max-w-[1080px]", wide: "max-w-[1320px]", full: "max-w-none" }[width];
  return (
    <>
      <SiteHeader />
      <main className={cn("page-enter mx-auto min-h-[70vh] px-4 pb-10 pt-8 sm:px-6 sm:pt-12", w, className)}>{children}</main>
      {footer && <SiteFooter />}
    </>
  );
}
