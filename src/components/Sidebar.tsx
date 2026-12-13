import { FileText, House, PanelLeftClose } from "lucide-react";
import type { ReactNode } from "react";
import { useApp } from "@/state/app";
import { modKey } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { IconButton, Spinner } from "./ui";

/** The left sidebar: the start page, then every set of notes, newest first. */
export function Sidebar() {
  const app = useApp();
  const { view } = app;

  return (
    <aside className="flex h-full w-[260px] shrink-0 flex-col px-2.5 pt-4 pb-24">
      <div className="flex items-center justify-between pr-0.5 pb-3 pl-2.5" data-tauri-drag-region>
        <span className="text-[21px] leading-none font-semibold tracking-[-0.01em] text-tertiary">
          Po<span className="text-primary">rd</span>
        </span>
        <IconButton label="Hide sidebar" shortcut={`${modKey()} \\`} onClick={app.toggleSidebar} className="size-[30px]">
          <PanelLeftClose className="size-[15px]" />
        </IconButton>
      </div>

      <Row icon={<House className="size-3.5" />} active={view.kind === "home"} onClick={() => app.open({ kind: "home" })}>
        Home
      </Row>

      <div className="mx-2.5 mt-2.5 mb-1.5 h-px shrink-0 bg-tertiary-line" />
      <p className="px-2.5 pb-1 text-[11.5px] font-medium tracking-wide text-tertiary-faint uppercase">Your notes</p>

      <nav aria-label="Your notes" className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
        {app.notes.length === 0 && app.ready && <p className="px-2.5 text-[12.5px] leading-relaxed text-tertiary-faint">Notes you add show up here.</p>}
        {app.notes.map((n) => (
          <Row
            key={n.id}
            icon={app.working.has(n.id) ? <Spinner className="text-secondary" /> : <FileText className="size-3.5" />}
            active={view.kind === "note" && view.id === n.id}
            onClick={() => app.open({ kind: "note", id: n.id })}
          >
            <span className="truncate">{n.title}</span>
          </Row>
        ))}
      </nav>
    </aside>
  );
}

function Row({ icon, active, onClick, children }: { icon: ReactNode; active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-9 w-full min-w-0 items-center gap-2.5 rounded-[12px] px-1.5 text-left text-[14px] font-medium transition-colors",
        active ? "bg-tertiary-active text-tertiary" : "text-tertiary-dim hover:bg-tertiary-hover hover:text-tertiary",
      )}
    >
      <span
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-[8px] transition-colors",
          active ? "bg-primary text-on-primary" : "bg-tertiary-hover text-tertiary-muted",
        )}
      >
        {icon}
      </span>
      {children}
    </button>
  );
}
