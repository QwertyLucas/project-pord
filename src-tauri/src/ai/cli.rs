//! Finding and starting the `claude` program the user installed and signed in to.

use serde::Serialize;
use std::{path::PathBuf, process::Stdio, time::Duration};
use tokio::{process::Command, sync::Mutex};

#[derive(Clone)]
pub(crate) struct Env {
    pub(crate) bin: Option<PathBuf>,
    /// PATH from the user's login shell. Apps opened from the Dock don't get it, and an
    /// npm-installed `claude` needs it to find `node`.
    pub(crate) path_var: Option<String>,
}

/// Whether a program is ready, for Settings and the features that need it.
#[derive(Serialize)]
pub struct Status {
    pub(crate) found: bool,
    pub(crate) path: Option<String>,
    pub(crate) version: Option<String>,
}

impl Status {
    pub(crate) fn missing() -> Status {
        Status {
            found: false,
            path: None,
            version: None,
        }
    }
}

/// Where `name` lives. Looked up once; looked up again while it's missing, so installing the
/// program while the app is open works after "Check again".
pub(crate) async fn lookup(cache: &Mutex<Option<Env>>, name: &str) -> Env {
    let mut env = cache.lock().await;
    if env.as_ref().is_none_or(|e| e.bin.is_none()) {
        *env = Some(resolve_env(name).await);
    }
    env.clone().unwrap()
}

pub(crate) fn command(bin: &PathBuf, env: &Env) -> Command {
    // For npm's `claude.cmd` shim on Windows, Rust runs it through cmd.exe itself and escapes the
    // arguments for it (or refuses ones it can't escape safely). Wrapping it in `cmd /C` by hand
    // would skip that escaping.
    let mut cmd = Command::new(bin);
    if let Some(p) = &env.path_var {
        cmd.env("PATH", p);
    }
    #[cfg(windows)]
    {
        // Don't flash a console window.
        cmd.creation_flags(0x0800_0000);
    }
    cmd
}

/// Run `<program> <args>` briefly: whether it succeeded, and what it printed.
pub(crate) async fn output(bin: &PathBuf, env: &Env, args: &[&str]) -> Option<(bool, String)> {
    let mut cmd = command(bin, env);
    cmd.args(args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .stdin(Stdio::null());
    let out = tokio::time::timeout(Duration::from_secs(20), cmd.output())
        .await
        .ok()?
        .ok()?;
    let mut text = String::from_utf8_lossy(&out.stdout).into_owned();
    text.push_str(&String::from_utf8_lossy(&out.stderr));
    Some((out.status.success(), text.trim().to_string()))
}

/// Where the `name` program lives, and the login shell's PATH.
async fn resolve_env(name: &str) -> Env {
    let (shell_bin, path_var) = from_login_shell(name).await;
    let bin = shell_bin.or_else(|| candidates(name).into_iter().find(|p| p.is_file()));
    Env { bin, path_var }
}

#[cfg(not(windows))]
async fn from_login_shell(name: &str) -> (Option<PathBuf>, Option<String>) {
    let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/zsh".into());
    let script = format!("echo __PORD__; command -v {name}; echo; echo \"$PATH\"");
    let mut cmd = Command::new(&shell);
    cmd.args(["-ilc", &script])
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .stdout(Stdio::piped());
    let Ok(Ok(out)) = tokio::time::timeout(Duration::from_secs(8), cmd.output()).await else {
        return (None, None);
    };
    let text = String::from_utf8_lossy(&out.stdout);
    let Some(after) = text.split("__PORD__").nth(1) else {
        return (None, None);
    };
    let lines: Vec<&str> = after.lines().map(str::trim).collect();
    // lines: "", "<program path or empty>", "", "<PATH>"
    let bin = lines
        .iter()
        .find(|l| l.starts_with('/') && !l.contains(':'))
        .map(PathBuf::from)
        .filter(|p| p.is_file());
    let path_var = lines
        .iter()
        .rev()
        .find(|l| l.contains(':') && l.contains('/'))
        .map(|s| s.to_string());
    (bin, path_var)
}

#[cfg(windows)]
async fn from_login_shell(name: &str) -> (Option<PathBuf>, Option<String>) {
    let mut cmd = Command::new("where");
    cmd.arg(name)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .stdout(Stdio::piped());
    cmd.creation_flags(0x0800_0000);
    let Ok(Ok(out)) = tokio::time::timeout(Duration::from_secs(8), cmd.output()).await else {
        return (None, None);
    };
    let text = String::from_utf8_lossy(&out.stdout);
    // Prefer the real executable over the npm shim when both exist.
    let paths: Vec<PathBuf> = text
        .lines()
        .map(|l| PathBuf::from(l.trim()))
        .filter(|p| p.is_file())
        .collect();
    let bin = paths
        .iter()
        .find(|p| p.extension().is_some_and(|e| e.eq_ignore_ascii_case("exe")))
        .or_else(|| {
            paths
                .iter()
                .find(|p| p.extension().is_some_and(|e| e.eq_ignore_ascii_case("cmd")))
        })
        .cloned();
    (bin, None)
}

fn candidates(name: &str) -> Vec<PathBuf> {
    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .map(PathBuf::from)
        .unwrap_or_default();
    let mut v = vec![
        home.join(format!(".{name}/local/{name}")),
        home.join(format!(".local/bin/{name}")),
        home.join(format!(".npm-global/bin/{name}")),
        home.join(format!(".bun/bin/{name}")),
        PathBuf::from(format!("/opt/homebrew/bin/{name}")),
        PathBuf::from(format!("/usr/local/bin/{name}")),
        PathBuf::from(format!("/usr/bin/{name}")),
    ];
    if cfg!(windows) {
        v.push(home.join(format!(".local\\bin\\{name}.exe")));
        v.push(home.join(format!(".{name}\\local\\{name}.exe")));
        if let Ok(appdata) = std::env::var("APPDATA") {
            v.push(PathBuf::from(appdata).join(format!("npm\\{name}.cmd")));
        }
    }
    v
}
