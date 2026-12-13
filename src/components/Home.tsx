import { ClipboardPaste, FileUp, Network } from "lucide-react";
import { useApp } from "@/state/app";
import { timeAgo } from "@/lib/utils";
import { Button } from "./ui";
import { AiNotice } from "./AiNotice";

/** The start page: what the app does, the two ways to add notes, and the latest notes. */
export function Home({ onUpload }: { onUpload: () => void }) {
  const app = useApp();
  const recent = app.notes.slice(0, 6);

  return (
    <div className="mx-auto flex max-w-[720px] flex-col px-8 pt-[12vh] pb-32">
      <div className="mb-5 flex size-12 items-center justify-center rounded-[16px] bg-primary-soft text-primary">
        <Network className="size-6" />
      </div>
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.01em]">See what your notes are saying</h1>
      <p className="mt-2 max-w-[520px] text-[15px] leading-relaxed text-tertiary-muted">
        Add your notes, and AI turns the ideas in them into concept maps and charts, so you can see how everything fits together.
      </p>
      <div className="mt-6 flex gap-2">
        <Button variant="primary" onClick={onUpload}>
          <FileUp className="size-4" />
          Upload notes
        </Button>
        <Button onClick={() => app.setPasteOpen(true)}>
          <ClipboardPaste className="size-4" />
          Paste notes
        </Button>
      </div>
      <p className="mt-3 text-[12.5px] text-tertiary-faint">Text and Markdown files (.txt, .md). You can also drop them anywhere in the window.</p>

      <AiNotice className="mt-8" />

      {recent.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-2 text-[12.5px] font-medium text-tertiary-faint">Recent notes</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {recent.map((n) => (
              <button
                key={n.id}
                onClick={() => app.open({ kind: "note", id: n.id })}
                className="rounded-[16px] border border-tertiary-line bg-quaternary-card p-4 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-tertiary-line-strong"
              >
                <p className="truncate text-[14px] font-medium">{n.title}</p>
                <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-tertiary-muted">{n.text.slice(0, 200)}</p>
                <p className="mt-2 text-[11.5px] text-tertiary-faint">Added {timeAgo(n.addedAt)}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
