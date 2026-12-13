import { ClipboardPaste, FileUp, House, PanelLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useApp } from "@/state/app";
import { modKey } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { Tooltip } from "./ui";

/** One glass dock at the bottom of the window, for the things you do from anywhere. */
export function Dock({ onUpload }: { onUpload: () => void }) {
  const app = useApp();
  const mod = modKey();

  return (
    <nav aria-label="Dock" className="animate-slide-up glass absolute bottom-3.5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full p-[7px]">
      <DockButton label={app.sidebarShown ? "Hide sidebar" : "Show sidebar"} shortcut={`${mod} \\`} active={app.sidebarShown} onClick={app.toggleSidebar}>
        <PanelLeft className="size-[19px]" />
      </DockButton>
      <DockButton label="Home" active={app.view.kind === "home"} onClick={() => app.open({ kind: "home" })}>
        <House className="size-[19px]" />
      </DockButton>
      <span className="mx-1 h-6 w-px bg-tertiary-line-strong" />
      <DockButton label="Upload notes" shortcut={`${mod} O`} onClick={onUpload}>
        <FileUp className="size-[19px]" />
      </DockButton>
      <DockButton label="Paste notes" onClick={() => app.setPasteOpen(true)}>
        <ClipboardPaste className="size-[19px]" />
      </DockButton>
    </nav>
  );
}

function DockButton({ label, shortcut, active, children, ...props }: { label: string; shortcut?: string; active?: boolean; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Tooltip content={label} shortcut={shortcut} side="top">
      <button
        aria-label={label}
        aria-pressed={active}
        className={cn(
          "bubble relative flex size-11 items-center justify-center text-tertiary-dim hover:-translate-y-0.5 hover:bg-tertiary-active hover:text-tertiary",
          active && "bg-tertiary-active text-tertiary",
        )}
        {...props}
      >
        {children}
        {active && <span className="absolute -bottom-[3px] size-1 rounded-full bg-primary" />}
      </button>
    </Tooltip>
  );
}
