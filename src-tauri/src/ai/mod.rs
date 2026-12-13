//! The one way Pord talks to AI: the user's own Claude Code, installed and signed in on this
//! computer. Every AI feature goes through here (from `src/lib/ai` in the window).
//!
//! We run the unmodified `claude` program the way its makers built for other apps (`claude -p`,
//! the request on stdin and a JSON answer on stdout), and never read, copy or reuse its sign-in.
//! Nothing is saved to Claude Code's history (`--no-session-persistence`), so these requests never
//! show up among the user's own sessions.
//!
//! The baseline starts one program per request. If answers need to stream in or conversations need
//! to carry on, keep the program running instead (stream-json in and out).

mod cli;

use serde::Deserialize;
use std::{
    process::Stdio,
    sync::atomic::{AtomicU64, Ordering},
    time::Duration,
};
use tauri::State;
use tokio::{io::AsyncWriteExt, sync::Mutex};

pub use cli::Status;

/// Claude's model for every task.
const CLAUDE_MODEL: &str = "claude-opus-5-5";

/// How hard Claude thinks for each kind of task (see `AiKind` in src/lib/ai).
fn effort(_kind: &str) -> &'static str {
    "medium"
}

/// How long an answer may take.
fn time_limit(_kind: &str) -> Duration {
    Duration::from_secs(300)
}

/// What the window asks for.
#[derive(Deserialize)]
pub struct Request {
    /// Which kind of task (see `AiKind` in src/lib/ai): picks the effort and time limit.
    pub kind: String,
    pub system: String,
    /// The untrusted part (the user's notes): goes in on stdin, never on the command line.
    pub prompt: String,
}

/// What `claude -p --output-format json` prints when it's done.
#[derive(Deserialize)]
struct Outcome {
    result: Option<String>,
    #[serde(default)]
    is_error: bool,
}

#[derive(Default)]
pub struct Ai {
    env: Mutex<Option<cli::Env>>,
    /// Numbers the system prompt files, so two requests at once don't share one.
    next: AtomicU64,
}

#[tauri::command]
pub async fn ai_ask(ai: State<'_, Ai>, request: Request) -> Result<String, String> {
    let env = cli::lookup(&ai.env, "claude").await;
    let bin = env.bin.clone().ok_or_else(|| {
        "Claude Code isn't installed on this computer. Install it from claude.com/claude-code, run `claude` once in a terminal to sign in, then try again.".to_string()
    })?;

    // The system prompt goes in a file: on Windows npm's `claude.cmd` runs through cmd.exe, which
    // cuts arguments at the first line break and treats characters like & and | as commands.
    let system_file = std::env::temp_dir().join(format!(
        "pord-system-{}-{}.txt",
        std::process::id(),
        ai.next.fetch_add(1, Ordering::Relaxed)
    ));
    // A new file only (never one already there, or a link someone planted in a shared temp folder).
    std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&system_file)
        .and_then(|mut f| std::io::Write::write_all(&mut f, request.system.as_bytes()))
        .map_err(|e| format!("Couldn't prepare the request: {e}"))?;
    let result = run(&bin, &env, &request, &system_file).await;
    let _ = std::fs::remove_file(&system_file);
    result
}

async fn run(
    bin: &std::path::PathBuf,
    env: &cli::Env,
    request: &Request,
    system_file: &std::path::Path,
) -> Result<String, String> {
    let mut cmd = cli::command(bin, env);
    cmd.args([
        "-p",
        "--output-format",
        "json",
        "--model",
        CLAUDE_MODEL,
        "--effort",
        effort(&request.kind),
        // No tools, no MCP servers and no project settings: it only reads the notes and answers.
        "--tools",
        "",
        "--strict-mcp-config",
        "--setting-sources",
        "user",
        "--no-session-persistence",
        "--system-prompt-file",
    ])
    .arg(system_file)
    .stdin(Stdio::piped())
    .stdout(Stdio::piped())
    .stderr(Stdio::piped())
    .kill_on_drop(true)
    // Run somewhere neutral so no project's CLAUDE.md or settings get picked up.
    .current_dir(std::env::temp_dir());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Couldn't start Claude Code ({}): {e}", bin.display()))?;
    let mut stdin = child.stdin.take().ok_or("Couldn't send the request")?;
    let prompt = request.prompt.clone();
    // Written while the output is read, so a long prompt can't fill the pipe and stall both sides.
    let writer = tokio::spawn(async move {
        let _ = stdin.write_all(prompt.as_bytes()).await;
        let _ = stdin.shutdown().await;
    });
    let out = tokio::time::timeout(time_limit(&request.kind), child.wait_with_output())
        .await
        .map_err(|_| "Claude took too long to answer.".to_string())?
        .map_err(|e| format!("Claude Code stopped: {e}"))?;
    let _ = writer.await;

    let stdout = String::from_utf8_lossy(&out.stdout);
    match serde_json::from_str::<Outcome>(stdout.trim()) {
        Ok(Outcome {
            result: Some(text),
            is_error: false,
        }) if out.status.success() => Ok(text),
        Ok(Outcome {
            result: Some(text), ..
        }) => Err(text),
        _ => {
            let err = String::from_utf8_lossy(&out.stderr);
            let err = err.trim();
            let tail: String = err
                .chars()
                .rev()
                .take(400)
                .collect::<Vec<_>>()
                .into_iter()
                .rev()
                .collect();
            Err(if tail.is_empty() {
                format!("Claude Code exited with {}", out.status)
            } else {
                tail
            })
        }
    }
}

/// Whether Claude Code is installed where the app can find it, for the notice on the start page.
#[tauri::command]
pub async fn ai_status(ai: State<'_, Ai>) -> Result<Status, String> {
    let env = cli::lookup(&ai.env, "claude").await;
    let Some(bin) = env.bin.clone() else {
        return Ok(Status::missing());
    };
    // "2.1.288 (Claude Code)" → "2.1.288"
    let version = cli::output(&bin, &env, &["--version"])
        .await
        .and_then(|(ok, out)| {
            ok.then(|| out.split_whitespace().next().map(str::to_string))
                .flatten()
        });
    Ok(Status {
        found: version.is_some(),
        path: Some(bin.display().to_string()),
        version,
    })
}
