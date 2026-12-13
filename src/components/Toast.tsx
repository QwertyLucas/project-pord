import { useApp } from "@/state/app";
import { cn } from "@/lib/utils";

/** One short message above the dock. */
export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  return (
    <div
      key={toast.id}
      role="status"
      className={cn(
        "animate-pop-in glass absolute bottom-[84px] left-1/2 z-50 max-w-[min(560px,90vw)] -translate-x-1/2 rounded-full px-4 py-2 text-[13px]",
        toast.tone === "error" ? "text-danger" : "text-tertiary-dim",
      )}
    >
      {toast.message}
    </div>
  );
}
