import type { Metadata } from "next";
import Link from "next/link";
import { getToolFaqPath } from "../../lib/tool-faqs";
import { tools } from "../../lib/tools";
import SiteHeader from "../../components/organisms/SiteHeader";
import SiteFooter from "../../components/organisms/SiteFooter";
import ToolFaqSection from "../../components/organisms/ToolFaqSection";

export const metadata: Metadata = {
  title: "FAQs & how-to guides",
  description:
    "Find practical answers and step-by-step guides for Pixelcraft's available image tools. Process images privately in your browser.",
  openGraph: {
    title: "FAQs & how-to guides | Pixelcraft",
    description:
      "Practical answers and step-by-step guides for Pixelcraft's available image tools.",
    type: "website"
  }
};

const activeTools = tools.filter((tool) => tool.available);

export default function FaqPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-ink">
      <SiteHeader
        navigation={<Link href="/" className="transition hover:text-accent">Home</Link>}
      />

      <div className="mx-auto max-w-[960px] px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-10 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-accent">Pixelcraft help</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">FAQs &amp; how-to guides</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
            Practical steps for each available tool. Choose a guide below, or jump straight to the feature you are using.
          </p>
          <nav aria-label="FAQ feature sections" className="mt-5 flex flex-wrap gap-2">
            {activeTools.map((tool) => (
              <a
                key={tool.id}
                href={getToolFaqPath(tool.id)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-accent/40 hover:text-accent"
              >
                {tool.name}
              </a>
            ))}
          </nav>
        </div>

        <div className="space-y-5">
          {activeTools.map((tool) => <ToolFaqSection key={tool.id} tool={tool} showToolLink />)}
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
