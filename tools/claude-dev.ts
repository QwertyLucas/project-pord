import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import type { IncomingMessage } from "node:http";
import type { Plugin } from "vite";

/**
 * Browser dev only: lets `npm run dev` use Claude Code the way the desktop app does, by running
 * `claude -p` on this computer for each request, with the same model, effort and locked-down flags
 * as src-tauri/src/ai. The notes go in on stdin, never on the command line.
 */
const MODEL = "claude-opus-5-5";
/** Same as `effort` in src-tauri/src/ai/mod.rs. */
const effort = (_kind: string) => "medium";
/** Same as `time_limit` in src-tauri/src/ai/mod.rs. */
const timeoutFor = (_kind: string) => 300_000;

function run(args: string[], input: string, timeoutMs: number): Promise<{ code: number | null; out: string; err: string; timedOut: boolean }> {
  return new Promise((resolve) => {
    // An empty folder, so Claude Code doesn't pick up this project's own instructions.
    const child = spawn("claude", args, { cwd: tmpdir(), stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => {
      clearTimeout(timer);
      resolve({ code: -1, out, err: String(e), timedOut });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, out, err, timedOut });
    });
    child.stdin.end(input);
  });
}

/**
 * Only this app's own page may use Claude Code. Without this check, any website open in the
 * browser while `npm run dev` runs could post to localhost:1420 and spend the user's Claude usage.
 * Browsers always send Origin on a POST; requiring it to be localhost also stops DNS rebinding.
 */
function fromThisApp(req: IncomingMessage): boolean {
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
  const host = req.headers.host ?? "";
  const origin = req.headers.origin;
  if (req.method !== "POST" || !local.test(host) || !origin) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function claudeDev(): Plugin {
  return {
    name: "claude-dev",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__claude/status", async (_req, res) => {
        res.setHeader("content-type", "application/json");
        const r = await run(["--version"], "", 15_000);
        const version = r.code === 0 ? r.out.trim().split(/\s+/)[0] : null;
        res.end(JSON.stringify({ found: r.code === 0, path: r.code === 0 ? "claude" : null, version }));
      });

      server.middlewares.use("/__claude/ask", async (req, res) => {
        let raw = "";
        for await (const chunk of req) raw += chunk;
        res.setHeader("content-type", "application/json");
        if (!fromThisApp(req)) {
          res.statusCode = 403;
          return res.end(JSON.stringify({ error: "Only Pord itself can use Claude Code here." }));
        }
        try {
          const { kind, system, prompt } = JSON.parse(raw) as { kind: string; system: string; prompt: string };
          const r = await run(
            [
              "-p",
              "--output-format", "json",
              "--model", MODEL,
              "--effort", effort(kind),
              "--tools", "",
              "--strict-mcp-config",
              "--setting-sources", "user",
              "--no-session-persistence",
              "--system-prompt", system,
            ],
            prompt,
            timeoutFor(kind),
          );
          const result = (() => {
            try {
              return JSON.parse(r.out) as { result?: string; is_error?: boolean };
            } catch {
              return null;
            }
          })();
          if (r.code === 0 && result && !result.is_error && typeof result.result === "string") return res.end(JSON.stringify({ answer: result.result }));
          res.statusCode = 502;
          if (r.timedOut) return res.end(JSON.stringify({ error: "Claude took too long to answer." }));
          res.end(JSON.stringify({ error: result?.result || r.err.trim().slice(-400) || `claude exited with ${r.code}` }));
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(e) }));
        }
      });
    },
  };
}
