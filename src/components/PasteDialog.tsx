import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import { useApp } from "@/state/app";
import { Button } from "./ui";

/** Add notes by pasting them, for notes that aren't in a file. */
export function PasteDialog() {
  const app = useApp();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");

  const close = () => {
    app.setPasteOpen(false);
    setTitle("");
    setText("");
  };
  const add = async () => {
    // On a failure the dialog stays open, so the pasted text isn't lost.
    if (await app.addPasted(title, text)) close();
  };

  return (
    <Dialog.Root open={app.pasteOpen} onOpenChange={(o) => !o && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="animate-fade-in fixed inset-0 z-50 bg-shade/50 backdrop-blur-[2px]" />
        <Dialog.Content className="animate-pop-in fixed top-[14vh] left-1/2 z-50 flex w-[min(620px,92vw)] -translate-x-1/2 flex-col rounded-[22px] border border-tertiary-line bg-quaternary-card p-6 shadow-float">
          <Dialog.Title className="text-[15px] font-semibold">Paste notes</Dialog.Title>
          <Dialog.Description className="mt-1 text-[13px] text-tertiary-muted">Paste the notes you want to understand better.</Dialog.Description>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            className="mt-4 h-9 rounded-[10px] border border-tertiary-line bg-quaternary-window px-3 text-[14px] outline-none placeholder:text-tertiary-faint focus:border-primary"
          />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Your notes"
            className="mt-2 h-[40vh] resize-none rounded-[10px] border border-tertiary-line bg-quaternary-window p-3 text-[13.5px] leading-relaxed outline-none placeholder:text-tertiary-faint focus:border-primary"
          />
          <div className="mt-4 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button>Cancel</Button>
            </Dialog.Close>
            <Button variant="primary" disabled={!text.trim()} onClick={() => void add()}>
              Add notes
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
