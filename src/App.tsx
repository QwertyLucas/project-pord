import { FileUp } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppProvider, useApp } from "@/state/app";
import { NOTE_EXTENSIONS } from "@/lib/files";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Dock } from "./components/Dock";
import { Home } from "./components/Home";
import { NoteView } from "./components/NoteView";
import { PasteDialog } from "./components/PasteDialog";
import { Sidebar } from "./components/Sidebar";
import { Toast } from "./components/Toast";
import { TooltipProvider } from "./components/ui";

export default function App() {
  return (
    <AppProvider>
      <TooltipProvider delayDuration={400} skipDelayDuration={150}>
        <Shell />
      </TooltipProvider>
    </AppProvider>
  );
}

function Shell() {
  const app = useApp();
  // The latest app state, for window listeners that would otherwise be taken off and put back on every render.
  const appRef = useRef(app);
  appRef.current = app;
  const fileInput = useRef<HTMLInputElement>(null);
  const openUpload = useCallback(() => fileInput.current?.click(), []);
  const importFiles = useCallback((files: File[]) => void appRef.current.importFiles(files), []);
  const dragging = useFileDrop(importFiles);

  // Shortcuts are accelerators: each one also has a button in the dock.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      if (e.key === "o") {
        e.preventDefault();
        openUpload();
      } else if (e.key === "\\") {
        e.preventDefault();
        appRef.current.toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openUpload]);

  return (
    <div className="relative flex h-full">
      {app.sidebarShown && <Sidebar />}
      <main className="min-w-0 flex-1 overflow-y-auto">
        {app.view.kind === "note" ? <NoteView id={app.view.id} /> : <Home onUpload={openUpload} />}
      </main>

      <Dock onUpload={openUpload} />
      <Toast />
      <PasteDialog />
      <ConfirmDialog />

      <input
        ref={fileInput}
        type="file"
        multiple
        accept={NOTE_EXTENSIONS.join(",")}
        className="hidden"
        onChange={(e) => {
          importFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />

      {dragging && (
        <div className="animate-fade-in pointer-events-none absolute inset-3 z-50 flex flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-primary bg-primary-soft">
          <FileUp className="size-8 text-primary" />
          <p className="mt-2 text-[15px] font-medium">Drop to add your notes</p>
        </div>
      )}
    </div>
  );
}

/** Whether files are being dragged over the window; `onFiles` gets them when they're dropped. */
function useFileDrop(onFiles: (files: File[]) => void) {
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      onFiles(Array.from(e.dataTransfer?.files ?? []));
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, [onFiles]);
  return dragging;
}
