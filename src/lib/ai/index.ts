import type { z } from "zod";
import { AiError } from "./errors";
import { send, status, type Status } from "./transport";

export { AiError };
export type { Status as AiStatus };

/**
 * Every AI feature goes through here. It runs Claude Code on this computer, signed in with the
 * user's own account; the app runs the unmodified program and never sees the login. Features
 * import this module, never the transport or Tauri directly.
 *
 * Untrusted text (the user's notes) always goes in `prompt`, which reaches the program on stdin,
 * never in `system`.
 */

/** Which kind of task a request is. The desktop side picks the effort and time limit from it. */
export type AiKind = "visualize";

/** A written answer. */
export async function ask(kind: AiKind, system: string, prompt: string): Promise<string> {
  try {
    return await send({ kind, system, prompt });
  } catch (e) {
    throw e instanceof AiError ? e : new AiError(String(e instanceof Error ? e.message : e));
  }
}

/**
 * Ask for an answer shaped like `schema`. `shape` shows the model the JSON to write. If the reply
 * doesn't parse, we ask once more, pointing out what was wrong.
 */
export async function askJson<T>(kind: AiKind, system: string, prompt: string, schema: z.ZodType<T>, shape: string): Promise<T> {
  const instructions = `${system}\n\nReply with only a JSON object of this shape, no prose and no code fences:\n${shape}`;
  let problem = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await ask(kind, instructions, problem ? `${prompt}\n\n(Your last reply couldn't be used: ${problem}. Reply with only the JSON.)` : prompt);
    const json = extractJson(text);
    if (json === undefined) {
      problem = "it wasn't JSON";
      continue;
    }
    const parsed = schema.safeParse(json);
    if (parsed.success) return parsed.data;
    problem = parsed.error.issues.map((i) => `${i.path.join(".") || "value"}: ${i.message}`).join("; ");
  }
  throw new AiError(`The answer wasn't in the expected shape (${problem})`);
}

/** The first JSON object in a reply, tolerating code fences or a sentence around it. */
export function extractJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(t);
  } catch {
    const start = t.indexOf("{");
    const end = t.lastIndexOf("}");
    if (start < 0 || end <= start) return undefined;
    try {
      return JSON.parse(t.slice(start, end + 1));
    } catch {
      return undefined;
    }
  }
}

/** Whether Claude Code is installed where the app can find it. */
export async function aiStatus(): Promise<Status> {
  try {
    return await status();
  } catch (e) {
    console.error(e);
    return { found: false, path: null, version: null };
  }
}
