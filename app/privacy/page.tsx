import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "../../components/organisms/SiteFooter";
import SiteHeader from "../../components/organisms/SiteHeader";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "Learn how Pixelcraft processes selected images, browser previews, and local preferences."
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-ink">
      <SiteHeader navigation={<Link href="/" className="transition hover:text-accent">Home</Link>} />
      <article className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-accent">Pixelcraft</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Privacy, explained</h1>
        <p className="mt-4 text-base leading-7 text-slate-600">
          Pixelcraft is designed to process image files in your browser. This page describes what the app does locally and what happens when you choose to preview an outside webpage.
        </p>

        <div className="mt-8 space-y-7">
          <section aria-labelledby="image-processing">
            <h2 id="image-processing" className="text-xl font-bold">Image files stay in the browser</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              When you select image files, the app keeps them in browser memory, creates temporary local preview URLs, and sends processing work to a browser Web Worker. The worker creates output Blobs for you to preview and download. Pixelcraft does not upload those image bytes or process them on a server.
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              The selected files and generated previews are not saved by Pixelcraft to persistent browser storage. They stay in browser memory for the current app session, and temporary preview URLs are revoked when you remove an image or unload the workspace.
            </p>
          </section>

          <section aria-labelledby="browser-preferences">
            <h2 id="browser-preferences" className="text-xl font-bold">Browser preferences</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              The light/dark theme choice is saved in this browser&apos;s local storage. Image files, image settings, and finished image outputs are not written there by the app.
            </p>
          </section>

          <section aria-labelledby="html-preview">
            <h2 id="html-preview" className="text-xl font-bold">HTML editor and webpage previews</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              HTML you enter in the editor is previewed in a sandboxed browser frame. Scripts, forms, and external assets are disabled there; inline styles and data URLs can be used.
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              If you enter a public webpage URL, your browser loads that site directly in a sandboxed frame after you submit it. Pixelcraft does not fetch the page through its server. The destination site may receive the normal browser request needed to display its page; local and reserved network addresses are blocked by the app.
            </p>
          </section>

          <section aria-labelledby="tab-capture">
            <h2 id="tab-capture" className="text-xl font-bold">Optional browser-tab capture</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              To save a webpage preview, you can choose Capture &amp; download JPG. This starts only after you press the button and then approve the browser&apos;s screen-capture prompt, selecting the current Pixelcraft tab. The visible preview is captured and converted locally to a JPG; Pixelcraft does not upload the captured image. Browser support and permission are required, and cancelling the prompt stops capture. URL previews do not have an SVG export.
            </p>
          </section>

          <section aria-labelledby="capability-limits">
            <h2 id="capability-limits" className="text-xl font-bold">Capability limits</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Features that need a model not bundled with Pixelcraft, such as background removal and AI upscaling, remain unavailable rather than sending images to a remote service.
            </p>
          </section>
        </div>

        <p className="mt-9 text-sm leading-6 text-slate-600">
          For practical steps, see the <Link href="/faq" className="font-semibold text-accent underline underline-offset-2">FAQs and how-to guides</Link>.
        </p>
      </article>
      <SiteFooter />
    </main>
  );
}
