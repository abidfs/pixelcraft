"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import ToolFaqSection from "./ToolFaqSection";
import { getToolDefinition } from "../../lib/tools";
import { mapCaptureCrop } from "../../features/html-to-image/capture-crop";
import { validateWebpageUrl } from "../../features/html-to-image/url-validation";

type PreviewMode = "html" | "url";

const DEFAULT_HTML = `<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: grid;
    place-items: center;
    background: linear-gradient(135deg, #e0f2fe, #f0fdf4);
    color: #183b45;
    font-family: system-ui, sans-serif;
  }
  article {
    width: min(80%, 640px);
    padding: 48px;
    border-radius: 28px;
    background: white;
    box-shadow: 0 24px 70px #164e6320;
  }
  .eyebrow { color: #168276; font-size: 13px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
  h1 { margin: 14px 0; font-size: clamp(36px, 7vw, 64px); line-height: 1; }
  p { color: #577078; font-size: 18px; line-height: 1.6; }
</style>
<article>
  <div class="eyebrow">A little space to create</div>
  <h1>Your next idea, beautifully framed.</h1>
  <p>Edit this HTML and CSS to make a design, then save it as a JPG or SVG.</p>
</article>`;

const PREVIEW_POLICY = "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; script-src 'none'";
const OUTPUT_WIDTH = 1200;
const OUTPUT_HEIGHT = 800;
const htmlToImageTool = (() => {
  const tool = getToolDefinition("html-to-image");
  if (!tool) throw new Error("The HTML-to-image tool is missing from the tool registry.");
  return tool;
})();

function makePreviewDocument(source: string): string {
  const parsed = new DOMParser().parseFromString(source, "text/html");
  parsed.querySelectorAll("script, iframe, object, embed, base, form, link").forEach((node) => node.remove());
  parsed.querySelectorAll("meta[http-equiv]").forEach((node) => node.remove());
  parsed.querySelectorAll("*").forEach((element) => {
    for (const attribute of Array.from(element.attributes)) {
      if (/^on/i.test(attribute.name) || ["srcdoc", "formaction", "action"].includes(attribute.name.toLowerCase())) {
        element.removeAttribute(attribute.name);
      }
    }
  });

  const policy = parsed.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content = PREVIEW_POLICY;
  parsed.head.prepend(policy);
  const viewport = parsed.createElement("meta");
  viewport.name = "viewport";
  viewport.content = "width=device-width, initial-scale=1";
  parsed.head.append(viewport);
  return `<!doctype html>${parsed.documentElement.outerHTML}`;
}

function cleanCss(css: string): string {
  return css
    .replace(/@import\b[^;]*;?/gi, "")
    .replace(/url\([^)]*\)/gi, "none")
    .replace(/expression\s*\([^)]*\)/gi, "none");
}

function sanitizeExportTree(root: Element): void {
  root.querySelectorAll("script, iframe, object, embed, base, form, link, meta, audio, video, source, track").forEach((node) => node.remove());
  root.querySelectorAll("*").forEach((element) => {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();
      if (/^on/i.test(name) || ["srcdoc", "action", "formaction", "srcset"].includes(name)) {
        element.removeAttribute(attribute.name);
      } else if (name === "style") {
        element.setAttribute(attribute.name, cleanCss(value));
      } else if (name === "src" || name === "href" || name === "xlink:href") {
        if (!/^data:image\/(?:png|jpe?g|gif|webp|avif);/i.test(value)) element.removeAttribute(attribute.name);
      }
    }
  });
  root.querySelectorAll("style").forEach((style) => {
    style.textContent = cleanCss(style.textContent ?? "");
  });
}

