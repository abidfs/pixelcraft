import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 px-5 py-5 text-xs text-slate-500 sm:flex-row sm:px-8">
        <span>© 2026 Pixelcraft. Made for your pixels, and your privacy.</span>
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-medium">
          <Link href="/" className="hover:text-accent">Home</Link>
          <Link href="/privacy" className="hover:text-accent">Privacy</Link>
          <Link href="/credits" className="hover:text-accent">Credits</Link>
          <Link href="/faq" className="hover:text-accent">Help / FAQs</Link>
        </nav>
      </div>
    </footer>
  );
}
