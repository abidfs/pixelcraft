"use client";

import { ChangeEvent, DragEvent, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ImageEditor } from "./image-editor";
import { defaultSettings, formatBytes, Settings, ToolDefinition, ToolId, tools } from "../lib/tools";

type Output = { blob: Blob; name: string; width: number; height: number; url: string };
type QueueItem = {
  id: string;
  file: File;
  previewUrl: string;
  output?: Output;
  status: "ready" | "processing" | "done" | "error";
  error?: string;
};
type WorkerResponse =
  | { id: number; ok: true; blob: Blob; name: string; width: number; height: number }
  | { id: number; ok: false; error: string };

function Icon({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span aria-hidden="true" className={`inline-flex items-center justify-center ${className}`}>{children}</span>;
}

function Toggle({
  checked,
  onChange,
  label
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 rounded-full transition ${checked ? "bg-accent" : "bg-slate-300"}`}
    >
      <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition ${checked ? "left-6" : "left-1"}`} />
    </button>
  );
}

function ThemedSelect({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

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
    const optionButtons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
    if (!optionButtons.length) return;
    const currentIndex = optionButtons.indexOf(current);
    const nextIndex = direction === "first"
      ? 0
      : direction === "last"
        ? optionButtons.length - 1
        : (currentIndex + direction + optionButtons.length) % optionButtons.length;
    optionButtons[nextIndex].focus();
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
    <div ref={rootRef} className="relative">
      <span id={`${id}-label`} className="mb-1.5 block text-[11px] font-medium text-slate-600">{label}</span>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-labelledby={`${id}-label ${id}-value`}
        aria-expanded={isOpen}
        aria-controls={`${id}-options`}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
        className="flex min-h-10 w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs text-ink shadow-sm transition hover:border-accent/40"
      >
        <span id={`${id}-value`} className="min-w-0 flex-1 truncate font-medium">{selectedOption?.label ?? ""}</span>
        <span aria-hidden="true" className={`text-xs text-slate-400 transition ${isOpen ? "rotate-180" : ""}`}>⌄</span>
      </button>
      {isOpen && (
        <div
          ref={menuRef}
          id={`${id}-options`}
          role="listbox"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={value === option.value}
              tabIndex={value === option.value ? 0 : -1}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
                triggerRef.current?.focus();
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                value === option.value ? "bg-accent-light font-semibold text-accent" : "text-slate-600 hover:bg-slate-50 hover:text-ink"
              }`}
            >
              <span>{option.label}</span>
              {value === option.value && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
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

function Slider({
  label,
  value,
  min,
  max,
  suffix = "",
  onChange
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center justify-between text-sm font-medium text-ink">
        {label}<span className="font-normal tabular-nums text-muted">{value}{suffix}</span>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full cursor-pointer"
      />
      <span className="mt-1 flex justify-between text-[11px] text-slate-400"><span>{min}{suffix}</span><span>{max}{suffix}</span></span>
    </label>
  );
}

export default function Home() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [activeTool, setActiveTool] = useState<ToolId>("compress");
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [items, setItems] = useState<QueueItem[]>([]);
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);
  const [previewDimensions, setPreviewDimensions] = useState<{ itemId: string; width: number; height: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showAllTools, setShowAllTools] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileToolsDialogRef = useRef<HTMLDialogElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const responseHandlers = useRef(new Map<number, (response: WorkerResponse) => void>());
  const requestId = useRef(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const selectedTool = useMemo(() => tools.find((tool) => tool.id === activeTool)!, [activeTool]);
  const previewItem = items.find((item) => item.id === previewItemId) ?? items[0];
  const previewAspect = previewItem && previewDimensions?.itemId === previewItem.id
    ? previewDimensions.width / previewDimensions.height
    : undefined;
  const availableCount = items.filter((item) => item.status === "done").length;
  const totalOriginal = items.reduce((total, item) => total + item.file.size, 0);
  const totalOutput = items.reduce((total, item) => total + (item.output?.blob.size ?? 0), 0);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      itemsRef.current.forEach((item) => {
        URL.revokeObjectURL(item.previewUrl);
        if (item.output) URL.revokeObjectURL(item.output.url);
      });
    };
  }, []);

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

  function set<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function updateSettings(patch: Partial<Settings>) {
    setSettings((current) => ({ ...current, ...patch }));
  }

  function addFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    const valid = incoming.filter((file) => file.type.startsWith("image/"));
    if (valid.length !== incoming.length) {
      setMessage("Some files were skipped. Choose image files such as JPEG, PNG, or WebP.");
    } else {
      setMessage("");
    }
    if (!valid.length) return;
    setItems((current) => [
      ...current,
      ...valid.map((file) => ({
        id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: "ready" as const
      }))
    ]);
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

  function getWorker(): Worker {
    if (!workerRef.current) {
      const worker = new Worker(new URL("../workers/image-worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const handler = responseHandlers.current.get(event.data.id);
        if (handler) {
          responseHandlers.current.delete(event.data.id);
          handler(event.data);
        }
      };
      worker.onerror = () => {
        responseHandlers.current.forEach((handler, id) => {
          responseHandlers.current.delete(id);
          handler({ id, ok: false, error: "The image worker stopped unexpectedly. Try again with a smaller image." });
        });
      };
      workerRef.current = worker;
    }
    return workerRef.current;
  }

  function processOne(item: QueueItem): Promise<WorkerResponse> {
    const id = ++requestId.current;
    return new Promise((resolve) => {
      responseHandlers.current.set(id, resolve);
      getWorker().postMessage({ id, file: item.file, tool: activeTool, settings });
    });
  }

  async function processAll() {
    const batch = items;
    if (!batch.length || !selectedTool.available) return;
    setIsProcessing(true);
    setMessage("");
    setItems((current) => current.map((item) => {
      if (item.output) URL.revokeObjectURL(item.output.url);
      return { ...item, status: "ready", output: undefined, error: undefined };
    }));
    for (const item of batch) {
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: "processing", error: undefined } : entry));
      const response = await processOne(item);
      if (response.ok) {
        const outputUrl = URL.createObjectURL(response.blob);
        setItems((current) => current.map((entry) => {
          if (entry.id !== item.id) return entry;
          if (entry.output) URL.revokeObjectURL(entry.output.url);
          return {
            ...entry,
            status: "done",
            output: { blob: response.blob, name: response.name, width: response.width, height: response.height, url: outputUrl },
            error: undefined
          };
        }));
      } else {
        setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: "error", error: response.error } : entry));
      }
    }
    setIsProcessing(false);
  }

  function removeItem(item: QueueItem) {
    URL.revokeObjectURL(item.previewUrl);
    if (item.output) URL.revokeObjectURL(item.output.url);
    setItems((current) => current.filter((entry) => entry.id !== item.id));
  }

  function clearQueue() {
    items.forEach((item) => {
      URL.revokeObjectURL(item.previewUrl);
      if (item.output) URL.revokeObjectURL(item.output.url);
    });
    setItems([]);
    setMessage("");
  }

  function downloadAll() {
    items.filter((item) => item.output).forEach((item, index) => {
      window.setTimeout(() => {
        const anchor = document.createElement("a");
        anchor.href = item.output!.url;
        anchor.download = item.output!.name;
        anchor.click();
      }, index * 120);
    });
  }

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-5 sm:px-8">
          <a href="#" className="flex items-center gap-2.5" aria-label="Pixelcraft home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-lg font-bold text-white">p</span>
            <span className="text-[17px] font-bold tracking-tight text-ink">pixelcraft<span className="text-accent">.</span></span>
          </a>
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
        </div>

        <div className="mx-auto mt-6 grid max-w-[1240px] gap-5 sm:mt-10 lg:grid-cols-[244px_minmax(0,1fr)]">
          <div className="lg:hidden">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <ToolPicker activeTool={activeTool} onSelect={setActiveTool} />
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
                {tools.filter((tool) => tool.category === category).map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setActiveTool(tool.id)}
                    aria-current={activeTool === tool.id ? "page" : undefined}
                    className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      activeTool === tool.id ? "bg-accent-light text-accent" : "text-slate-600 hover:bg-slate-50 hover:text-ink"
                    }`}
                  >
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[15px] font-semibold ${
                      activeTool === tool.id ? "bg-white text-accent shadow-sm" : "bg-slate-100 text-slate-500 group-hover:text-accent"
                    }`}>{tool.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold">{tool.name}</span>
                    </span>
                    {!tool.available && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-400">Soon</span>}
                  </button>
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
                  activeTool === "resize" ||
                  activeTool === "crop" ||
                  activeTool === "rotate" ||
                  activeTool === "watermark" ||
                  activeTool === "blur" ||
                  activeTool === "edit" ||
                  activeTool === "meme"
                ) && (
                  <ImageEditor
                    key={previewItem.id}
                    src={previewItem.previewUrl}
                    fileName={previewItem.file.name}
                    tool={activeTool}
                    settings={settings}
                    onChange={updateSettings}
                    onImageDimensions={(dimensions) => setPreviewDimensions({ itemId: previewItem.id, ...dimensions })}
                  />
                )}
                <div className="xl:hidden">
                  <ToolSettingsCard tool={activeTool} selectedTool={selectedTool} settings={settings} update={set} imageAspect={previewAspect} />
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
                        onClick={processAll}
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
                <ToolSettingsCard tool={activeTool} selectedTool={selectedTool} settings={settings} update={set} imageAspect={previewAspect} />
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
                {tools.filter((tool) => tool.category === category).map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    aria-current={activeTool === tool.id ? "page" : undefined}
                    onClick={() => {
                      setActiveTool(tool.id);
                      setShowAllTools(false);
                    }}
                    className={`flex min-h-[58px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                      activeTool === tool.id
                        ? "border-accent/30 bg-accent-light text-accent"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold">{tool.icon}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold">{tool.name}</span>
                      {!tool.available && <span className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Soon</span>}
                    </span>
                  </button>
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
  const fieldClass = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-ink outline-none transition focus:border-accent";
  const numberField = (label: string, value: number, onChange: (value: number) => void, min = 1, max = 12000, disabled = false) => (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-medium text-slate-600">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const nextValue = Number(event.target.value);
          onChange(Number.isFinite(nextValue) ? Math.max(min, Math.min(max, nextValue)) : min);
        }}
        className={`${fieldClass} disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400`}
      />
    </label>
  );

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
    return <div className="space-y-4">
      <ThemedSelect
        label="Convert to"
        value={settings.format}
        onChange={(value) => update("format", value as Settings["format"])}
        options={[
          { value: "image/webp", label: "WebP" },
          { value: "image/jpeg", label: "JPEG" },
          { value: "image/png", label: "PNG" }
        ]}
      />
      <Slider label="Quality (JPEG / WebP)" value={settings.quality} min={10} max={100} suffix="%" onChange={(value) => update("quality", value)} />
      <p className="text-[10px] leading-4 text-slate-400">PNG is lossless; the quality slider applies only to JPEG and WebP.</p>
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
