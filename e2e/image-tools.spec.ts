import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createPngFixture } from "./png-fixture";

type ImageInfo = {
  type: string;
  bytes: number;
  width: number;
  height: number;
  signature: number[];
  pixelHash: number;
  alphaPixels: number;
  sample: number[];
};

async function uploadPng(page: Page) {
  await page.locator('input[type="file"][aria-label="Choose image files"]').setInputFiles({
    name: "pixelcraft-e2e.png",
    mimeType: "image/png",
    buffer: createPngFixture()
  });
  await expect(page.getByText("pixelcraft-e2e.png", { exact: true }).first()).toBeVisible();
}

async function uploadJpeg(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    context.fillStyle = "#ef6420";
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg").split(",")[1];
  });
  await page.locator('input[type="file"][aria-label="Choose image files"]').setInputFiles({
    name: "pixelcraft-e2e.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(base64, "base64")
  });
  await expect(page.getByText("pixelcraft-e2e.jpg", { exact: true }).first()).toBeVisible();
}

async function chooseTool(page: Page, name: string) {
  const slugByToolName: Record<string, string> = {
    "Resize image": "resize",
    "Crop image": "crop",
    "Rotate & flip": "rotate",
    "Add watermark": "watermark",
    "Blur / pixelate": "blur",
    "Photo editor": "edit",
    "Meme maker": "meme"
  };
  const slug = slugByToolName[name];
  if (!slug) throw new Error(`No route slug is configured for ${name}.`);
  await page.getByRole("link", { name: /Home/ }).filter({ visible: true }).first().click();
  await page.getByRole("link", { name: new RegExp(name) }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

async function numberField(page: Page, name: string) {
  return page.getByLabel(name, { exact: true }).filter({ visible: true }).first();
}

async function drag(page: Page, target: ReturnType<Page["locator"]>, dx: number, dy: number) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  expect(box, "drag target should have a visible bounding box").not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width / 2 + dx, box!.y + box!.height / 2 + dy, { steps: 4 });
  await page.mouse.up();
}

async function imageInfo(page: Page, blobUrl: string): Promise<ImageInfo> {
  return page.evaluate(async (url) => {
    const blob = await fetch(url).then((response) => response.blob());
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas readback is unavailable in Chromium.");
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let pixelHash = 0x811c9dc5;
    let alphaPixels = 0;
    for (let index = 0; index < pixels.length; index += 1) {
      pixelHash ^= pixels[index];
      pixelHash = Math.imul(pixelHash, 0x01000193);
      if (index % 4 === 3 && pixels[index] < 255) alphaPixels += 1;
    }
    const sampleOffset = (Math.min(canvas.height - 1, 32) * canvas.width + Math.min(canvas.width - 1, 56)) * 4;
    return {
      type: blob.type,
      bytes: blob.size,
      width: bitmap.width,
      height: bitmap.height,
      signature: Array.from(bytes.slice(0, 8)),
      pixelHash: pixelHash >>> 0,
      alphaPixels,
      sample: Array.from(pixels.slice(sampleOffset, sampleOffset + 3))
    };
  }, blobUrl);
}

