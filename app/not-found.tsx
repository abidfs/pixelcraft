import Link from "next/link";
import SiteHeader from "../components/organisms/SiteHeader";
import SiteFooter from "../components/organisms/SiteFooter";

export default function NotFoundPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-ink">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8">
        <p className="text-sm font-bold uppercase tracking-[.16em] text-accent">404 · Page not found</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">We couldn’t find that page.</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Head back to the image tools or visit Help / FAQs for feature guides.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Browse image tools
        </Link>
      </div>
      <SiteFooter />
    </main>
  );
}
