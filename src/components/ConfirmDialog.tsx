import * as Dialog from "@radix-ui/react-dialog";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

// The Mac app's web view never shows the browser's own confirm() box: it answers "no" at once,
// so every "Are you sure?" button silently did nothing there. This is our own box instead.

type Choice = { label: string; run: () => void; danger?: boolean };
type Request = { message: string; detail?: string; choices: Choice[] };

let current: Request | null = null;
const listeners = new Set<() => void>();
const set = (r: Request | null) => {
  current = r;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l));

// Wait a frame so a menu that asked can close first; opening a dialog while a Radix menu is
// still closing leaves the page unclickable.
const ask = (r: Request) => requestAnimationFrame(() => set(r));

/** Ask before something that can't be undone; `onConfirm` runs only if they press `action`. */
export function confirmThen(message: string, action: string, onConfirm: () => void) {
  ask({ message, choices: [{ label: action, run: onConfirm, danger: true }] });
}

export function ConfirmDialog() {
  const req = useSyncExternalStore(subscribe, () => current);
  return (
    <Dialog.Root open={!!req} onOpenChange={(o) => !o && set(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="animate-fade-in fixed inset-0 z-50 bg-shade/50 backdrop-blur-[2px]" />
        <Dialog.Content className="animate-pop-in fixed top-[28vh] left-1/2 z-50 w-[min(400px,92vw)] -translate-x-1/2 rounded-[22px] border border-tertiary-line bg-quaternary-card p-6 shadow-float">
          <Dialog.Title className="text-[15px] leading-snug font-semibold">{req?.message}</Dialog.Title>
          {req?.detail ? (
            <Dialog.Description className="mt-2 text-[13px] leading-relaxed text-tertiary-muted">{req.detail}</Dialog.Description>
          ) : (
            <Dialog.Description className="sr-only">This can&rsquo;t be undone.</Dialog.Description>
          )}
          {/* Cancel comes first so it gets the focus: a stray Enter shouldn't delete anything. */}
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Dialog.Close className="flex h-8 items-center rounded-full px-3.5 text-[13px] text-tertiary-muted hover:bg-tertiary-hover hover:text-tertiary">Cancel</Dialog.Close>
            {req?.choices.map((c) => (
              <button
                key={c.label}
                onClick={() => {
                  c.run();
                  set(null);
                }}
                className={cn(
                  "flex h-8 items-center rounded-full px-3.5 text-[13px] font-medium transition hover:brightness-110 active:scale-[0.98]",
                  c.danger ? "bg-danger text-quaternary-window" : "bg-primary text-on-primary",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