async function sourceInfo(page: Page): Promise<ImageInfo> {
  const source = page.locator('[aria-label="Live image editor"] img');
  await expect.poll(() => source.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBe(320);
  const url = await source.getAttribute("src");
  if (!url) throw new Error("The original image preview has no object URL.");
  return imageInfo(page, url);
}

async function navigateTo(page: Page, url: string) {
  const response = await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle");
  return response;
}

async function processImage(page: Page, decodeRaster = true): Promise<ImageInfo> {
  await page.getByRole("button", { name: /^Process (?:image|again)$/ }).click();
  await expect(page.getByText(/Processed 1 of 1/)).toBeVisible();
  const save = page.getByRole("link", { name: "Save" });
  await expect(save).toBeVisible();
  const url = await save.getAttribute("href");
  if (!url) throw new Error("The processed image has no download URL.");
  if (decodeRaster) return imageInfo(page, url);
  return page.evaluate(async (blobUrl) => {
    const blob = await fetch(blobUrl).then((response) => response.blob());
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return {
      type: blob.type,
      bytes: blob.size,
      width: 0,
      height: 0,
      signature: Array.from(bytes.slice(0, 8)),
      pixelHash: 0,
      alphaPixels: 0,
      sample: []
    };
  }, url);
}

test.beforeEach(async ({ page }) => {
  await navigateTo(page, "/tools/compress");
});

test("home page lists all tools and links only to available routes", async ({ page }) => {
  await navigateTo(page, "/");
  await expect(page.getByRole("heading", { name: "Find the right tool" })).toBeVisible();

  const availableTools = [
    "compress",
    "resize",
    "crop",
    "convert",
    "rotate",
    "watermark",
    "blur",
    "edit",
    "meme",
    "html-to-image"
  ];
  for (const toolId of availableTools) {
    await expect(page.locator(`a[href="/tools/${toolId}"]`)).toBeVisible();
  }

  for (const [toolId, name] of [
    ["remove-bg", "Remove background"],
    ["upscale", "AI upscaler"]
  ]) {
    await expect(page.getByRole("article", { name: `${name}, coming soon` })).toBeVisible();
    await expect(page.locator(`a[href="/tools/${toolId}"]`)).toHaveCount(0);
  }

  await expect(page.getByRole("navigation", { name: "Footer navigation" }).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
  await expect(page.getByRole("navigation", { name: "Footer navigation" }).getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  await expect(page.getByRole("navigation", { name: "Footer navigation" }).getByRole("link", { name: "Credits" })).toHaveAttribute("href", "/credits");

  const cropCard = page.locator('a[href="/tools/crop"]');
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(cropCard).toBeVisible();
  await cropCard.focus();
  await expect(cropCard).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tools\/crop$/);
});

test("available tools have their own static route and SEO metadata", async ({ page }) => {
  const toolRoutes = [
    ["compress", "Compress image"],
    ["resize", "Resize image"],
    ["crop", "Crop image"],
    ["convert", "Convert format"],
    ["rotate", "Rotate & flip"],
    ["watermark", "Add watermark"],
    ["blur", "Blur / pixelate"],
    ["edit", "Photo editor"],
    ["meme", "Meme maker"],
    ["html-to-image", "HTML to image"]
  ] as const;

  for (const [slug, title] of toolRoutes) {
    await navigateTo(page, `/tools/${slug}`);
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(page).toHaveTitle(`${title} | Pixelcraft`);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      slug === "html-to-image" ? /never fetched by our server/i : /your files stay on your device/i
    );
  }

  for (const unavailableTool of ["remove-bg", "html-image", "upscale"]) {
    const response = await navigateTo(page, `/tools/${unavailableTool}`);
    expect(response?.status()).toBe(404);
  }
});

test("FAQ page covers only active tools with five to ten focused entries", async ({ page }) => {
  await navigateTo(page, "/faq");
  await expect(page).toHaveTitle("FAQs & how-to guides | Pixelcraft");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /available image tools/i);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "FAQs & how-to guides | Pixelcraft"
  );

  const expectedActiveTools = [
    "compress",
    "resize",
    "crop",
    "convert",
    "rotate",
    "watermark",
    "blur",
    "edit",
    "meme",
    "html-to-image"
  ];
  const sections = page.locator("section[data-tool-id]");
  await expect(sections).toHaveCount(expectedActiveTools.length);

  for (const toolId of expectedActiveTools) {
    const section = page.locator(`section[data-tool-id="${toolId}"]`);
    await expect(section).toHaveAttribute("id", `${toolId}-faq`);
    const questionCount = await section.locator("details").count();
    expect(questionCount, `${toolId} should have between 5 and 10 FAQ entries`).toBeGreaterThanOrEqual(5);
    expect(questionCount, `${toolId} should have between 5 and 10 FAQ entries`).toBeLessThanOrEqual(10);
    await expect(page.getByRole("navigation", { name: "FAQ feature sections" }).getByRole("link", { name: new RegExp(toolId.replaceAll("-", ".*"), "i") })).toHaveAttribute(
      "href",
      `/faq#${toolId}-faq`
    );
  }

  await expect(page.locator('section[data-tool-id="remove-bg"]')).toHaveCount(0);
  await expect(page.locator('section[data-tool-id="upscale"]')).toHaveCount(0);

  const htmlFaq = page.locator("#html-to-image-faq");
  await expect(htmlFaq.getByText("How do I save a webpage URL preview?")).toBeVisible();
  await expect(htmlFaq).toContainText(/Capture & download JPG/);
  await expect(htmlFaq).toContainText(/explicitly allow capture and choose the current Pixelcraft browser tab/i);
  await expect(htmlFaq).toContainText(/captured locally/i);
  await expect(htmlFaq).toContainText(/raster-only and cannot be exported as SVG/i);
  await expect(htmlFaq).toContainText(/cancel or deny permission/i);
  await expect(htmlFaq.getByText("Why can't I export a webpage URL?")).toHaveCount(0);
});

test("every active feature page links to its own FAQ section", async ({ page }) => {
  const toolRoutes = [
    ["compress", "/tools/compress"],
    ["resize", "/tools/resize"],
    ["crop", "/tools/crop"],
    ["convert", "/tools/convert"],
    ["rotate", "/tools/rotate"],
    ["watermark", "/tools/watermark"],
    ["blur", "/tools/blur"],
    ["edit", "/tools/edit"],
    ["meme", "/tools/meme"],
    ["html-to-image", "/tools/html-to-image"]
  ] as const;

  for (const [toolId, route] of toolRoutes) {
    await navigateTo(page, route);
    const faqLink = page.getByRole("link", { name: /FAQ and how-to guide/i });
    await expect(faqLink).toHaveAttribute("href", `/faq#${toolId}-faq`);
    await faqLink.click();
    await expect(page).toHaveURL(new RegExp(`/faq#${toolId}-faq$`));
    await expect(page.locator(`#${toolId}-faq-heading`)).toBeInViewport();
  }
});

