import { isTauri } from "../platform";
import { AiError } from "./errors";

/**
 * How a request reaches Claude Code: in the desktop app, a Tauri command into src-tauri/src/ai;
 * in the browser dev build, the Vite dev server (tools/claude-dev.ts). Both run the user's own
 * `claude` program with the same locked-down flags.
 */

export interface Request {
  kind: string;
  system: string;
  prompt: string;
}

export interface Status {
  found: boolean;
  path: string | null;
  version: string | null;
}

export async function send(request: Request): Promise<string> {
  if (isTauri()) {
    const { invoke } = await import("@tauri-apps/api/core");
    try {
      return await invoke<string>("ai_ask", { request });
    } catch (e) {
      throw new AiError(String(e));
    }
  }
  const res = await fetch("/__claude/ask", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });
  const body = (await res.json().catch(() => ({}))) as { answer?: string; error?: string };
  if (!res.ok || typeof body.answer !== "string") throw new AiError(body.error ?? `Claude Code failed (${res.status})`);
  return body.answer;
}

export async function status(): Promise<Status> {
  if (isTauri()) {
    const { invoke } = await import("@tauri-apps/api/core");
    return invoke<Status>("ai_status");
  }
  const res = await fetch("/__claude/status");
  if (!res.ok) throw new AiError(`Couldn't check for Claude Code (${res.status})`);
  return (await res.json()) as Status;
}
