"use client";

import { ChangeEvent, DragEvent, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImageEditor } from "./ImageEditor";
import { formatBytes, getToolPath, EditorSticker, FramePreset, Settings, StickerKind, ToolDefinition, ToolId, tools } from "../../lib/tools";
import { getToolFaqPath } from "../../lib/tool-faqs";
import { useImageWorkspace } from "../../features/image-tools/workspace-context";
import { NumberField } from "../atoms/NumberField";
import { Toggle } from "../atoms/Toggle";
import { Slider } from "../molecules/Slider";
import { ThemedSelect } from "../molecules/ThemedSelect";

function Icon({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span aria-hidden="true" className={`inline-flex items-center justify-center ${className}`}>{children}</span>;
}

function ConversionPreview({
  item,
  targetFormat
}: {
  item: { file: File; previewUrl: string; output?: { blob: Blob; name: string; width: number; height: number; url: string }; status: string; error?: string };
  targetFormat: Settings["format"];
}) {
  const [sourceDimensions, setSourceDimensions] = useState<{ width: number; height: number } | null>(null);
  const output = item.status === "done" ? item.output : undefined;
  const formatNames: Record<Settings["format"], string> = {
    "image/jpeg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WebP",
    "image/gif": "GIF",
    "image/svg+xml": "SVG"
  };
  return (
    <section aria-label="Format preview" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">Format preview</h3>
          <p className="mt-0.5 text-[10px] text-slate-500">{item.file.type === "image/jpeg" ? "JPG / JPEG" : "Original image"} → {formatNames[targetFormat]}</p>
        </div>
        <span className="rounded-full bg-accent-light px-2.5 py-1 text-[10px] font-bold text-accent">{output ? "Converted" : item.status === "processing" ? "Converting…" : "Ready to convert"}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="checker flex min-h-36 items-center justify-center overflow-hidden rounded-xl border border-slate-100 p-2">
          {/* The object URL points to a local File selected by the user. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.previewUrl}
            alt={`Original image ${item.file.name}`}
            onLoad={(event) => setSourceDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            className="max-h-48 max-w-full object-contain"
          />
        </div>
        <div className="checker flex min-h-36 items-center justify-center overflow-hidden rounded-xl border border-slate-100 p-2">
          {output ? (
            <>
              {/* The object URL points to a locally generated output Blob. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={output.url} alt={`${formatNames[targetFormat]} conversion preview`} className="max-h-48 max-w-full object-contain" />
            </>
          ) : (
            <span className="px-4 text-center text-xs text-slate-500">{item.status === "processing" ? "Rendering output preview…" : `${formatNames[targetFormat]} preview appears here after conversion`}</span>
          )}
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-3 text-[10px] text-slate-500">
        <div><span className="font-semibold text-ink">Original</span><br />{sourceDimensions ? `${sourceDimensions.width} × ${sourceDimensions.height} px` : formatBytes(item.file.size)} · {item.file.type || "unknown type"}</div>
        <div>
          <span className="font-semibold text-ink">Output details</span><br />
          {output
            ? `${output.width} × ${output.height} px · ${formatBytes(output.blob.size)} · ${output.blob.type}`
            : "Dimensions and encoded file size shown after conversion"}
        </div>
      </div>
      {output && targetFormat === "image/svg+xml" && <p className="mt-2 text-[10px] text-slate-500">SVG container with embedded raster image; it is not vector artwork.</p>}
      {item.error && <p role="alert" className="mt-2 text-[10px] text-rose-600">{item.error}</p>}
      <p aria-live="polite" className="sr-only">{item.status === "processing" ? `Converting ${item.file.name} to ${formatNames[targetFormat]}` : output ? `Converted to ${output.blob.type}; output size ${formatBytes(output.blob.size)}` : ""}</p>
    </section>
  );
}

function ToolPicker({
  activeTool,
  onSelect
}: {
  activeTool: ToolId;
  onSelect: (tool: ToolId) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedTool = tools.find((tool) => tool.id === activeTool)!;

  useEffect(() => {
    if (!isOpen) return;
    menuRef.current?.querySelector<HTMLButtonElement>('[role="option"][aria-selected="true"]')?.focus();
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [isOpen]);

  function moveFocus(current: HTMLButtonElement, direction: -1 | 1 | "first" | "last") {
    const options = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
    if (!options.length) return;
    const currentIndex = options.indexOf(current);
    const nextIndex = direction === "first"
      ? 0
      : direction === "last"
        ? options.length - 1
        : (currentIndex + direction + options.length) % options.length;
    options[nextIndex].focus();
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (event.key === "Tab") {
      setIsOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      moveFocus(
        event.target as HTMLButtonElement,
        event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : event.key === "Home" ? "first" : "last"
      );
    }
  }

  return (
    <div
      ref={rootRef}
      className="relative min-w-0 flex-1"
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls="mobile-tool-options"
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
        className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-ink shadow-sm transition hover:border-accent/40"
      >
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-light text-sm font-semibold text-accent">{selectedTool.icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{selectedTool.name}</span>
          <span className="block text-[10px] text-slate-400">{selectedTool.category}{selectedTool.available ? "" : " · Soon"}</span>
        </span>
        <span aria-hidden="true" className={`text-xs text-slate-400 transition ${isOpen ? "rotate-180" : ""}`}>⌄</span>
      </button>
      {isOpen && (
        <div
          ref={menuRef}
          id="mobile-tool-options"
          role="listbox"
          aria-label="Image tools"
          onKeyDown={onMenuKeyDown}
          className="absolute left-0 right-0 top-full z-30 mt-2 max-h-[55vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl"
        >
          {(["Essentials", "Creative", "Advanced"] as const).map((category) => (
            <div key={category} role="group" aria-label={category} className="mb-1 last:mb-0">
              <div className="px-2.5 pb-1 pt-2 text-[9px] font-bold uppercase tracking-[.14em] text-slate-400">{category}</div>
              {tools.filter((tool) => tool.category === category).map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  role="option"
                  aria-selected={activeTool === tool.id}
                  tabIndex={activeTool === tool.id ? 0 : -1}
                  disabled={!tool.available}
                  onClick={() => {
                    onSelect(tool.id);
                    setIsOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                    activeTool === tool.id ? "bg-accent-light text-accent" : "text-slate-600 hover:bg-slate-50 hover:text-ink"
                  }`}
                >
                  <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold">{tool.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold">{tool.name}</span>
                  {!tool.available && <span className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Soon</span>}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ToolWorkspace({ tool }: { tool: ToolId }) {
  const router = useRouter();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [isDragging, setIsDragging] = useState(false);
  const [showAllTools, setShowAllTools] = useState(false);
  const [previewDimensions, setPreviewDimensions] = useState<{ itemId: string; width: number; height: number } | null>(null);
  const {
    settings,
    items,
    previewItemId,
    isProcessing,
    message,
    setPreviewItemId,
    setMessage,
    setSetting,
    updateSettings,
    addFiles,
    removeItem,
    clearQueue,
    processAll,
    downloadAll
  } = useImageWorkspace();
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileToolsDialogRef = useRef<HTMLDialogElement>(null);

  const selectedTool = tools.find((entry) => entry.id === tool)!;
  const previewItem = items.find((item) => item.id === previewItemId) ?? items[0];
  const previewAspect = previewItem && previewDimensions?.itemId === previewItem.id
    ? previewDimensions.width / previewDimensions.height
    : undefined;
  const availableCount = items.filter((item) => item.status === "done").length;
  const totalOriginal = items.reduce((total, item) => total + item.file.size, 0);
  const totalOutput = items.reduce((total, item) => total + (item.output?.blob.size ?? 0), 0);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("pixelcraft-theme");
    const initialTheme =
      savedTheme === "dark" || savedTheme === "light"
        ? savedTheme
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    setTheme(initialTheme);
    document.documentElement.dataset.theme = initialTheme;
  }, []);

  useEffect(() => {
    const dialog = mobileToolsDialogRef.current;
    if (!dialog) return;
    if (showAllTools && !dialog.open) dialog.showModal();
    if (!showAllTools && dialog.open) dialog.close();
  }, [showAllTools]);

  function toggleTheme() {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem("pixelcraft-theme", nextTheme);
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addFiles(event.target.files);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    addFiles(event.dataTransfer.files);
  }

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Pixelcraft home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-lg font-bold text-white">p</span>
            <span className="text-[17px] font-bold tracking-tight text-ink">pixelcraft<span className="text-accent">.</span></span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex" aria-label="Main navigation">
            <a href="#tools" className="transition hover:text-accent">Tools</a>
            <a href="#how-it-works" className="transition hover:text-accent">How it works</a>
            <a href="#privacy" className="transition hover:text-accent">Privacy</a>
          </nav>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              aria-pressed={theme === "dark"}
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 shadow-sm transition hover:border-accent/40 hover:text-accent"
            >
              <span aria-hidden="true" className="text-sm">{theme === "light" ? "☾" : "☀"}</span>
              <span className="hidden sm:inline">{theme === "light" ? "Dark" : "Light"}</span>
            </button>
            <div className="flex items-center gap-2 rounded-full bg-accent-light px-3 py-1.5 text-xs font-semibold text-accent">
              <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-40" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" /></span>
              100% on-device
            </div>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-[1440px] px-5 pb-8 pt-6 sm:px-8 sm:pt-14">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-white px-3 py-1.5 text-xs font-semibold text-accent shadow-sm sm:mb-4">
            <Icon className="text-sm">✳</Icon> YOUR IMAGES NEVER LEAVE YOUR DEVICE
          </div>
          <h1 className="text-3xl font-semibold tracking-[-.045em] text-ink sm:text-[52px] sm:leading-[1.08]">
            Good images. <span className="text-accent">No upload.</span>
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:mt-4 sm:text-lg sm:leading-7">
            The image tools you need, running privately in your browser. Pick a tool, drop in your files, and make something good.
          </p>
          <Link
            href={getToolFaqPath(tool)}
            className="mt-3 inline-flex text-sm font-semibold text-accent underline-offset-4 hover:underline"
          >
            Read the {selectedTool.name} FAQ and how-to guide
          </Link>
        </div>

        <div className="mx-auto mt-6 grid max-w-[1240px] gap-5 sm:mt-10 lg:grid-cols-[244px_minmax(0,1fr)]">
          <div className="lg:hidden">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <ToolPicker activeTool={tool} onSelect={(selectedTool) => router.push(getToolPath(selectedTool))} />
                <button
                  type="button"
                  onClick={() => setShowAllTools(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-ink shadow-sm transition hover:border-accent/40 hover:text-accent"
                >
                  <span aria-hidden="true">☷</span>
                  All tools
                </button>
              </div>
            </div>
          </div>

          <aside id="tools" className="hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-card lg:sticky lg:top-[88px] lg:block lg:h-fit">
            <div className="px-3 pb-2 pt-2 text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">Your toolkit</div>
            {(["Essentials", "Creative", "Advanced"] as const).map((category) => (
              <div key={category} className="mb-2">
                <div className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400">{category}</div>
                {tools.filter((tool) => tool.category === category).map((entry) => (
                  entry.available ? (
                    <Link
                      key={entry.id}
                      href={getToolPath(entry.id)}
                      aria-current={tool === entry.id ? "page" : undefined}
                      className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                        tool === entry.id ? "bg-accent-light text-accent" : "text-slate-600 hover:bg-slate-50 hover:text-ink"
                      }`}
                    >
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[15px] font-semibold ${
                        tool === entry.id ? "bg-white text-accent shadow-sm" : "bg-slate-100 text-slate-500 group-hover:text-accent"
                      }`}>{entry.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">{entry.name}</span>
                      </span>
                    </Link>
                  ) : (
                    <button key={entry.id} type="button" disabled aria-disabled="true" className="group flex w-full cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2.5 text-left text-slate-400 opacity-70">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[15px] font-semibold">{entry.icon}</span>
                      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{entry.name}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide">Soon</span>
                    </button>
                  )
                ))}
              </div>
            ))}
            <div className="mx-2 mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-3 py-3 text-center">
              <span className="text-[9px] font-bold uppercase tracking-[.14em] text-slate-400">A little room for later</span>
              <div className="mt-1 text-[11px] leading-4 text-slate-400">Ad space, only when you’re ready.</div>
            </div>
          </aside>

          <section className="min-w-0">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="mb-1 text-[11px] font-bold uppercase tracking-[.14em] text-accent">{selectedTool.category} tool</div>
                <h2 className="text-2xl font-semibold tracking-tight text-ink">{selectedTool.name}</h2>
                <p className="mt-1 text-sm text-slate-500">{selectedTool.description}</p>
              </div>
              {items.length > 0 && (
                <div className="flex items-center gap-2">
                  <button type="button" onClick={clearQueue} disabled={isProcessing} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-white hover:text-ink disabled:opacity-40">Clear all</button>
                  {availableCount > 0 && <button type="button" onClick={downloadAll} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-ink shadow-sm transition hover:border-accent/40">Download all</button>}
                </div>
              )}
            </div>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
              <div className="min-w-0 space-y-4">
                <div
                  onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={onDrop}
                  className={`relative flex min-h-[226px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed p-6 text-center transition ${
                    isDragging ? "border-accent bg-accent-light/60" : "border-slate-300 bg-white hover:border-slate-400"
                  }`}
                >
                  <input ref={inputRef} type="file" accept="image/*" multiple onChange={onInputChange} className="sr-only" aria-label="Choose image files" />
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-light text-xl text-accent">↑</div>
                  <div className="text-[15px] font-semibold text-ink">Drop images to get started</div>
                  <p className="mt-1 text-xs text-slate-500">Add one image or a whole batch. Nothing gets uploaded.</p>
                  <button type="button" onClick={() => inputRef.current?.click()} className="mt-4 rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#195c56]">
                    Choose images
                  </button>
                  <div className="mt-3 text-[10px] text-slate-400">JPEG · PNG · WebP · GIF · Other formats supported by your browser</div>
                </div>
                {message && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">{message}</p>}
                {previewItem && (
                  tool === "resize" ||
                  tool === "crop" ||
                  tool === "rotate" ||
                  tool === "watermark" ||
                  tool === "blur" ||
                  tool === "edit" ||
                  tool === "meme"
                ) && (
                  <ImageEditor
                    key={previewItem.id}
                    src={previewItem.previewUrl}
                    fileName={previewItem.file.name}
                    tool={tool}
                    settings={settings}
                    onChange={updateSettings}
                    onImageDimensions={(dimensions) => setPreviewDimensions({ itemId: previewItem.id, ...dimensions })}
                  />
                )}
                {previewItem && tool === "convert" && (
                  <ConversionPreview key={previewItem.id} item={previewItem} targetFormat={settings.format} />
                )}
                <div className="xl:hidden">
                  <ToolSettingsCard tool={tool} selectedTool={selectedTool} settings={settings} update={setSetting} imageAspect={previewAspect} />
                </div>

                {items.length > 0 ? (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <div className="text-sm font-semibold text-ink">Your images <span className="ml-1 font-normal text-slate-400">({items.length})</span></div>
                      <div className="text-[11px] tabular-nums text-slate-400">{formatBytes(totalOriginal)} total</div>
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {items.map((item) => (
                        <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setPreviewItemId(item.id)}
                            aria-label={`Preview ${item.file.name}`}
                            aria-pressed={(previewItem?.id ?? items[0]?.id) === item.id}
                            className={`checker flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-100 ${previewItem?.id === item.id ? "ring-2 ring-accent ring-offset-1" : ""}`}
                          >
                            {/* The object URL points to a local File selected by the user. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={item.output?.url ?? item.previewUrl} alt="" className="max-h-full max-w-full object-contain" />
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-semibold text-ink">{item.file.name}</div>
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              {item.output ? `${item.output.width} × ${item.output.height} · ${formatBytes(item.output.blob.size)}` : formatBytes(item.file.size)}
                              {item.output && item.output.blob.size < item.file.size && <span className="ml-1.5 font-semibold text-accent">−{Math.round((1 - item.output.blob.size / item.file.size) * 100)}%</span>}
                            </div>
                            {item.error && <div role="alert" className="mt-1 text-[10px] text-rose-600">{item.error}</div>}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {item.status === "processing" && <span className="text-[10px] font-medium text-accent">Working…</span>}
                            {item.status === "done" && (
                              <a href={item.output!.url} download={item.output!.name} className="rounded-md bg-accent-light px-2.5 py-1.5 text-[10px] font-bold text-accent hover:bg-emerald-100">Save</a>
                            )}
                            {item.status === "ready" && <span className="text-[10px] text-slate-400">Ready</span>}
                            {!isProcessing && <button type="button" onClick={() => removeItem(item)} aria-label={`Remove ${item.file.name}`} className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-ink">×</button>}
                          </div>
                        </li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3">
                      <div className="text-[11px] text-slate-500">
                        {availableCount ? <span>Processed {availableCount} of {items.length} · output {formatBytes(totalOutput)}</span> : <span>Files stay in this tab and on this device.</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => processAll(tool)}
                        disabled={isProcessing || !selectedTool.available || items.length === 0}
                        className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white transition hover:bg-[#195c56] disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        {isProcessing ? "Processing batch…" : availableCount ? "Process again" : `Process ${items.length > 1 ? `${items.length} images` : "image"}`}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="hidden rounded-xl border border-slate-200/80 bg-white/60 px-4 py-3 text-xs text-slate-500 sm:block">
                    <span className="font-semibold text-ink">A good place to start:</span> Add your images above, then make the output yours with the settings on the right.
                  </div>
                )}
              </div>

              <div className="hidden xl:block">
                <ToolSettingsCard tool={tool} selectedTool={selectedTool} settings={settings} update={setSetting} imageAspect={previewAspect} />
              </div>
            </div>
          </section>
        </div>

        <dialog
          ref={mobileToolsDialogRef}
          aria-labelledby="all-tools-title"
          onCancel={() => setShowAllTools(false)}
          onClose={() => setShowAllTools(false)}
          className="mobile-tools-dialog fixed inset-x-0 bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-4 shadow-2xl lg:hidden"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[.14em] text-accent">Pixelcraft tools</div>
              <h2 id="all-tools-title" className="mt-1 text-xl font-semibold text-ink">All tools</h2>
            </div>
            <button type="button" onClick={() => setShowAllTools(false)} aria-label="Close all tools" className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-lg text-slate-600 hover:bg-slate-200">×</button>
          </div>
          {(["Essentials", "Creative", "Advanced"] as const).map((category) => (
            <section key={category} className="mb-4">
              <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">{category}</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {tools.filter((entry) => entry.category === category).map((entry) => (
                  entry.available ? (
                    <Link
                      key={entry.id}
                      href={getToolPath(entry.id)}
                      aria-current={tool === entry.id ? "page" : undefined}
                      onClick={() => setShowAllTools(false)}
                      className={`flex min-h-[58px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                        tool === entry.id
                          ? "border-accent/30 bg-accent-light text-accent"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold">{entry.icon}</span>
                      <span className="min-w-0 truncate text-xs font-semibold">{entry.name}</span>
                    </Link>
                  ) : (
                    <button key={entry.id} type="button" disabled className="flex min-h-[58px] cursor-not-allowed items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-2 text-left text-slate-400 opacity-70">
                      <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold">{entry.icon}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold">{entry.name}</span>
                        <span className="text-[9px] font-bold uppercase tracking-wide">Soon</span>
                      </span>
                    </button>
                  )
                ))}
              </div>
            </section>
          ))}
        </dialog>

        <section id="how-it-works" className="mx-auto mt-14 max-w-[1240px] border-t border-slate-200 pt-8">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ["01", "Choose a tool", "Pick the image task that fits what you need."],
              ["02", "Add your images", "Drop in one file or batch-process a few together."],
              ["03", "Save your result", "Your browser does the work. Save the finished file."]
            ].map(([number, title, detail]) => (
              <div key={number} className="flex gap-3 px-1">
                <span className="text-xs font-bold tracking-wide text-accent">{number}</span>
                <div><h3 className="text-xs font-semibold text-ink">{title}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p></div>
              </div>
            ))}
          </div>
        </section>
        <div id="privacy" className="mx-auto mt-9 max-w-[1240px] rounded-xl border border-emerald-100 bg-emerald-50/70 px-4 py-3 text-center text-[11px] leading-5 text-emerald-900">
          <strong>Local means local.</strong> Files are read directly by your browser and processed on your device. Pixelcraft has no image-upload endpoint.
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-5 py-5 text-[10px] text-slate-400 sm:flex-row sm:px-8">
          <span>© 2026 Pixelcraft. Made for your pixels, and your privacy.</span>
          <span>Built to work quietly in your browser.</span>
        </div>
      </footer>
    </main>
  );
}

function ToolSettingsCard({
  tool,
  selectedTool,
  settings,
  update,
  imageAspect
}: {
  tool: ToolId;
  selectedTool: ToolDefinition;
  settings: Settings;
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  imageAspect?: number;
}) {
  return (
    <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Fine-tune</h3>
        <span className="rounded-md bg-slate-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-slate-500">{selectedTool.available ? "Settings" : "Not ready"}</span>
      </div>
      {!selectedTool.available ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-white text-lg text-slate-500 shadow-sm">{selectedTool.icon}</div>
          <div className="text-sm font-semibold text-ink">Not available yet</div>
          <p className="mt-1 text-xs leading-5 text-slate-500">{selectedTool.description} This tool will only be enabled when its processing can run locally and the capability is ready.</p>
          {tool === "remove-bg" || tool === "upscale" ? <p className="mt-2 text-[11px] font-medium text-slate-600">No image data will be sent to a server as a fallback.</p> : null}
        </div>
      ) : (
        <SettingsPanel tool={tool} settings={settings} update={update} imageAspect={imageAspect} />
      )}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex gap-2.5">
          <span className="mt-0.5 text-sm text-accent">♧</span>
          <p className="text-[11px] leading-[1.6] text-slate-500"><strong className="font-semibold text-ink">Private by design.</strong> Processing runs in a local web worker. Your image bytes are never sent to our servers.</p>
        </div>
      </div>
    </aside>
  );
}

function SettingsPanel({
  tool,
  settings,
  update,
  imageAspect
}: {
  tool: ToolId;
  settings: Settings;
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  imageAspect?: number;
}) {
  const [stickerText, setStickerText] = useState("Your text");
  const fieldClass = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none transition focus:border-accent";
  const numberField = (label: string, value: number, onChange: (value: number) => void, min = 1, max = 12000, disabled = false) => (
    <NumberField label={label} value={value} onChange={onChange} min={min} max={max} disabled={disabled} />
  );
  const selectedSticker = settings.stickers.find((sticker) => sticker.id === settings.selectedStickerId);

  function addSticker(kind: StickerKind, text = "") {
    const colors: Record<StickerKind, string> = {
      heart: "#fb7185",
      star: "#facc15",
      sparkle: "#38bdf8",
      smile: "#f59e0b",
      flower: "#a78bfa",
      text: "#ffffff"
    };
    const offset = settings.stickers.length % 3;
    const sticker: EditorSticker = {
      id: `sticker-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      kind,
      x: 50 + (offset - 1) * 18,
      y: 50 + (offset - 1) * 15,
      size: kind === "text" ? 20 : 18,
      rotation: 0,
      text,
      color: colors[kind]
    };
    update("stickers", [...settings.stickers, sticker]);
    update("selectedStickerId", sticker.id);
  }

  function updateSelectedSticker(patch: Partial<EditorSticker>) {
    if (!selectedSticker) return;
    update("stickers", settings.stickers.map((sticker) => sticker.id === selectedSticker.id ? { ...sticker, ...patch } : sticker));
  }

  if (tool === "compress") {
    return <div className="space-y-5">
      <Slider label="Quality" value={settings.quality} min={10} max={100} suffix="%" onChange={(value) => update("quality", value)} />
      <ThemedSelect
        label="Output format"
        value={settings.format}
        onChange={(value) => update("format", value as Settings["format"])}
        options={[
          { value: "image/webp", label: "WebP · usually smallest" },
          { value: "image/jpeg", label: "JPEG" },
          { value: "image/png", label: "PNG" }
        ]}
      />
      <p className="text-[10px] leading-4 text-slate-400">PNG is lossless; the quality slider applies only to JPEG and WebP.</p>
      <p className="text-[10px] leading-4 text-slate-400">The browser encodes the output locally. Some file types may not be supported by every browser.</p>
    </div>;
  }
  if (tool === "resize") {
    const derivedHeight = imageAspect
      ? Math.max(1, Math.min(12000, Math.round(settings.width / imageAspect)))
      : settings.height;
    return <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {numberField("Width · px", settings.width, (value) => update("width", value))}
        {numberField("Height · px", derivedHeight, (value) => update("height", value), 1, 12000, settings.keepAspect && imageAspect !== undefined)}
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="text-xs text-slate-600">Keep aspect ratio</span>
        <Toggle
          label="Keep aspect ratio"
          checked={settings.keepAspect}
          onChange={(value) => {
            if (!value && imageAspect) update("height", derivedHeight);
            update("keepAspect", value);
          }}
        />
      </div>
      <p className="text-[10px] leading-4 text-slate-400">With aspect ratio on, height is calculated from the width for each image.</p>
    </div>;
  }
  if (tool === "crop") {
    return <div className="space-y-3">
      <p className="text-[10px] leading-4 text-slate-500">Set the crop rectangle as percentages of each image. Values are clamped to image bounds.</p>
      <div className="grid grid-cols-2 gap-2">{numberField("Left · %", settings.cropX, (value) => update("cropX", value), 0, 99)}{numberField("Top · %", settings.cropY, (value) => update("cropY", value), 0, 99)}{numberField("Width · %", settings.cropWidth, (value) => update("cropWidth", value), 1, 100)}{numberField("Height · %", settings.cropHeight, (value) => update("cropHeight", value), 1, 100)}</div>
    </div>;
  }
  if (tool === "convert") {
    const qualityLabel = settings.format === "image/gif"
      ? "GIF color detail"
      : settings.format === "image/svg+xml"
        ? "Embedded JPEG quality"
        : settings.format === "image/png"
          ? undefined
          : "Quality";
    return <div className="space-y-4">
      <ThemedSelect
        label="Convert to"
        value={settings.format}
        onChange={(value) => update("format", value as Settings["format"])}
        options={[
          { value: "image/png", label: "PNG · lossless, transparency" },
          { value: "image/webp", label: "WebP · transparency" },
          { value: "image/jpeg", label: "JPEG · choose background" },
          { value: "image/gif", label: "GIF · palette, 1-bit transparency" },
          { value: "image/svg+xml", label: "SVG · embedded raster, not vector" }
        ]}
      />
      {qualityLabel && <Slider label={qualityLabel} value={settings.quality} min={10} max={100} suffix="%" onChange={(value) => update("quality", value)} />}
      {settings.format === "image/jpeg" && (
        <label className="flex items-center justify-between gap-3 text-[11px] font-medium text-slate-600">
          <span>Background for transparency</span>
          <input
            aria-label="JPEG background color"
            type="color"
            value={settings.backgroundColor}
            onChange={(event) => update("backgroundColor", event.target.value)}
            className="h-8 w-12 cursor-pointer rounded border border-slate-200 bg-white p-1"
          />
        </label>
      )}
      <p className="text-[10px] leading-4 text-slate-400">
        {settings.format === "image/png"
          ? "PNG exports losslessly and keeps transparency."
          : settings.format === "image/webp"
            ? "WebP quality controls lossy compression; transparency is retained."
            : settings.format === "image/jpeg"
              ? "JPEG is opaque; transparent source pixels are filled with the selected background."
              : settings.format === "image/gif"
                ? "GIF is limited to 256 colors and binary transparency; quality changes its palette detail."
                  : "SVG contains an embedded raster image, not vectorized artwork. JPEG input uses the selected quality; other sources embed as PNG to preserve transparency."}
      </p>
      <p className="text-[10px] leading-4 text-slate-400">Conversion runs on this device. Unsupported browser encoders are reported instead of silently changing the output format.</p>
    </div>;
  }
  if (tool === "rotate") {
    return <div className="space-y-4">
      <ThemedSelect
        label="Rotation"
        value={String(settings.rotation)}
        onChange={(value) => update("rotation", Number(value))}
        options={[
          { value: "0", label: "No rotation" },
          { value: "90", label: "90° clockwise" },
          { value: "180", label: "180°" },
          { value: "270", label: "90° counter-clockwise" }
        ]}
      />
      <div className="flex items-center justify-between border-t border-slate-100 pt-3"><span className="text-xs text-slate-600">Flip horizontally</span><Toggle label="Flip horizontally" checked={settings.flipX} onChange={(value) => update("flipX", value)} /></div>
      <div className="flex items-center justify-between border-t border-slate-100 pt-3"><span className="text-xs text-slate-600">Flip vertically</span><Toggle label="Flip vertically" checked={settings.flipY} onChange={(value) => update("flipY", value)} /></div>
    </div>;
  }

  if (tool === "watermark") {
    return <div className="space-y-4">
      <label className="block"><span className="mb-1.5 block text-[11px] font-medium text-slate-600">Watermark text</span><input maxLength={100} value={settings.watermark} onChange={(event) => update("watermark", event.target.value)} className={fieldClass} /></label>
      <Slider label="Opacity" value={settings.watermarkOpacity} min={5} max={100} suffix="%" onChange={(value) => update("watermarkOpacity", value)} />
      <div className="grid grid-cols-2 gap-2">
        {numberField("Position X · %", settings.watermarkX, (value) => update("watermarkX", value), 0, 100)}
        {numberField("Position Y · %", settings.watermarkY, (value) => update("watermarkY", value), 0, 100)}
        {numberField("Text size · %", settings.watermarkSize, (value) => update("watermarkSize", value), 1, 40)}
      </div>
      <p className="text-[10px] leading-4 text-slate-400">Drag the watermark on the preview to place it. Position values are percentages of the image.</p>
    </div>;
  }
  if (tool === "blur") {
    return <div className="space-y-4">
      <ThemedSelect
        label="Effect"
        value={settings.effect}
        onChange={(value) => update("effect", value as Settings["effect"])}
        options={[
          { value: "blur", label: "Blur" },
          { value: "pixelate", label: "Pixelate" }
        ]}
      />
      <Slider label={settings.effect === "blur" ? "Blur strength" : "Pixel size"} value={settings.strength} min={2} max={30} suffix={settings.effect === "blur" ? " px" : ""} onChange={(value) => update("strength", value)} />
      <div className="grid grid-cols-2 gap-2">
        {numberField("Left · %", settings.effectX, (value) => {
          update("effectX", value);
          update("effectWidth", Math.min(settings.effectWidth, 100 - value));
        }, 0, 99)}
        {numberField("Top · %", settings.effectY, (value) => {
          update("effectY", value);
          update("effectHeight", Math.min(settings.effectHeight, 100 - value));
        }, 0, 99)}
        {numberField("Width · %", settings.effectWidth, (value) => update("effectWidth", value), 1, 100 - settings.effectX)}
        {numberField("Height · %", settings.effectHeight, (value) => update("effectHeight", value), 1, 100 - settings.effectY)}
      </div>
      <p className="text-[10px] leading-4 text-slate-400">Drag inside the highlighted region to move it, or use the handles to resize it.</p>
    </div>;
  }
  if (tool === "edit") {
    return <div className="space-y-4">
      <Slider label="Brightness" value={settings.brightness} min={50} max={150} suffix="%" onChange={(value) => update("brightness", value)} />
      <Slider label="Contrast" value={settings.contrast} min={50} max={150} suffix="%" onChange={(value) => update("contrast", value)} />
      <Slider label="Saturation" value={settings.saturation} min={0} max={200} suffix="%" onChange={(value) => update("saturation", value)} />
      <div className="border-t border-slate-100 pt-4">
        <div className="mb-3 text-[11px] font-semibold text-ink">Frames</div>
        <ThemedSelect
          label="Frame preset"
          value={settings.frame}
          onChange={(value) => update("frame", value as FramePreset)}
          options={[
            { value: "none", label: "No frame" },
            { value: "classic", label: "Classic border" },
            { value: "polaroid", label: "Polaroid" },
            { value: "double", label: "Double line" },
            { value: "film", label: "Film strip" },
            { value: "rounded", label: "Rounded corners" }
          ]}
        />
        {settings.frame !== "none" && (
          <div className="mt-3 space-y-3">
            <Slider label="Frame thickness" value={settings.frameThickness} min={1} max={12} suffix="%" onChange={(value) => update("frameThickness", value)} />
            <label className="flex items-center justify-between gap-3 text-[11px] font-medium text-slate-600">
              <span>Frame color</span>
              <input type="color" aria-label="Frame color" value={settings.frameColor} onChange={(event) => update("frameColor", event.target.value)} className="h-8 w-12 cursor-pointer rounded border border-slate-200 bg-white p-1" />
            </label>
            <Slider label="Rounded corners" value={settings.cornerRadius} min={0} max={30} suffix="%" onChange={(value) => update("cornerRadius", value)} />
          </div>
        )}
      </div>
      <div className="border-t border-slate-100 pt-4">
        <div className="mb-3 text-[11px] font-semibold text-ink">Stickers & text layers</div>
        <div className="grid grid-cols-3 gap-2">
          {([
            ["heart", "Heart"],
            ["star", "Star"],
            ["sparkle", "Sparkle"],
            ["smile", "Smile"],
            ["flower", "Flower"]
          ] as const).map(([kind, label]) => (
            <button key={kind} type="button" aria-label={`Add ${label.toLowerCase()} sticker`} onClick={() => addSticker(kind)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-[10px] font-semibold text-slate-600 hover:border-accent/50 hover:text-accent">
              {label}
            </button>
          ))}
        </div>
        <label className="mt-3 block">
          <span className="mb-1.5 block text-[10px] font-medium text-slate-600">Overlay text</span>
          <input
            aria-label="Overlay text"
            maxLength={80}
            value={selectedSticker?.kind === "text" ? selectedSticker.text : stickerText}
            onChange={(event) => selectedSticker?.kind === "text" ? updateSelectedSticker({ text: event.target.value }) : setStickerText(event.target.value)}
            className={fieldClass}
          />
        </label>
        <button type="button" onClick={() => addSticker("text", stickerText)} className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[10px] font-semibold text-slate-600 hover:border-accent/50 hover:text-accent">Add text layer</button>
        {selectedSticker && (
          <div className="mt-3 space-y-3 rounded-xl border border-accent/20 bg-accent-light/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[10px] font-semibold text-ink">Selected: {selectedSticker.kind === "text" ? selectedSticker.text || "Text" : selectedSticker.kind}</span>
              <button type="button" onClick={() => { update("stickers", settings.stickers.filter((sticker) => sticker.id !== selectedSticker.id)); update("selectedStickerId", null); }} className="shrink-0 text-[10px] font-semibold text-rose-600 hover:underline">Remove</button>
            </div>
            <Slider label="Sticker size" value={selectedSticker.size} min={8} max={50} suffix="%" onChange={(value) => updateSelectedSticker({ size: value })} />
            <Slider label="Sticker rotation" value={selectedSticker.rotation} min={0} max={360} suffix="°" onChange={(value) => updateSelectedSticker({ rotation: value })} />
            <label className="flex items-center justify-between gap-3 text-[10px] font-medium text-slate-600">
              <span>Sticker color</span>
              <input type="color" aria-label="Sticker color" value={selectedSticker.color} onChange={(event) => updateSelectedSticker({ color: event.target.value })} className="h-8 w-12 cursor-pointer rounded border border-slate-200 bg-white p-1" />
            </label>
          </div>
        )}
        <p className="mt-2 text-[10px] leading-4 text-slate-400">Add the same sticker more than once, then drag it on the preview. Select a layer to resize, rotate, recolor, or remove it.</p>
      </div>
      <p className="text-[10px] leading-4 text-slate-400">Adjustments are applied by the browser canvas filter engine.</p>
    </div>;
  }
  if (tool === "meme") {
    return <div className="space-y-3">
      <label className="block"><span className="mb-1.5 block text-[11px] font-medium text-slate-600">Top caption</span><input maxLength={80} value={settings.topText} onChange={(event) => update("topText", event.target.value)} className={fieldClass} /></label>
      <label className="block"><span className="mb-1.5 block text-[11px] font-medium text-slate-600">Bottom caption</span><input maxLength={80} value={settings.bottomText} onChange={(event) => update("bottomText", event.target.value)} className={fieldClass} /></label>
      {numberField("Text size · %", settings.memeFontSize, (value) => update("memeFontSize", value), 1, 40)}
      <div className="grid grid-cols-2 gap-2">
        {numberField("Top X · %", settings.memeTopX, (value) => update("memeTopX", value), 0, 100)}
        {numberField("Top Y · %", settings.memeTopY, (value) => update("memeTopY", value), 0, 100)}
        {numberField("Bottom X · %", settings.memeBottomX, (value) => update("memeBottomX", value), 0, 100)}
        {numberField("Bottom Y · %", settings.memeBottomY, (value) => update("memeBottomY", value), 0, 100)}
      </div>
      <p className="text-[10px] leading-4 text-slate-400">Drag either caption on the preview to reposition it. Classic outlined text is rendered in the browser.</p>
    </div>;
  }
  return null;
}
