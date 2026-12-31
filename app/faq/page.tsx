import type { Metadata } from "next";
import Link from "next/link";
import { getToolFaqPath, toolFaqs } from "../../lib/tool-faqs";
import { tools } from "../../lib/tools";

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

const activeToolFaqs = tools
  .filter((tool) => tool.available)
  .map((tool) => {
    const faqs = toolFaqs[tool.id];
    if (!faqs) {
      throw new Error(`FAQ content is missing for available tool "${tool.id}".`);
    }
    return { tool, faqs };
  });

export default function FaqPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-ink">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1080px] items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Pixelcraft home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-lg font-bold text-white">p</span>
            <span className="text-[17px] font-bold tracking-tight">pixelcraft<span className="text-accent">.</span></span>
          </Link>
          <Link href="/" className="text-sm font-semibold text-accent hover:underline">
            Back to image tools
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-[960px] px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-10 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-accent">Pixelcraft help</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">FAQs &amp; how-to guides</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
            Practical steps for each available tool. Choose a guide below, or jump straight to the feature you are using.
          </p>
          <nav aria-label="FAQ feature sections" className="mt-5 flex flex-wrap gap-2">
            {activeToolFaqs.map(({ tool }) => (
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
          {activeToolFaqs.map(({ tool, faqs }) => (
            <section
              key={tool.id}
              id={`${tool.id}-faq`}
              data-tool-id={tool.id}
              aria-labelledby={`${tool.id}-faq-heading`}
              className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
            >
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
                <h2 id={`${tool.id}-faq-heading`} className="text-xl font-bold tracking-tight">
                  {tool.name}: FAQs &amp; how-to
                </h2>
                <Link href={tool.id === "html-to-image" ? "/tools/html-to-image" : `/tools/${tool.id}`} className="text-xs font-semibold text-accent hover:underline">
                  Open {tool.name}
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {faqs.map(({ question, answer }) => (
                  <details key={question} className="group py-4 first:pt-0 last:pb-0">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-sm font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent">
                      <span>{question}</span>
                      <span aria-hidden="true" className="shrink-0 text-accent transition group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-2 max-w-3xl pr-8 text-sm leading-6 text-slate-600">{answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