test("shared Help / FAQs link is contextual, visible, and keyboard accessible", async ({ page }) => {
  const toolRoutes = [
    ["compress", "/tools/compress"],
    ["resize", "/tools/resize"],
    ["crop", "/tools/crop"],
    ["convert", "/tools/convert"],
    ["rotate", "/tools/rotate"],
    ["watermark", "/tools/watermark"],
    ["blur", "/tools/blur"],
    ["edit", "/tools/edit"],
    ["meme", "/tools/meme"],
    ["html-to-image", "/tools/html-to-image"]
  ] as const;

  for (const [toolId, route] of toolRoutes) {
    await navigateTo(page, route);
    const helpLink = page.locator("header").getByRole("link", { name: "Help / FAQs", exact: true });
    await expect(helpLink).toBeVisible();
    await expect(helpLink).toHaveAttribute("href", `/faq#${toolId}-faq`);
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(helpLink).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 1000 });
  }

  await navigateTo(page, "/faq");
  const faqHelpLink = page.locator("header").getByRole("link", { name: "Help / FAQs", exact: true });
  await expect(faqHelpLink).toBeVisible();
  await expect(faqHelpLink).toHaveAttribute("href", "/faq");
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(faqHelpLink).toBeVisible();

  const missingPage = await navigateTo(page, "/this-page-does-not-exist");
  expect(missingPage?.status()).toBe(404);
  const notFoundHelpLink = page.locator("header").getByRole("link", { name: "Help / FAQs", exact: true });
  await expect(notFoundHelpLink).toBeVisible();
  await expect(notFoundHelpLink).toHaveAttribute("href", "/faq");

  await navigateTo(page, "/tools/html-to-image");
  const keyboardHelpLink = page.locator("header").getByRole("link", { name: "Help / FAQs", exact: true });
  await keyboardHelpLink.focus();
  await expect(keyboardHelpLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/faq#html-to-image-faq$/);
  await expect(page.locator("#html-to-image-faq-heading")).toBeInViewport();
});

test("tool pages have a Home link and show only their own FAQ", async ({ page }) => {
  const toolRoutes = [
    ["compress", "/tools/compress"],
    ["resize", "/tools/resize"],
    ["crop", "/tools/crop"],
    ["convert", "/tools/convert"],
    ["rotate", "/tools/rotate"],
    ["watermark", "/tools/watermark"],
    ["blur", "/tools/blur"],
    ["edit", "/tools/edit"],
    ["meme", "/tools/meme"],
    ["html-to-image", "/tools/html-to-image"]
  ] as const;

  for (const [toolId, route] of toolRoutes) {
    await navigateTo(page, route);
    await expect(page.getByRole("link", { name: /Home/ }).filter({ visible: true }).first()).toHaveAttribute("href", "/");
    const faqSection = page.locator(`#${toolId}-faq`);
    await expect(faqSection).toHaveCount(1);
    await expect(faqSection.locator("details")).toHaveCount(5);
    await expect(page.locator("section[data-tool-id]")).toHaveCount(1);
    await expect(page.getByRole("listbox", { name: "Image tools" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "All tools" })).toHaveCount(0);
    await faqSection.locator("summary").first().click();
    await expect(faqSection.locator("details").first().locator("p")).toBeVisible();
  }
});

