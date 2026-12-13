import { useApp } from "@/state/app";
import { cn } from "@/lib/utils";
import { Button } from "./ui";

/** Shown while Claude Code can't be found: the pictures need it, so say how to get it. */
export function AiNotice({ className }: { className?: string }) {
  const app = useApp();
  if (!app.ai || app.ai.found) return null;
  return (
    <div className={cn("flex items-start justify-between gap-4 rounded-[16px] border border-tertiary-line bg-secondary-soft p-4", className)}>
      <div className="text-[13px] leading-relaxed">
        <p className="font-medium text-tertiary">Claude Code isn't set up on this computer</p>
        <p className="mt-0.5 text-tertiary-muted">
          The pictures are made by Claude Code, signed in with your own account. Install it from claude.com/claude-code, sign in once in the Terminal, then check again.
        </p>
      </div>
      <Button onClick={() => void app.checkAi()} className="shrink-0">
        Check again
      </Button>
    </div>
  );
}
