import Link from "next/link";
import { getToolFaqPath, toolFaqs } from "../../lib/tool-faqs";
import { getToolPath, type ToolDefinition } from "../../lib/tools";

export default function ToolFaqSection({
  tool,
  showToolLink = false
}: {
  tool: ToolDefinition;
  showToolLink?: boolean;
}) {
  const faqs = toolFaqs[tool.id];
  if (!tool.available || !faqs) {
    throw new Error(`FAQ content is missing for available tool "${tool.id}".`);
  }

  return (
    <section
      id={`${tool.id}-faq`}
      data-tool-id={tool.id}
      aria-labelledby={`${tool.id}-faq-heading`}
      className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
        <h2 id={`${tool.id}-faq-heading`} className="text-xl font-bold tracking-tight">
          {tool.name}: FAQs &amp; how-to
        </h2>
        <Link
          href={showToolLink ? getToolPath(tool.id) : getToolFaqPath(tool.id)}
          className="text-xs font-semibold text-accent hover:underline"
        >
          {showToolLink ? `Open ${tool.name}` : "All feature FAQs"}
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
  );
}