function createSvgExport(previewDocument: Document): string {
  const svgNamespace = "http://www.w3.org/2000/svg";
  const htmlNamespace = "http://www.w3.org/1999/xhtml";
  const svgDocument = document.implementation.createDocument(svgNamespace, "svg");
  const svg = svgDocument.documentElement;
  svg.setAttribute("xmlns", svgNamespace);
  svg.setAttribute("width", String(OUTPUT_WIDTH));
  svg.setAttribute("height", String(OUTPUT_HEIGHT));
  svg.setAttribute("viewBox", `0 0 ${OUTPUT_WIDTH} ${OUTPUT_HEIGHT}`);

  const foreignObject = svgDocument.createElementNS(svgNamespace, "foreignObject");
  foreignObject.setAttribute("width", "100%");
  foreignObject.setAttribute("height", "100%");
  const root = svgDocument.createElementNS(htmlNamespace, "div");
  root.setAttribute("xmlns", htmlNamespace);
  root.setAttribute("id", "pixelcraft-export-root");
  root.setAttribute("style", `width:${OUTPUT_WIDTH}px;height:${OUTPUT_HEIGHT}px;overflow:hidden;box-sizing:border-box;position:relative`);

  for (const style of Array.from(previewDocument.head.querySelectorAll("style"))) {
    const copy = svgDocument.createElementNS(htmlNamespace, "style");
    copy.textContent = cleanCss(style.textContent ?? "");
    root.append(copy);
  }
  for (const child of Array.from(previewDocument.body.childNodes)) {
    root.append(svgDocument.importNode(child, true));
  }
  sanitizeExportTree(root);
  foreignObject.append(root);
  svg.append(foreignObject);
  return new XMLSerializer().serializeToString(svgDocument);
}

function downloadBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export default function HtmlToImageWorkspace() {
  const tool = htmlToImageTool;
  const [mode, setMode] = useState<PreviewMode>("html");
  const [html, setHtml] = useState(DEFAULT_HTML);
  const [urlInput, setUrlInput] = useState("");
  const [activeUrl, setActiveUrl] = useState("");
  const [message, setMessage] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const htmlPreview = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (mode === "html" && htmlPreview.current) {
      htmlPreview.current.srcdoc = makePreviewDocument(html);
    }
  }, [html, mode]);

  function previewUrl() {
    const result = validateWebpageUrl(urlInput);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setMessage("");
    setActiveUrl(result.url);
  }

  function exportSvg() {
    const previewDocument = htmlPreview.current?.contentDocument;
    if (!previewDocument) {
      setMessage("The HTML preview is not ready yet. Try again in a moment.");
      return;
    }
    const svg = createSvgExport(previewDocument);
    downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), "pixelcraft-design.svg");
    setMessage("SVG downloaded. External resources and scripts are excluded from the export.");
  }

  async function exportJpg() {
    const previewDocument = htmlPreview.current?.contentDocument;
    if (!previewDocument) {
      setMessage("The HTML preview is not ready yet. Try again in a moment.");
      return;
    }
    setIsExporting(true);
    setMessage("");
    try {
      const { default: html2canvas } = await import("html2canvas");
      const canvas = await html2canvas(previewDocument.body, {
        width: OUTPUT_WIDTH,
        height: OUTPUT_HEIGHT,
        windowWidth: OUTPUT_WIDTH,
        windowHeight: OUTPUT_HEIGHT,
        scale: 1,
        backgroundColor: "#ffffff",
        useCORS: false,
        allowTaint: false
      });
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error("The browser could not create the JPG.")), "image/jpeg", 0.92);
      });
      downloadBlob(blob, "pixelcraft-design.jpg");
      setMessage("JPG downloaded at 1200 × 800 pixels.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The JPG could not be exported in this browser.");
    } finally {
      setIsExporting(false);
    }
  }

  async function captureUrlJpg() {
    const getDisplayMedia = navigator.mediaDevices?.getDisplayMedia;
    if (!getDisplayMedia) {
      setMessage("Screen capture is not supported in this browser. You can still use the HTML editor to export a JPG.");
      return;
    }

    setIsCapturing(true);
    setMessage("In the browser prompt, choose the current Pixelcraft browser tab to capture the visible webpage.");
    let stream: MediaStream | undefined;
    let video: HTMLVideoElement | undefined;
    let canvas: HTMLCanvasElement | undefined;
    try {
      stream = await getDisplayMedia.call(navigator.mediaDevices, {
        video: { displaySurface: "browser" },
        audio: false,
        preferCurrentTab: true
      });

      const track = stream.getVideoTracks()[0];
      if (!track) throw new Error("The browser did not provide a video track for screen capture.");
      if (track.getSettings().displaySurface !== "browser") {
        setMessage("Capture stopped: choose a browser tab, then select the current Pixelcraft tab in the browser prompt.");
        return;
      }

      video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play();
      await new Promise<void>((resolve, reject) => {
        if (video!.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          resolve();
          return;
        }
        const timeout = window.setTimeout(() => reject(new Error("Timed out waiting for the browser-tab capture to become ready.")), 10_000);
        const onReady = () => {
          window.clearTimeout(timeout);
          resolve();
        };
        const onEnded = () => {
          window.clearTimeout(timeout);
          reject(new Error("The browser-tab capture ended before the image was ready."));
        };
        video!.addEventListener("loadeddata", onReady, { once: true });
        track.addEventListener("ended", onEnded, { once: true });
      });
      const iframe = document.querySelector<HTMLIFrameElement>('iframe[title="Webpage live preview"]');
      if (!iframe) throw new Error("The webpage preview is no longer visible. Load the webpage again and retry.");
      const rect = iframe.getBoundingClientRect();
      const crop = mapCaptureCrop(
        { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
        { width: window.innerWidth, height: window.innerHeight },
        { width: video.videoWidth, height: video.videoHeight }
      );
      if (!crop) throw new Error("The webpage preview is outside the visible browser tab. Scroll it into view and retry.");

      canvas = document.createElement("canvas");
      canvas.width = OUTPUT_WIDTH;
      canvas.height = OUTPUT_HEIGHT;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser cannot create a JPG from the captured browser tab.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
      context.drawImage(
        video,
        crop.x,
        crop.y,
        crop.width,
        crop.height,
        0,
        0,
        OUTPUT_WIDTH,
        OUTPUT_HEIGHT
      );
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas!.toBlob(
          (result) => result
            ? resolve(result)
            : reject(new Error("The browser could not create the captured JPG.")),
          "image/jpeg",
          0.92
        );
      });
      downloadBlob(blob, "pixelcraft-webpage-capture.jpg");
      setMessage("Webpage capture downloaded as a 1200 × 800 JPG.");
    } catch (error) {
      if (error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "AbortError")) {
        setMessage("Screen capture was cancelled or permission was not granted. Choose the current Pixelcraft browser tab and try again.");
      } else {
        setMessage(error instanceof Error ? error.message : "The browser-tab capture failed. Please try again.");
      }
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
      if (video) {
        video.pause();
        video.srcObject = null;
      }
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      setIsCapturing(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-ink">
      <SiteHeader
        faqHref="/faq#html-to-image-faq"
        navigation={<Link href="/" className="transition hover:text-accent">Home</Link>}
      />

      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 sm:py-10">
        <div className="mb-6">
          <Link href="/" className="inline-flex text-sm font-semibold text-accent hover:underline">
            ← Home
          </Link>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-accent">Advanced tool</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">HTML to image</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Design with HTML and CSS, preview a webpage, then export your design as a JPG or SVG.
          </p>
          <Link
            href="/faq#html-to-image-faq"
            className="mt-3 inline-flex text-sm font-semibold text-accent underline-offset-4 hover:underline"
          >
            Read the HTML to image FAQ and how-to guide
          </Link>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.4fr)]">
          <section aria-label="Design input" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex border-b border-slate-200 p-2" role="tablist" aria-label="Preview source">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "html"}
                onClick={() => { setMode("html"); setMessage(""); }}
                className={`flex-1 rounded-xl px-3 py-2.5 text-sm font-semibold ${mode === "html" ? "bg-accent-light text-accent" : "text-slate-500 hover:bg-slate-50"}`}
              >
                HTML editor
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "url"}
                onClick={() => { setMode("url"); setMessage(""); }}
                className={`flex-1 rounded-xl px-3 py-2.5 text-sm font-semibold ${mode === "url" ? "bg-accent-light text-accent" : "text-slate-500 hover:bg-slate-50"}`}
              >
                Webpage URL
              </button>
            </div>

            {mode === "html" ? (
              <div className="p-4 sm:p-5">
                <label htmlFor="html-source" className="mb-2 block text-sm font-semibold">HTML and CSS</label>
                <textarea
                  id="html-source"
                  aria-label="HTML and CSS"
                  value={html}
                  onChange={(event) => setHtml(event.target.value)}
                  spellCheck={false}
                  className="min-h-[380px] w-full resize-y rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-5 text-slate-100 shadow-inner focus:border-accent focus:outline-none sm:min-h-[520px]"
                />
                <p className="mt-3 text-xs leading-5 text-slate-500">
                  Scripts, forms, and external assets are disabled in the editor preview. Use inline CSS and data URLs.
                </p>
              </div>
            ) : (
              <form
                className="p-4 sm:p-5"
                onSubmit={(event) => { event.preventDefault(); previewUrl(); }}
              >
                <label htmlFor="webpage-url" className="mb-2 block text-sm font-semibold">Public webpage URL</label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="webpage-url"
                    aria-label="Webpage URL"
                    type="url"
                    autoComplete="url"
                    placeholder="https://example.com"
                    value={urlInput}
                    onChange={(event) => setUrlInput(event.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm"
                  />
                  <button type="submit" className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110">
                    Preview URL
                  </button>
                </div>
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                  Common local hostnames and private/reserved IP literals are blocked. The webpage loads directly in your browser in a sandboxed frame; Pixelcraft does not fetch it. To save it, choose Capture &amp; download JPG and select this Pixelcraft browser tab in the permission prompt. This captures only the visible preview as a raster image; cross-origin pages cannot be exported as SVG.
                </p>
                <div className="mt-5 flex min-h-40 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 text-center text-sm text-slate-500">
                  {activeUrl ? "The active webpage is shown in the live preview." : "Enter a public webpage URL and choose Preview URL."}
                </div>
              </form>
            )}
          </section>

          <section aria-label="Live preview and export" className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Live preview</h2>
                <p className="mt-0.5 text-xs text-slate-500">{mode === "html" ? "HTML/CSS · 1200 × 800 export" : activeUrl || "No webpage loaded"}</p>
              </div>
              {mode === "html" && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={exportSvg}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-accent/50 hover:text-accent"
                  >
                    Download SVG
                  </button>
                  <button
                    type="button"
                    onClick={exportJpg}
                    disabled={isExporting}
                    className="rounded-xl bg-accent px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
                  >
                    {isExporting ? "Exporting…" : "Download JPG"}
                  </button>
                </div>
              )}
              {mode === "url" && activeUrl && (
                <button
                  type="button"
                  onClick={captureUrlJpg}
                  disabled={isCapturing}
                  className="rounded-xl bg-accent px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
                >
                  {isCapturing ? "Capturing…" : "Capture & download JPG"}
                </button>
              )}
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {mode === "html" ? (
                <iframe
                  ref={htmlPreview}
                  title="HTML design live preview"
                  aria-label="HTML design live preview"
                  sandbox="allow-same-origin"
                  className="block h-[min(72vh,720px)] min-h-[440px] w-full bg-white"
                />
              ) : activeUrl ? (
                <iframe
                  key={activeUrl}
                  title="Webpage live preview"
                  aria-label="Webpage live preview"
                  src={activeUrl}
                  sandbox="allow-scripts"
                  referrerPolicy="no-referrer"
                  className="block h-[min(72vh,720px)] min-h-[440px] w-full bg-white"
                />
              ) : (
                <div className="flex h-[min(72vh,720px)] min-h-[440px] items-center justify-center bg-slate-100 text-sm text-slate-500">
                  Your preview will appear here.
                </div>
              )}
            </div>
            {message && (
              <p role="status" aria-live="polite" className="mt-3 rounded-xl bg-accent-light px-3.5 py-3 text-sm text-accent">
                {message}
              </p>
            )}
          </section>
        </div>
        <div className="mx-auto mt-8 max-w-4xl">
          <ToolFaqSection tool={tool} />
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
