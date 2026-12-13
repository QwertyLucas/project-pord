import { getDb } from "./db";
import { uid } from "./utils";
import { parseVisual, type Visual, type VisualSpec } from "./visuals";

/** A set of notes the user added: one uploaded file, or text pasted in. */
export interface Note {
  id: string;
  title: string;
  /** The file it came from; empty for pasted text. */
  fileName: string;
  text: string;
  addedAt: number;
  updatedAt: number;
}

interface NoteRow {
  id: string;
  title: string;
  file_name: string;
  text: string;
  added_at: number;
  updated_at: number;
}

interface VisualRow {
  id: string;
  note_id: string;
  spec: string;
  created_at: number;
}

const toNote = (r: NoteRow): Note => ({
  id: r.id,
  title: r.title,
  fileName: r.file_name,
  text: r.text,
  addedAt: Number(r.added_at),
  updatedAt: Number(r.updated_at),
});

/** Reads and writes for everything the app keeps. The only module that writes SQL besides db.ts. */
export const store = {
  async listNotes(): Promise<Note[]> {
    const db = await getDb();
    return (await db.select<NoteRow>("SELECT * FROM notes ORDER BY added_at DESC")).map(toNote);
  },

  async addNote(n: Pick<Note, "title" | "fileName" | "text">): Promise<Note> {
    const db = await getDb();
    const now = Date.now();
    const note: Note = { id: uid(), ...n, addedAt: now, updatedAt: now };
    await db.execute("INSERT INTO notes (id, title, file_name, text, added_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)", [
      note.id,
      note.title,
      note.fileName,
      note.text,
      note.addedAt,
      note.updatedAt,
    ]);
    return note;
  },

  async deleteNote(id: string): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM visuals WHERE note_id = ?", [id]);
    await db.execute("DELETE FROM notes WHERE id = ?", [id]);
  },

  /** A note's pictures, newest first. A saved one that no longer reads (made by an older version) is left out. */
  async listVisuals(noteId: string): Promise<Visual[]> {
    const db = await getDb();
    const rows = await db.select<VisualRow>("SELECT * FROM visuals WHERE note_id = ? ORDER BY created_at DESC", [noteId]);
    return rows.flatMap((r) => {
      const spec = parseVisual(r.spec);
      return spec ? [{ id: r.id, noteId: r.note_id, spec, createdAt: Number(r.created_at) }] : [];
    });
  },

  async addVisual(noteId: string, spec: VisualSpec): Promise<Visual> {
    const db = await getDb();
    const visual: Visual = { id: uid(), noteId, spec, createdAt: Date.now() };
    await db.execute("INSERT INTO visuals (id, note_id, kind, title, spec, created_at) VALUES (?, ?, ?, ?, ?, ?)", [
      visual.id,
      noteId,
      spec.kind,
      spec.title,
      JSON.stringify(spec),
      visual.createdAt,
    ]);
    return visual;
  },

  async deleteVisual(id: string): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM visuals WHERE id = ?", [id]);
  },
};
