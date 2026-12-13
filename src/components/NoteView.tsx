import { Sparkles, Trash2 } from "lucide-react";
import { useApp } from "@/state/app";
import { timeAgo } from "@/lib/utils";
import { confirmThen } from "./ConfirmDialog";
import { Button, IconButton, Spinner } from "./ui";
import { AiNotice } from "./AiNotice";
import { VisualCard } from "./visuals/VisualCard";

/** One set of notes: its text on the left, the pictures made from it on the right. */
export function NoteView({ id }: { id: string }) {
  const app = useApp();
  const note = app.notes.find((n) => n.id === id);
  if (!note) return null;
  const working = app.working.has(id);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-3 px-8 pt-6 pb-4" data-tauri-drag-region>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.01em]">{note.title}</h1>
          <p className="mt-0.5 text-[12.5px] text-tertiary-faint">
            {note.fileName ? `${note.fileName} · ` : ""}Added {timeAgo(note.addedAt)}
          </p>
        </div>
        <IconButton label="Delete these notes" onClick={() => confirmThen(`Delete "${note.title}" and its pictures?`, "Delete", () => void app.deleteNote(id))}>
          <Trash2 className="size-4" />
        </IconButton>
        <Button variant="primary" disabled={working || app.ai?.found === false} onClick={() => void app.visualize(id)}>
          {working ? <Spinner /> : <Sparkles className="size-4" />}
          {working ? "Making pictures…" : app.visuals.length ? "Make more pictures" : "Make pictures"}
        </Button>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(280px,2fr)_3fr] gap-6 px-8 pb-28">
        <article className="note-text min-h-0 overflow-y-auto rounded-[18px] border border-tertiary-line bg-quaternary-card p-5 text-[13.5px] leading-relaxed text-tertiary-dim">
          {note.text}
        </article>

        <section aria-label="Pictures" className="min-h-0 overflow-y-auto">
          <AiNotice className="mb-4" />
          {app.visuals.length === 0 && (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-[18px] border border-dashed border-tertiary-line-strong text-center">
              {working ? (
                <>
                  <Spinner className="size-5 text-secondary" />
                  <p className="mt-3 text-[13px] text-tertiary-muted">Reading your notes and drawing the main ideas…</p>
                </>
              ) : (
                <>
                  <p className="text-[14px] font-medium text-tertiary-dim">No pictures yet</p>
                  <p className="mt-1 max-w-[320px] text-[13px] leading-relaxed text-tertiary-muted">
                    Press Make pictures and AI draws concept maps and charts from these notes.
                  </p>
                </>
              )}
            </div>
          )}
          <div className="flex flex-col gap-4">
            {app.visuals.map((v) => (
              <VisualCard key={v.id} visual={v} onDelete={() => void app.deleteVisual(v.id)} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
