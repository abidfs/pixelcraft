import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "../components/organisms/SiteFooter";
import SiteHeader from "../components/organisms/SiteHeader";
import { getToolPath, tools } from "../lib/tools";

export const metadata: Metadata = {
  title: "Private image tools",
  description:
    "Choose a browser-based image tool for editing, resizing, converting, and more. Your files stay on your device."
};

const categories = ["Essentials", "Creative", "Advanced"] as const;

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50 text-ink">
      <SiteHeader
        navigation={(
          <>
            <a href="#tools" className="transition hover:text-accent">Tools</a>
            <a href="#how-it-works" className="transition hover:text-accent">How it works</a>
            <Link href="/privacy" className="transition hover:text-accent">Privacy</Link>
            <Link href="/credits" className="transition hover:text-accent">Credits</Link>
          </>
        )}
        actions={(
          <span className="flex items-center gap-2 rounded-full bg-accent-light px-3 py-1.5 text-xs font-semibold text-accent">
            <span aria-hidden="true" className="relative flex h-2 w-2 rounded-full bg-emerald-600" />
            100% on-device
          </span>
        )}
      />

      <section className="mx-auto max-w-[1240px] px-5 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-14">
        <div className="mx-auto mb-10 max-w-3xl text-center sm:mb-14">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-white px-3 py-1.5 text-xs font-semibold text-accent shadow-sm">
            <span aria-hidden="true">✳</span> YOUR IMAGES NEVER LEAVE YOUR DEVICE
          </div>
          <h1 className="text-3xl font-semibold tracking-[-.045em] sm:text-[52px] sm:leading-[1.08]">
            Good images. <span className="text-accent">No upload.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-lg sm:leading-7">
            Pick a tool for the job. Make your edits in the browser, then save the result right to your device.
          </p>
        </div>

        <section id="tools" aria-labelledby="tools-heading" className="scroll-mt-24">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.16em] text-accent">The toolkit</p>
              <h2 id="tools-heading" className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Find the right tool</h2>
            </div>
            <p className="text-sm text-slate-500">Free to use · processed on your device</p>
          </div>

          <div className="space-y-9">
            {categories.map((category) => (
              <section key={category} aria-labelledby={`category-${category.toLowerCase()}`}>
                <h3 id={`category-${category.toLowerCase()}`} className="mb-3 text-xs font-bold uppercase tracking-[.14em] text-slate-500">
                  {category}
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {tools.filter((tool) => tool.category === category).map((tool) => (
                    tool.available ? (
                      <Link
                        key={tool.id}
                        href={getToolPath(tool.id)}
                        className="group flex min-h-36 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-light text-lg font-semibold text-accent">
                            {tool.icon}
                          </span>
                          <span className="text-lg text-slate-300 transition group-hover:text-accent" aria-hidden="true">↗</span>
                        </div>
                        <h4 className="mt-4 text-base font-semibold text-ink">{tool.name}</h4>
                        <p className="mt-1 text-sm leading-5 text-slate-500">{tool.short}</p>
                      </Link>
                    ) : (
                      <article
                        key={tool.id}
                        aria-label={`${tool.name}, coming soon`}
                        className="flex min-h-36 flex-col rounded-2xl border border-dashed border-slate-200 bg-slate-100/70 p-5 text-slate-500"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-lg font-semibold text-slate-400">
                            {tool.icon}
                          </span>
                          <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                            Coming soon
                          </span>
                        </div>
                        <h4 className="mt-4 text-base font-semibold text-slate-600">{tool.name}</h4>
                        <p className="mt-1 text-sm leading-5">{tool.short}</p>
                      </article>
                    )
                  ))}
                </div>
              </section>
            ))}
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="how-it-works-heading" className="mt-14 scroll-mt-24 border-t border-slate-200 pt-8">
          <h2 id="how-it-works-heading" className="text-lg font-bold text-ink">How it works</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              ["01", "Choose a tool", "Pick the image task that fits what you need."],
              ["02", "Add your images", "Drop in one file or batch-process a few together."],
              ["03", "Save your result", "Your browser does the work. Save the finished file."]
            ].map(([number, title, detail]) => (
              <div key={number} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <span className="text-xs font-bold tracking-wide text-accent">{number}</span>
                <div>
                  <h3 className="text-sm font-semibold text-ink">{title}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50/70 px-4 py-3 text-center text-xs leading-5 text-emerald-900">
            <strong>Private by design.</strong> Image files are processed in your browser and are not uploaded to Pixelcraft.{" "}
            <Link href="/privacy" className="font-semibold underline underline-offset-2">Read the privacy details</Link>.
          </p>
        </section>
      </section>
      <SiteFooter />
    </main>
  );
}
