import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "../../components/organisms/SiteFooter";
import SiteHeader from "../../components/organisms/SiteHeader";
import packageManifest from "../../package.json";

export const metadata: Metadata = {
  title: "Credits",
  description:
    "Open-source libraries and development tools used to build Pixelcraft."
};

const dependencyDetails: Record<string, { purpose: string; repository: string }> = {
  html2canvas: {
    purpose: "Renders the HTML editor preview to a canvas for JPG export.",
    repository: "https://github.com/niklasvh/html2canvas"
  },
  next: {
    purpose: "React framework for the app router, static pages, and production build.",
    repository: "https://github.com/vercel/next.js"
  },
  react: {
    purpose: "UI library used to build interactive app components.",
    repository: "https://github.com/facebook/react"
  },
  "react-dom": {
    purpose: "React renderer for browser DOM interfaces.",
    repository: "https://github.com/facebook/react"
  },
  "@playwright/test": {
    purpose: "End-to-end browser test runner and assertions.",
    repository: "https://github.com/microsoft/playwright"
  },
  "@types/node": {
    purpose: "TypeScript definitions for Node.js APIs.",
    repository: "https://github.com/DefinitelyTyped/DefinitelyTyped"
  },
  "@types/react": {
    purpose: "TypeScript definitions for React.",
    repository: "https://github.com/DefinitelyTyped/DefinitelyTyped"
  },
  "@types/react-dom": {
    purpose: "TypeScript definitions for React DOM.",
    repository: "https://github.com/DefinitelyTyped/DefinitelyTyped"
  },
  autoprefixer: {
    purpose: "Adds vendor prefixes to generated CSS.",
    repository: "https://github.com/postcss/autoprefixer"
  },
  eslint: {
    purpose: "Static analysis and lint checks for JavaScript and TypeScript.",
    repository: "https://github.com/eslint/eslint"
  },
  "eslint-config-next": {
    purpose: "Next.js-specific lint rules and configuration.",
    repository: "https://github.com/vercel/next.js"
  },
  postcss: {
    purpose: "CSS transformation framework used by the build pipeline.",
    repository: "https://github.com/postcss/postcss"
  },
  tailwindcss: {
    purpose: "Utility-first CSS framework used for the interface styling.",
    repository: "https://github.com/tailwindlabs/tailwindcss"
  },
  typescript: {
    purpose: "Type checking and TypeScript language tooling.",
    repository: "https://github.com/microsoft/TypeScript"
  }
};

function DependencyList({
  title,
  dependencies
}: {
  title: string;
  dependencies: Record<string, string>;
}) {
  return (
    <section aria-labelledby={`${title.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}-heading`}>
      <h2 id={`${title.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}-heading`} className="text-xl font-bold">
        {title}
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {Object.entries(dependencies).map(([name, versionRange]) => {
          const details = dependencyDetails[name];
          if (!details) {
            throw new Error(`Credits metadata is missing for dependency "${name}".`);
          }
          return (
            <li key={name} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h3 className="font-semibold text-ink">{name}</h3>
                <span className="text-xs text-slate-500">{versionRange}</span>
              </div>
              <p className="mt-2 text-sm leading-5 text-slate-600">{details.purpose}</p>
              <a
                href={details.repository}
                target="_blank"
                rel="noopener noreferrer"
                data-dependency={name}
                className="mt-3 inline-flex text-sm font-semibold text-accent underline underline-offset-2"
              >
                GitHub repository<span className="sr-only"> for {name}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function CreditsPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-ink">
      <SiteHeader navigation={<Link href="/" className="transition hover:text-accent">Home</Link>} />
      <article className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-accent">Built with open source</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Credits</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600">
          Pixelcraft is made possible by the open-source projects listed below. These entries are the direct dependencies declared in the project manifest; transitive dependencies are not individually enumerated here.
        </p>

        <div className="mt-8 space-y-9">
          <DependencyList title="Runtime dependencies" dependencies={packageManifest.dependencies} />
          <DependencyList title="Development, test & build dependencies" dependencies={packageManifest.devDependencies} />
        </div>
      </article>
      <SiteFooter />
    </main>
  );
}