test("privacy page explains local processing and optional browser capture", async ({ page }) => {
  await navigateTo(page, "/privacy");
  await expect(page.getByRole("heading", { name: "Privacy, explained" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Image files stay in the browser" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Browser preferences" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "HTML editor and webpage previews" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Optional browser-tab capture" })).toBeVisible();
  await expect(page.locator("main")).toContainText(/Web Worker/);
  await expect(page.locator("main")).toContainText(/local storage/);
  await expect(page.locator("main")).toContainText(/Pixelcraft does not fetch the page through its server/);
  await expect(page.locator("main")).toContainText(/screen-capture prompt/);
  await expect(page.getByRole("navigation", { name: "Footer navigation" }).getByRole("link", { name: "Credits" })).toHaveAttribute("href", "/credits");
});

test("credits page lists manifest dependencies with GitHub repository links", async ({ page }) => {
  await navigateTo(page, "/credits");
  await expect(page.getByRole("heading", { name: "Credits" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Runtime dependencies" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Development, test & build dependencies" })).toBeVisible();
  await expect(page.locator("main")).toContainText(/transitive dependencies are not individually enumerated/);

  const repositories: Record<string, string> = {
    html2canvas: "https://github.com/niklasvh/html2canvas",
    next: "https://github.com/vercel/next.js",
    react: "https://github.com/facebook/react",
    "react-dom": "https://github.com/facebook/react",
    "@playwright/test": "https://github.com/microsoft/playwright",
    "@types/node": "https://github.com/DefinitelyTyped/DefinitelyTyped",
    "@types/react": "https://github.com/DefinitelyTyped/DefinitelyTyped",
    "@types/react-dom": "https://github.com/DefinitelyTyped/DefinitelyTyped",
    autoprefixer: "https://github.com/postcss/autoprefixer",
    eslint: "https://github.com/eslint/eslint",
    "eslint-config-next": "https://github.com/vercel/next.js",
    postcss: "https://github.com/postcss/postcss",
    tailwindcss: "https://github.com/tailwindlabs/tailwindcss",
    typescript: "https://github.com/microsoft/TypeScript"
  };
  await expect(page.locator("a[data-dependency]")).toHaveCount(Object.keys(repositories).length);
  for (const [dependency, repository] of Object.entries(repositories)) {
    const link = page.locator(`a[data-dependency="${dependency}"]`);
    await expect(link).toHaveAttribute("href", repository);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
  }
});

test("HTML editor updates a sandboxed live preview and exports JPG and sanitized SVG", async ({ page }) => {
  await navigateTo(page, "/tools/html-to-image");
  await expect(page.getByRole("heading", { name: "HTML to image", exact: true })).toBeVisible();
  await expect(page).toHaveTitle("HTML to image | Pixelcraft");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /never fetched by our server/i);

  const preview = page.frameLocator('iframe[title="HTML design live preview"]');
  await expect(preview.locator("article")).toBeVisible();
  await page.getByRole("textbox", { name: "HTML and CSS" }).fill(
    '<style>h1 { color: rgb(20, 80, 120); }</style><h1>Fresh preview</h1><script>document.body.dataset.ran = "yes";</script>'
  );
  await expect(preview.getByRole("heading", { name: "Fresh preview" })).toBeVisible();
  await expect(preview.locator("body")).not.toHaveAttribute("data-ran", "yes");

  const jpgDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JPG" }).click();
  const jpg = await jpgDownload;
  expect(jpg.suggestedFilename()).toBe("pixelcraft-design.jpg");
  const jpgPath = await jpg.path();
  expect(jpgPath).not.toBeNull();
  expect(Array.from((await readFile(jpgPath!)).subarray(0, 3))).toEqual([0xff, 0xd8, 0xff]);

  const svgDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download SVG" }).click();
  const svgFile = await svgDownload;
  expect(svgFile.suggestedFilename()).toBe("pixelcraft-design.svg");
  const svgPath = await svgFile.path();
  expect(svgPath).not.toBeNull();
  const svg = await readFile(svgPath!, "utf8");
  expect(svg).toContain("<svg");
  expect(svg).toContain("Fresh preview");
  expect(svg).not.toContain("<script");
});

test("webpage URL preview rejects private network targets without making a request", async ({ page }) => {
  await navigateTo(page, "/tools/html-to-image");
  const blockedRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith("http://127.0.0.1:3000/")) blockedRequests.push(request.url());
  });
  await page.getByRole("tab", { name: "Webpage URL" }).click();
  await page.getByRole("textbox", { name: "Webpage URL" }).fill("http://127.0.0.1:3000/");
  await page.getByRole("button", { name: "Preview URL" }).click();
  await expect(page.getByRole("status")).toHaveText("Private and reserved network addresses cannot be previewed.");
  await expect(page.getByTitle("Webpage live preview")).toHaveCount(0);
  expect(blockedRequests).toEqual([]);
});

async function openCapturePreview(page: Page, captureMode: string) {
  await page.addInitScript((mode) => {
    type CaptureTestState = {
      calls: Array<{
        audio?: boolean | MediaTrackConstraints;
        video?: boolean | MediaTrackConstraints;
        preferCurrentTab?: boolean;
      }>;
      stoppedTracks: number;
      mode: string;
    };
    const target = window as typeof window & { __captureTest?: CaptureTestState };
    target.__captureTest = { calls: [], stoppedTracks: 0, mode };
    if (mode === "unsupported") {
      Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", { configurable: true, value: undefined });
      return;
    }
    if (mode === "export-error") {
      HTMLCanvasElement.prototype.toBlob = function (callback) {
        callback(null);
      };
    }

    Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", {
      configurable: true,
      value: async (options: DisplayMediaStreamOptions & { preferCurrentTab?: boolean }) => {
        target.__captureTest!.calls.push(options);
        if (mode === "not-allowed") throw new DOMException("Permission denied", "NotAllowedError");
        if (mode === "abort") throw new DOMException("Capture cancelled", "AbortError");
        if (mode === "error") throw new Error("Synthetic capture failure");

        const iframe = document.querySelector<HTMLIFrameElement>('iframe[title="Webpage live preview"]');
        if (!iframe) throw new Error("The URL preview iframe was not mounted.");
        const rect = iframe.getBoundingClientRect();
        const scale = 2;
        const source = document.createElement("canvas");
        source.width = Math.round(window.innerWidth * scale);
        source.height = Math.round(window.innerHeight * scale);
        const context = source.getContext("2d");
        if (!context) throw new Error("Test browser does not support canvas.");
        context.fillStyle = "rgb(220, 20, 60)";
        context.fillRect(0, 0, source.width, source.height);
        context.fillStyle = "rgb(30, 190, 75)";
        context.fillRect(
          Math.floor(rect.left * scale),
          Math.floor(rect.top * scale),
          Math.ceil(rect.right * scale) - Math.floor(rect.left * scale),
          Math.ceil(rect.bottom * scale) - Math.floor(rect.top * scale)
        );

        const stream = source.captureStream(30);
        const track = stream.getVideoTracks()[0];
        const originalSettings = track.getSettings.bind(track);
        const originalStop = track.stop.bind(track);
        track.getSettings = () => ({
          ...originalSettings(),
          displaySurface: mode === "wrong-surface" ? "monitor" : "browser"
        });
        track.stop = () => {
          target.__captureTest!.stoppedTracks += 1;
          originalStop();
        };
        return stream;
      }
    });
  }, captureMode);
  await page.route("https://capture.test/**", (route) => route.fulfill({
    contentType: "text/html",
    body: "<!doctype html><title>Preview target</title><p>Cross-origin preview</p>"
  }));
  await navigateTo(page, "/tools/html-to-image");
  await page.getByRole("tab", { name: "Webpage URL" }).click();
  await expect(page.getByRole("button", { name: "Capture & download JPG" })).toHaveCount(0);
  await page.getByRole("textbox", { name: "Webpage URL" }).fill("https://capture.test/example");
  await page.getByRole("button", { name: "Preview URL" }).click();
  await expect(page.getByTitle("Webpage live preview")).toHaveAttribute("src", "https://capture.test/example");
  await expect(page.getByRole("button", { name: "Capture & download JPG" })).toBeVisible();
}

