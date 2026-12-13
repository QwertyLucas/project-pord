// Loaded before the app itself (see index.html) and on purpose imports nothing, so it still runs
// when the app fails to load. In the desktop app, errors and warnings from the window are printed
// in the Terminal that runs `npm run go` and kept in pord.log, so a problem can be pasted
// without opening developer tools. If the app never appears, the reason is shown in the window.

type Internals = { invoke(cmd: string, args?: Record<string, unknown>): Promise<unknown> };
const tauri = (window as unknown as { __TAURI_INTERNALS__?: Internals }).__TAURI_INTERNALS__;

function describe(v: unknown): string {
  if (v instanceof Error) {
    const stack = v.stack && !v.stack.includes(v.message) ? `${v.message}\n${v.stack}` : (v.stack ?? v.message);
    return `${v.name}: ${stack}`.replace(/^(\w+): \1: /, "$1: ");
  }
  if (typeof v === "string") return v;
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

// At most 60 lines a minute, and a line repeated back to back is sent once.
let sent = 0;
let windowStart = Date.now();
let lastLine = "";
function send(level: "error" | "warn", parts: unknown[]) {
  if (!tauri) return;
  // console.warn("%s is …", x) style: fill the placeholders in.
  if (typeof parts[0] === "string" && /%[sdifoOc]/.test(parts[0])) {
    const rest = parts.slice(1);
    const head = parts[0].replace(/%[sdifoOc]/g, (m) => (m === "%c" ? (rest.shift(), "") : rest.length ? describe(rest.shift()) : m));
    parts = [head, ...rest];
  }
  const message = parts.map(describe).join(" ");
  if (message === lastLine) return;
  lastLine = message;
  if (Date.now() - windowStart > 60_000) (windowStart = Date.now()), (sent = 0);
  if (++sent > 60) return;
  const time = new Date().toLocaleString("sv-SE"); // 2026-10-03 07:25:18
  void tauri.invoke("log_line", { level, message, time }).catch(() => {});
}

const original = { error: console.error.bind(console), warn: console.warn.bind(console) };
console.error = (...a: unknown[]) => (original.error(...a), send("error", a));
console.warn = (...a: unknown[]) => (original.warn(...a), send("warn", a));

let firstError: string | null = null;

window.addEventListener(
  "error",
  (e) => {
    const el = e.target as HTMLElement | null;
    // A script or stylesheet that didn't load fires on the element, not the window.
    const onElement = !!el && el !== (window as unknown) && "tagName" in el;
    const text = onElement
      ? `Couldn't load ${(el as HTMLScriptElement).src || (el as HTMLLinkElement).href || el.tagName}`
      : `${describe(e.error ?? e.message)}${e.filename ? ` (${e.filename}:${e.lineno})` : ""}`;
    send("error", [text]);
    firstError ??= text;
    // The app's own code didn't load: say so now rather than leaving an empty window.
    if (onElement && el.tagName === "SCRIPT") showFailure();
  },
  true,
);
window.addEventListener("unhandledrejection", (e) => {
  const text = `Unhandled: ${describe(e.reason)}`;
  send("error", [text]);
  firstError ??= text;
});

function showFailure() {
  const root = document.getElementById("root");
  if (!root || root.childElementCount) return;
  const box = document.createElement("div");
  box.style.cssText =
    "max-width:640px;margin:18vh auto 0;padding:0 24px;font:14px/1.6 -apple-system,system-ui,sans-serif;color:var(--tertiary)";
  const h = document.createElement("p");
  h.textContent = "Pord didn't start.";
  h.style.cssText = "font-size:18px;margin:0 0 8px";
  const p = document.createElement("p");
  p.textContent = "Copy the text below and send it to Claude. Quitting and running npm run go again can also help.";
  p.style.cssText = "margin:0 0 16px;color:var(--tertiary-muted)";
  const pre = document.createElement("pre");
  pre.textContent = firstError ?? "The app's code didn't load.";
  pre.style.cssText =
    "white-space:pre-wrap;user-select:text;-webkit-user-select:text;background:var(--quaternary-card);border-radius:12px;padding:14px;font:12px/1.5 ui-monospace,monospace;color:var(--tertiary-dim)";
  box.append(h, p, pre);
  root.append(box);
}

// The app normally appears within a second or two; if it's still empty after a while, explain.
window.addEventListener("load", () => {
  window.setTimeout(() => {
    if (document.getElementById("root")?.childElementCount) return;
    send("error", [`The window is still empty 10 seconds after loading. ${firstError ?? ""}`]);
    showFailure();
  }, 10_000);
});

export {};
