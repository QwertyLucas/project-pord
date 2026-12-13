/** The kinds of file that can be added as notes. Plain text for now; other formats come later. */
export const NOTE_EXTENSIONS = [".txt", ".md", ".markdown"];

export const isNoteFile = (f: File) => NOTE_EXTENSIONS.some((ext) => f.name.toLowerCase().endsWith(ext));

/** "Cell biology – week 3.md" → "Cell biology – week 3" */
export const titleFromFileName = (name: string) => name.replace(/\.[^.]+$/, "").trim() || "Untitled notes";