test.describe("URL browser-tab capture", () => {
  test.describe.configure({ mode: "serial" });

  test("starts only on click, crops the visible iframe, downloads JPG, and stops its stream", async ({ page }) => {
    await openCapturePreview(page, "success");
    const beforeClick = await page.evaluate(() => (window as typeof window & {
      __captureTest: { calls: unknown[] };
    }).__captureTest.calls.length);
    expect(beforeClick).toBe(0);

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Capture & download JPG" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("pixelcraft-webpage-capture.jpg");
    await expect(page.getByRole("status")).toHaveText("Webpage capture downloaded as a 1200 × 800 JPG.");

    const capture = await page.evaluate(() => (window as typeof window & {
      __captureTest: {
        calls: Array<{
          audio?: boolean | MediaTrackConstraints;
          video?: boolean | MediaTrackConstraints;
          preferCurrentTab?: boolean;
        }>;
        stoppedTracks: number;
      };
    }).__captureTest);
    expect(capture.calls).toEqual([{ video: { displaySurface: "browser" }, audio: false, preferCurrentTab: true }]);
    expect(capture.stoppedTracks).toBe(1);

    const jpgPath = await download.path();
    expect(jpgPath).not.toBeNull();
    const base64 = (await readFile(jpgPath!)).toString("base64");
    const image = await page.evaluate(async (data) => {
      const binary = atob(data);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas readback is unavailable.");
      context.drawImage(bitmap, 0, 0);
      return {
        width: bitmap.width,
        height: bitmap.height,
        center: Array.from(context.getImageData(bitmap.width / 2, bitmap.height / 2, 1, 1).data)
      };
    }, base64);
    expect([image.width, image.height]).toEqual([1200, 800]);
    expect(image.center[1]).toBeGreaterThan(150);
    expect(image.center[0]).toBeLessThan(100);
    expect(image.center[2]).toBeLessThan(110);
  });

  for (const [mode, expected] of [
    ["not-allowed", /cancelled or permission was not granted/i],
    ["abort", /cancelled or permission was not granted/i],
    ["error", /Synthetic capture failure/]
  ] as const) {
    test(`reports ${mode} capture errors without hiding them`, async ({ page }) => {
      await openCapturePreview(page, mode);
      await page.getByRole("button", { name: "Capture & download JPG" }).click();
      await expect(page.getByRole("status")).toHaveText(expected);
    });
  }

  test("rejects a non-browser surface and stops its tracks", async ({ page }) => {
    await openCapturePreview(page, "wrong-surface");
    await page.getByRole("button", { name: "Capture & download JPG" }).click();
    await expect(page.getByRole("status")).toHaveText(/choose a browser tab/i);
    await expect.poll(() => page.evaluate(() => (window as typeof window & {
      __captureTest: { stoppedTracks: number };
    }).__captureTest.stoppedTracks)).toBe(1);
  });

  test("stops the browser-tab stream when JPG encoding fails", async ({ page }) => {
    await openCapturePreview(page, "export-error");
    await page.getByRole("button", { name: "Capture & download JPG" }).click();
    await expect(page.getByRole("status")).toHaveText("The browser could not create the captured JPG.");
    await expect.poll(() => page.evaluate(() => (window as typeof window & {
      __captureTest: { stoppedTracks: number };
    }).__captureTest.stoppedTracks)).toBe(1);
  });

  test("shows a clear fallback when screen capture is unsupported", async ({ page }) => {
    await openCapturePreview(page, "unsupported");
    await page.getByRole("button", { name: "Capture & download JPG" }).click();
    await expect(page.getByRole("status")).toHaveText(/screen capture is not supported in this browser/i);
  });
});

test("mobile tool navigation preserves the selected image batch", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await uploadPng(page);
  await page.getByRole("link", { name: /Home/ }).filter({ visible: true }).first().click();
  await page.locator('a[href="/tools/resize"]').click();

  await expect(page).toHaveURL(/\/tools\/resize$/);
  await expect(page.getByRole("heading", { name: "Resize image", exact: true })).toBeVisible();
  await expect(page.getByText("pixelcraft-e2e.png", { exact: true }).first()).toBeVisible();
});

test("PNG compression selects PNG and creates a valid PNG output", async ({ page }) => {
  await uploadPng(page);
  await page.getByRole("combobox", { name: "Output format" }).filter({ visible: true }).first().click();
  await page.getByRole("option", { name: "PNG" }).click();

  const output = await processImage(page);
  await expect(page.getByRole("link", { name: "Save" })).toHaveAttribute("download", /\.png$/);
  expect(output.type).toBe("image/png");
  expect(output.signature).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(output.width).toBe(320);
  expect(output.height).toBe(240);
});

