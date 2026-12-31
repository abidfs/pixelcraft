"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren
} from "react";
import { defaultSettings, type Settings, type ToolId } from "../../lib/tools";

export type ImageOutput = {
  blob: Blob;
  name: string;
  width: number;
  height: number;
  url: string;
};

export type ImageQueueItem = {
  id: string;
  file: File;
  previewUrl: string;
  output?: ImageOutput;
  status: "ready" | "processing" | "done" | "error";
  error?: string;
};

type WorkerResponse =
  | { id: number; ok: true; blob: Blob; name: string; width: number; height: number }
  | { id: number; ok: false; error: string };

type WorkspaceContextValue = {
  settings: Settings;
  items: ImageQueueItem[];
  previewItemId: string | null;
  isProcessing: boolean;
  message: string;
  setPreviewItemId: (id: string | null) => void;
  setMessage: (message: string) => void;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  addFiles: (files: FileList | File[]) => void;
  removeItem: (item: ImageQueueItem) => void;
  clearQueue: () => void;
  processAll: (tool: ToolId) => Promise<void>;
  downloadAll: () => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function ImageWorkspaceProvider({ children }: PropsWithChildren) {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [items, setItems] = useState<ImageQueueItem[]>([]);
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const workerRef = useRef<Worker | null>(null);
  const responseHandlers = useRef(new Map<number, (response: WorkerResponse) => void>());
  const requestId = useRef(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      itemsRef.current.forEach((item) => {
        URL.revokeObjectURL(item.previewUrl);
        if (item.output) URL.revokeObjectURL(item.output.url);
      });
    };
  }, []);

  function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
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

  function getWorker(): Worker {
    if (!workerRef.current) {
      const worker = new Worker(new URL("../../workers/image-worker.ts", import.meta.url), { type: "module" });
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

  function processOne(item: ImageQueueItem, tool: ToolId, currentSettings: Settings): Promise<WorkerResponse> {
    const id = ++requestId.current;
    return new Promise((resolve) => {
      responseHandlers.current.set(id, resolve);
      getWorker().postMessage({ id, file: item.file, tool, settings: currentSettings });
    });
  }

  async function processAll(tool: ToolId) {
    const batch = items;
    const currentSettings = settings;
    if (!batch.length) return;
    setIsProcessing(true);
    setMessage("");
    setItems((current) => current.map((item) => {
      if (item.output) URL.revokeObjectURL(item.output.url);
      return { ...item, status: "ready", output: undefined, error: undefined };
    }));
    for (const item of batch) {
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: "processing", error: undefined } : entry));
      const response = await processOne(item, tool, currentSettings);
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

  function removeItem(item: ImageQueueItem) {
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
    <WorkspaceContext.Provider value={{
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
    }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useImageWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useImageWorkspace must be used within ImageWorkspaceProvider.");
  return context;
}
