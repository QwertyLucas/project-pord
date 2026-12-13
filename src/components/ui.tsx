import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { label: string; shortcut?: string; active?: boolean }>(
  ({ className, label, shortcut, active, children, ...props }, ref) => (
    <Tooltip content={label} shortcut={shortcut}>
      <button
        ref={ref}
        aria-label={label}
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-full text-tertiary-muted transition-colors duration-150",
          "hover:bg-tertiary-hover hover:text-tertiary disabled:pointer-events-none disabled:opacity-40",
          active && "bg-tertiary-active text-tertiary",
          className,
        )}
        {...props}
      >
        {children}
      </button>
    </Tooltip>
  ),
);
IconButton.displayName = "IconButton";

/** A pill button: `primary` for the main action on a page, `ghost` for the rest. */
export function Button({ variant = "ghost", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" }) {
  return (
    <button
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] transition disabled:pointer-events-none disabled:opacity-50",
        variant === "primary"
          ? "bg-primary font-medium text-on-primary hover:brightness-110 active:scale-[0.98]"
          : "text-tertiary-muted hover:bg-tertiary-hover hover:text-tertiary",
        className,
      )}
      {...props}
    />
  );
}

/** Small spinner in the current text colour. A size class in `className` replaces the default size-3. */
export function Spinner({ className }: { className?: string }) {
  return <span className={cn("size-3", className, "animate-spin rounded-full border-[1.5px] border-current border-t-transparent")} />;
}

export function Tooltip({
  content,
  shortcut,
  side = "bottom",
  children,
}: {
  content: ReactNode;
  shortcut?: string;
  side?: "top" | "bottom" | "left" | "right";
  children: ReactNode;
}) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          className="animate-fade-in z-50 flex items-center gap-2 rounded-full border border-tertiary-line-strong bg-quaternary px-2.5 py-1 text-[12px] text-tertiary-dim shadow-float"
        >
          {content}
          {shortcut && <span className="font-mono text-[10.5px] text-tertiary-faint">{shortcut}</span>}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export const TooltipProvider = TooltipPrimitive.Provider;