test("JPG conversion creates valid PNG, WebP, JPEG, GIF, and explicitly raster SVG files", async ({ page }) => {
  await navigateTo(page, "/tools/convert");
  await uploadJpeg(page);
  await expect(page.getByRole("region", { name: "Format preview" })).toContainText("JPG / JPEG → WebP");
  const formats = [
    { label: "PNG · lossless, transparency", name: "PNG", mime: "image/png", extension: ".png" },
    { label: "WebP · transparency", name: "WebP", mime: "image/webp", extension: ".webp" },
    { label: "JPEG · choose background", name: "JPEG", mime: "image/jpeg", extension: ".jpg" },
    { label: "GIF · palette, 1-bit transparency", name: "GIF", mime: "image/gif", extension: ".gif" },
    { label: "SVG · embedded raster, not vector", name: "SVG", mime: "image/svg+xml", extension: ".svg" }
  ];

  for (const format of formats) {
    await page.getByRole("combobox", { name: "Convert to" }).filter({ visible: true }).first().click();
    await page.getByRole("option", { name: format.label }).click();
    await expect(page.getByRole("region", { name: "Format preview" })).toContainText(`JPG / JPEG → ${format.name}`);
    const qualityLabel = format.mime === "image/png"
      ? undefined
      : format.mime === "image/gif"
        ? "GIF color detail"
        : format.mime === "image/svg+xml"
          ? "Embedded JPEG quality"
          : "Quality";
    if (qualityLabel) await expect(page.getByRole("slider", { name: qualityLabel }).filter({ visible: true }).first()).toBeVisible();
    else await expect(page.getByRole("slider", { name: "Quality", exact: true })).toHaveCount(0);
    if (format.mime === "image/gif") {
      const gifQuality = page.getByRole("slider", { name: "GIF color detail" }).filter({ visible: true }).first();
      await gifQuality.press("Home");
      await expect(gifQuality).toHaveValue("10");
    }
    const outputLink = page.getByRole("link", { name: "Save" });
    const output = await processImage(page, format.mime !== "image/svg+xml");
    await expect(outputLink).toHaveAttribute("download", new RegExp(`${format.extension.replace(".", "\\.")}$`));
    expect(output.type).toBe(format.mime);
    await expect(page.getByRole("region", { name: "Format preview" })).toContainText(format.mime);
    await expect(page.getByRole("region", { name: "Format preview" }).getByRole("img", { name: /conversion preview/ })).toBeVisible();

    if (format.mime === "image/svg+xml") {
      const href = await outputLink.getAttribute("href");
      expect(href).toBeTruthy();
      const svg = await page.evaluate(async (url) => fetch(url!).then((response) => response.text()), href);
      expect(svg).toMatch(/^<svg .*width="320" height="240"/);
      expect(svg).toContain('href="data:image/jpeg;base64,');
      expect(svg).not.toContain("<path");
    } else {
      expect([output.width, output.height]).toEqual([320, 240]);
      expect((await imageInfo(page, (await outputLink.getAttribute("href"))!)).width).toBe(320);
      if (format.mime === "image/gif") expect(output.signature.slice(0, 6)).toEqual([71, 73, 70, 56, 57, 97]);
      if (format.mime === "image/jpeg") expect(output.signature.slice(0, 2)).toEqual([255, 216]);
      if (format.mime === "image/webp") expect(output.signature.slice(0, 4)).toEqual([82, 73, 70, 70]);
      if (format.mime === "image/png") expect(output.signature).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    }
  }

  await page.getByRole("combobox", { name: "Convert to" }).filter({ visible: true }).first().click();
  await page.getByRole("option", { name: "PNG · lossless, transparency" }).click();
  await expect(page.getByRole("slider", { name: "Quality", exact: true })).toHaveCount(0);
});

test("GIF output preserves transparent pixels from transparent image inputs", async ({ page }) => {
  await navigateTo(page, "/tools/convert");
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2;
    canvas.height = 1;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    context.fillStyle = "#ff0000";
    context.fillRect(0, 0, 1, 1);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.locator('input[type="file"][aria-label="Choose image files"]').setInputFiles({
    name: "transparent.png",
    mimeType: "image/png",
    buffer: Buffer.from(base64, "base64")
  });
  await page.getByRole("combobox", { name: "Convert to" }).filter({ visible: true }).first().click();
  await page.getByRole("option", { name: "GIF · palette, 1-bit transparency" }).click();
  const gif = await processImage(page);
  expect(gif.type).toBe("image/gif");
  expect(gif.alphaPixels).toBeGreaterThan(0);
});

