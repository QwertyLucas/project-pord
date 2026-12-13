mod ai;

use std::io::Write;
use tauri::{AppHandle, Manager};

/// Errors from the window: printed in the Terminal that runs the app and appended to pord.log in
/// the app's log folder, so a problem can be seen and pasted without dev tools.
#[tauri::command]
fn log_line(app: AppHandle, level: String, message: String, time: String) {
    let message: String = message.chars().take(8000).collect();
    eprintln!("[Pord {level}] {message}");
    let Ok(dir) = app.path().app_log_dir() else {
        return;
    };
    if std::fs::create_dir_all(&dir).is_err() {
        return;
    }
    let path = dir.join("pord.log");
    // Keep one old log next to the current one, so the file never grows past a few MB.
    if std::fs::metadata(&path)
        .map(|m| m.len() > 2_000_000)
        .unwrap_or(false)
    {
        let _ = std::fs::rename(&path, dir.join("pord.old.log"));
    }
    if let Ok(mut f) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
    {
        let _ = writeln!(f, "{time} [{level}] {message}");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .manage(ai::Ai::default())
        .invoke_handler(tauri::generate_handler![
            ai::ai_ask,
            ai::ai_status,
            log_line
        ])
        .run(tauri::generate_context!())
        .expect("error while running Pord");
}
