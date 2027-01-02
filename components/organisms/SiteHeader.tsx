import Link from "next/link";
import type { ReactNode } from "react";
import ThemeToggle from "../molecules/ThemeToggle";

export default function SiteHeader({
  faqHref = "/faq",
  navigation,
  actions
}: {
  faqHref?: string;
  navigation?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex min-h-[68px] w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-5 py-3 sm:flex-nowrap sm:px-8 sm:py-0">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Pixelcraft home">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-lg font-bold text-white">p</span>
          <span className="text-[17px] font-bold tracking-tight text-ink">pixelcraft<span className="text-accent">.</span></span>
        </Link>
        {navigation && (
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex" aria-label="Main navigation">
            {navigation}
          </nav>
        )}
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
          <ThemeToggle />
          {actions}
          <Link
            href={faqHref}
            className="whitespace-nowrap rounded-md px-2 py-1.5 text-sm font-semibold text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            Help / FAQs
          </Link>
        </div>
      </div>
    </header>
  );
}
