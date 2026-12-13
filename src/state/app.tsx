import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AiError, aiStatus, type AiStatus } from "@/lib/ai";
import { isNoteFile, titleFromFileName } from "@/lib/files";
import { store, type Note } from "@/lib/store";
import { visualizeNote } from "@/lib/visualize";
import type { Visual } from "@/lib/visuals";

/** What the main area shows: the start page, or one set of notes with its pictures. */
export type View = { kind: "home" } | { kind: "note"; id: string };

export interface Toast {
  id: number;
  message: string;
  tone?: "default" | "error";
}

interface AppState {
  ready: boolean;
  notes: Note[];
  view: View;
  /** The open note's pictures, newest first. */
  visuals: Visual[];
  /** Notes the AI is making pictures for right now. */
  working: Set<string>;
  ai: AiStatus | null;
  sidebarShown: boolean;
  pasteOpen: boolean;
  toast: Toast | null;
  open(view: View): void;
  toggleSidebar(): void;
  setPasteOpen(open: boolean): void;
  importFiles(files: File[]): Promise<void>;
  addPasted(title: string, text: string): Promise<void>;
  deleteNote(id: string): Promise<void>;
  visualize(noteId: string): Promise<void>;
  deleteVisual(id: string): Promise<void>;
  checkAi(): Promise<void>;
  showToast(message: string, tone?: Toast["tone"]): void;
}

const AppContext = createContext<AppState | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [view, setView] = useState<View>({ kind: "home" });
  const [visuals, setVisuals] = useState<Visual[]>([]);
  const [working, setWorking] = useState<Set<string>>(new Set());
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [sidebarShown, setSidebarShown] = useState(true);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  // The note on screen, for answers that arrive after the user has moved on.
  const openNote = useRef<string | null>(null);
  openNote.current = view.kind === "note" ? view.id : null;

  const showToast = useCallback((message: string, tone: Toast["tone"] = "default") => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => setToast((t) => (t?.id === id ? null : t)), tone === "error" ? 8000 : 3500);
  }, []);

  const checkAi = useCallback(async () => setAi(await aiStatus()), []);

  useEffect(() => {
    store
      .listNotes()
      .then(setNotes)
      .catch((e) => {
        console.error(e);
        showToast(String(e instanceof Error ? e.message : e), "error");
      })
      .finally(() => setReady(true));
    void checkAi();
  }, [checkAi, showToast]);

  // The open note's pictures, read again whenever another note opens.
  const viewId = view.kind === "note" ? view.id : null;
  useEffect(() => {
    setVisuals([]);
    if (!viewId) return;
    let current = true;
    store
      .listVisuals(viewId)
      .then((v) => current && setVisuals(v))
      .catch(console.error);
    return () => {
      current = false;
    };
  }, [viewId]);

  const open = useCallback((v: View) => setView(v), []);

  const importFiles = useCallback(
    async (files: File[]) => {
      const usable = files.filter(isNoteFile);
      if (usable.length < files.length) showToast("Only text and Markdown files (.txt, .md) can be added for now.", "error");
      let last: Note | null = null;
      for (const f of usable) {
        const text = await f.text();
        if (!text.trim()) continue;
        last = await store.addNote({ title: titleFromFileName(f.name), fileName: f.name, text });
      }
      if (!last) return;
      setNotes(await store.listNotes());
      setView({ kind: "note", id: last.id });
    },
    [showToast],
  );

  const addPasted = useCallback(async (title: string, text: string) => {
    const note = await store.addNote({ title: title.trim() || "Untitled notes", fileName: "", text });
    setNotes(await store.listNotes());
    setView({ kind: "note", id: note.id });
  }, []);

  const deleteNote = useCallback(async (id: string) => {
    await store.deleteNote(id);
    setNotes((n) => n.filter((x) => x.id !== id));
    setView((v) => (v.kind === "note" && v.id === id ? { kind: "home" } : v));
  }, []);

  const visualize = useCallback(
    async (noteId: string) => {
      const note = notes.find((n) => n.id === noteId);
      if (!note) return;
      setWorking((w) => new Set(w).add(noteId));
      try {
        const specs = await visualizeNote(note.title, note.text);
        const made: Visual[] = [];
        for (const spec of specs) made.push(await store.addVisual(noteId, spec));
        if (openNote.current === noteId) setVisuals((v) => [...made, ...v]);
        else showToast(`Pictures for "${note.title}" are ready.`);
      } catch (e) {
        console.error(e);
        showToast(e instanceof AiError ? `Couldn't make pictures: ${e.message}` : "Couldn't make pictures. Try again.", "error");
      } finally {
        setWorking((w) => {
          const next = new Set(w);
          next.delete(noteId);
          return next;
        });
      }
    },
    [notes, showToast],
  );

  const deleteVisual = useCallback(async (id: string) => {
    await store.deleteVisual(id);
    setVisuals((v) => v.filter((x) => x.id !== id));
  }, []);

  const value = useMemo<AppState>(
    () => ({
      ready,
      notes,
      view,
      visuals,
      working,
      ai,
      sidebarShown,
      pasteOpen,
      toast,
      open,
      toggleSidebar: () => setSidebarShown((s) => !s),
      setPasteOpen,
      importFiles,
      addPasted,
      deleteNote,
      visualize,
      deleteVisual,
      checkAi,
      showToast,
    }),
    [ready, notes, view, visuals, working, ai, sidebarShown, pasteOpen, toast, open, importFiles, addPasted, deleteNote, visualize, deleteVisual, checkAi, showToast],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
