// The same React app runs in two places:
//  - inside the Tauri desktop shell (the real app), where data lives in SQLite on disk
//  - in a normal browser tab (handy for development), where data lives in the browser
export const isTauri = (): boolean => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export const isMac = (): boolean => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export const modKey = (): string => (isMac() ? "⌘" : "Ctrl");