test("JPEG conversion fills transparent source pixels with the selected background", async ({ page }) => {
  await navigateTo(page, "/tools/convert");
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    context.fillStyle = "#ff0000";
    context.fillRect(0, 0, 32, 64);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.locator('input[type="file"][aria-label="Choose image files"]').setInputFiles({
    name: "transparent-background.png",
    mimeType: "image/png",
    buffer: Buffer.from(base64, "base64")
  });
  await page.getByRole("combobox", { name: "Convert to" }).filter({ visible: true }).first().click();
  await page.getByRole("option", { name: "JPEG · choose background" }).click();
  await page.getByLabel("JPEG background color").filter({ visible: true }).first().fill("#00ff00");

  const jpeg = await processImage(page);
  expect(jpeg.type).toBe("image/jpeg");
  expect(jpeg.alphaPixels).toBe(0);
  expect(jpeg.sample[0]).toBeLessThan(50);
  expect(jpeg.sample[1]).toBeGreaterThan(200);
  expect(jpeg.sample[2]).toBeLessThan(50);
});

test("resize and crop gestures update the preview and export dimensions; rotate and flip are reflected in output", async ({ page }) => {
  await uploadPng(page);
  const editor = page.getByRole("region", { name: "Live image editor" });

  await chooseTool(page, "Resize image");
  const resizeStatus = editor.locator('[aria-live="polite"]');
  const resizeHandle = editor.locator('[data-editor-handle="se"]');
  const beforeDrag = await resizeStatus.textContent();
  await drag(page, resizeHandle, 24, 18);
  await expect(resizeStatus).not.toHaveText(beforeDrag ?? "");
  await (await numberField(page, "Width · px")).fill("1000");
  await expect(resizeStatus).toHaveText("1000 × 750 px");
  const resized = await processImage(page);
  expect([resized.width, resized.height]).toEqual([1000, 750]);

  await chooseTool(page, "Crop image");
  const crop = editor.locator("[data-crop-move]");
  const cropLeft = await crop.evaluate((element) => (element as HTMLElement).style.left);
  await drag(page, crop, 28, 20);
  await expect.poll(() => crop.evaluate((element) => (element as HTMLElement).style.left)).not.toBe(cropLeft);
  const cropped = await processImage(page);
  expect([cropped.width, cropped.height]).toEqual([256, 192]);

  await chooseTool(page, "Rotate & flip");
  await page.getByRole("button", { name: "Rotate left 90 degrees" }).click();
  await page.getByRole("button", { name: "Rotate right 90 degrees" }).click();
  await expect(editor.locator('[aria-live="polite"]')).toContainText("90°");
  const flipHorizontal = page.getByRole("button", { name: "Flip horizontal" });
  const flipVertical = page.getByRole("button", { name: "Flip vertical" });
  await flipHorizontal.click();
  await flipVertical.click();
  await expect(flipHorizontal).toHaveAttribute("aria-pressed", "true");
  await expect(flipVertical).toHaveAttribute("aria-pressed", "true");
  const rotated = await processImage(page);
  expect([rotated.width, rotated.height]).toEqual([240, 320]);
  expect(rotated.pixelHash).not.toBe((await sourceInfo(page)).pixelHash);
});

test("watermark text and position update live, can be dragged, and appear in the exported image", async ({ page }) => {
  await uploadPng(page);
  await chooseTool(page, "Add watermark");
  const original = await sourceInfo(page);

  await page.getByLabel("Watermark text", { exact: true }).filter({ visible: true }).first().fill("LOCAL E2E");
  await (await numberField(page, "Position X · %")).fill("40");
  await (await numberField(page, "Position Y · %")).fill("45");
  const watermark = page.locator('[aria-label="Live image editor"] [data-watermark]');
  await expect(watermark).toHaveText("LOCAL E2E");
  await expect(page.locator('[aria-label="Live image editor"] [aria-live="polite"]')).toHaveText("40%, 45%");
  const previousX = await watermark.getAttribute("x");
  await drag(page, watermark, 24, 16);
  await expect.poll(() => watermark.getAttribute("x")).not.toBe(previousX);

  const output = await processImage(page);
  expect(output.type).toBe("image/png");
  expect(output.pixelHash).not.toBe(original.pixelHash);
});

test("blur and pixelation preview a draggable region and change exported pixels", async ({ page }) => {
  await uploadPng(page);
  await chooseTool(page, "Blur / pixelate");
  const original = await sourceInfo(page);
  await (await numberField(page, "Left · %")).fill("20");
  await (await numberField(page, "Top · %")).fill("15");
  await (await numberField(page, "Width · %")).fill("50");
  await (await numberField(page, "Height · %")).fill("50");

  const editor = page.locator('[aria-label="Live image editor"]');
  const region = editor.locator("[data-effect-move]");
  const initialLeft = await region.evaluate((element) => (element as HTMLElement).style.left);
  await drag(page, region, 20, 14);
  await expect.poll(() => region.evaluate((element) => (element as HTMLElement).style.left)).not.toBe(initialLeft);
  await expect(editor.locator('svg filter[id$="-blur"]')).toHaveCount(1);

  const blurred = await processImage(page);
  expect(blurred.pixelHash).not.toBe(original.pixelHash);

  await page.getByRole("combobox", { name: "Effect" }).filter({ visible: true }).first().click();
  await page.getByRole("option", { name: "Pixelate" }).click();
  await expect(editor.locator('svg image[href^="data:image/png"]')).toHaveCount(1);
  const pixelated = await processImage(page);
  expect(pixelated.pixelHash).not.toBe(blurred.pixelHash);
  expect(pixelated.type).toBe("image/png");
});

test("photo editor adjustments update the SVG preview and exported pixels", async ({ page }) => {
  await uploadPng(page);
  await chooseTool(page, "Photo editor");
  const original = await sourceInfo(page);
  const editor = page.locator('[aria-label="Live image editor"]');
  const photoFilter = editor.locator('svg filter[id$="-photo"]');
  await expect(photoFilter).toHaveCount(1);

  const brightness = page.getByRole("slider", { name: "Brightness" }).filter({ visible: true }).first();
  const contrast = page.getByRole("slider", { name: "Contrast" }).filter({ visible: true }).first();
  const saturation = page.getByRole("slider", { name: "Saturation" }).filter({ visible: true }).first();
  await brightness.press("End");
  await contrast.press("End");
  await saturation.press("End");
  await expect(brightness).toHaveValue("150");
  await expect(contrast).toHaveValue("150");
  await expect(saturation).toHaveValue("200");
  await expect(photoFilter.locator("feFuncR").first()).toHaveAttribute("slope", "1.5");
  await expect(photoFilter.locator("feFuncR").nth(1)).toHaveAttribute("slope", "1.5");
  await expect(photoFilter.locator("feColorMatrix")).toHaveAttribute("values", "2");

  const output = await processImage(page);
  expect(output.pixelHash).not.toBe(original.pixelHash);
});

test("photo editor frames, draggable sticker and text layers are included in the export", async ({ page }) => {
  await uploadPng(page);
  await chooseTool(page, "Photo editor");
  const original = await sourceInfo(page);
  const editor = page.locator('[aria-label="Live image editor"]');

  await page.getByRole("combobox", { name: "Frame preset" }).filter({ visible: true }).first().click();
  await page.getByRole("option", { name: "Polaroid" }).click();
  await expect(editor.locator('[data-frame-preview="polaroid"]')).toHaveCount(1);
  const frame = editor.locator('[data-frame-preview="polaroid"]');
  const initialFrameWidth = await frame.getAttribute("width");
  await page.getByRole("slider", { name: "Frame thickness" }).filter({ visible: true }).first().press("End");
  await expect.poll(() => frame.getAttribute("width")).not.toBe(initialFrameWidth);
  await page.getByRole("slider", { name: "Rounded corners" }).filter({ visible: true }).first().press("End");
  await expect(editor.locator('svg clipPath rect[rx="72"]')).toHaveCount(1);

  await page.getByRole("button", { name: "Add heart sticker" }).filter({ visible: true }).first().click();
  const heart = editor.locator('[data-sticker]').first();
  await expect(heart).toBeVisible();
  const initialTransform = await heart.getAttribute("transform");
  await drag(page, heart, 22, 15);
  await expect.poll(() => heart.getAttribute("transform")).not.toBe(initialTransform);

  const size = page.getByRole("slider", { name: "Sticker size" }).filter({ visible: true }).first();
  const beforeResize = await heart.getAttribute("transform");
  await size.press("End");
  await expect.poll(() => heart.getAttribute("transform")).not.toBe(beforeResize);
  const rotation = page.getByRole("slider", { name: "Sticker rotation" }).filter({ visible: true }).first();
  const beforeRotate = await heart.getAttribute("transform");
  await rotation.press("ArrowRight");
  await expect.poll(() => heart.getAttribute("transform")).not.toBe(beforeRotate);

  await page.getByRole("button", { name: "Add heart sticker" }).filter({ visible: true }).first().click();
  await expect(editor.locator('[data-sticker]')).toHaveCount(2);
  await page.getByLabel("Overlay text", { exact: true }).filter({ visible: true }).first().fill("HELLO");
  await page.getByRole("button", { name: "Add text layer" }).filter({ visible: true }).first().click();
  await expect(editor.locator('[data-sticker]')).toHaveCount(3);
  await expect(editor.locator('[data-sticker]').nth(2)).toContainText("HELLO");

  const output = await processImage(page);
  expect(output.type).toBe("image/png");
  expect(output.width).toBeGreaterThan(original.width);
  expect(output.height).toBeGreaterThan(original.height);
  expect(output.pixelHash).not.toBe(original.pixelHash);
});

test("meme caption size changes the live preview and produces matching changed exports", async ({ page }) => {
  await uploadPng(page);
  await chooseTool(page, "Meme maker");
  const original = await sourceInfo(page);
  const editor = page.locator('[aria-label="Live image editor"]');
  const caption = editor.locator('[data-meme-text="top"]');
  const originalX = await caption.getAttribute("x");
  await drag(page, caption, 22, 12);
  await expect.poll(() => caption.getAttribute("x")).not.toBe(originalX);

  const size = await numberField(page, "Text size · %");
  await size.fill("9");
  await expect(caption).toHaveAttribute("font-size", "29");
  const ninePercent = await processImage(page);
  expect(ninePercent.type).toBe("image/png");
  expect([ninePercent.width, ninePercent.height]).toEqual([320, 240]);

  await size.fill("10");
  await expect(caption).toHaveAttribute("font-size", "32");
  const tenPercent = await processImage(page);
  expect(tenPercent.width).toBe(320);
  expect(tenPercent.height).toBe(240);
  expect(tenPercent.pixelHash).not.toBe(ninePercent.pixelHash);
  expect(ninePercent.pixelHash).not.toBe(original.pixelHash);
});
