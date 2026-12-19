import { Types } from "mongoose";

export type LeadNoteEntry = {
  text: string;
  createdAt: Date;
  createdBy?: Types.ObjectId | string | null;
};

export function normalizeNoteText(value: unknown): string {
  return String(value ?? "").trim();
}

export function seedNotesHistory(
  notes: unknown,
  createdAt?: Date | null,
  createdBy?: Types.ObjectId | string | null,
): LeadNoteEntry[] {
  const text = normalizeNoteText(notes);
  if (!text) return [];
  return [
    {
      text,
      createdAt:
        createdAt instanceof Date && !Number.isNaN(createdAt.getTime())
          ? createdAt
          : new Date(),
      createdBy: createdBy ?? null,
    },
  ];
}

/**
 * Append a follow-up note. Prior entries are never rewritten.
 * If history is empty, the current `notes` snapshot is seeded first so older
 * leads keep their original text as the first history row.
 */
export function appendLeadNote(input: {
  history?: LeadNoteEntry[] | null;
  currentNotes?: unknown;
  nextNotes: unknown;
  createdAt?: Date | null;
  createdBy?: Types.ObjectId | string | null;
  now?: Date;
}): { notes: string; notesHistory: LeadNoteEntry[]; appended: boolean } {
  const next = normalizeNoteText(input.nextNotes);
  const existing = Array.isArray(input.history) ? [...input.history] : [];
  const history =
    existing.length > 0
      ? existing
      : seedNotesHistory(input.currentNotes, input.createdAt, input.createdBy);
  const latest = history.length
    ? normalizeNoteText(history[history.length - 1]?.text)
    : normalizeNoteText(input.currentNotes);

  if (!next) {
    return {
      notes: latest,
      notesHistory: history,
      appended: false,
    };
  }

  if (next === latest) {
    return {
      notes: latest || next,
      notesHistory: history.length
        ? history
        : seedNotesHistory(next, input.now, input.createdBy),
      appended: false,
    };
  }

  const entry: LeadNoteEntry = {
    text: next,
    createdAt: input.now ?? new Date(),
    createdBy: input.createdBy ?? null,
  };
  return {
    notes: next,
    notesHistory: [...history, entry],
    appended: true,
  };
}

export function serializeNotesHistory(
  history: unknown,
  fallbackNotes?: unknown,
  fallbackAt?: unknown,
): { text: string; createdAt: string | null; createdBy: string | null }[] {
  const rows = Array.isArray(history) ? history : [];
  const serialized = rows
    .map((row) => {
      const item = row as LeadNoteEntry;
      const text = normalizeNoteText(item?.text);
      if (!text) return null;
      const createdAt =
        item?.createdAt instanceof Date
          ? item.createdAt.toISOString()
          : item?.createdAt
            ? new Date(String(item.createdAt)).toISOString()
            : null;
      const createdBy =
        item?.createdBy != null && String(item.createdBy).trim()
          ? String(item.createdBy)
          : null;
      return {
        text,
        createdAt: createdAt && createdAt !== "Invalid Date" ? createdAt : null,
        createdBy,
      };
    })
    .filter(
      (
        row,
      ): row is {
        text: string;
        createdAt: string | null;
        createdBy: string | null;
      } => row != null,
    );

  if (serialized.length) return serialized;
  const text = normalizeNoteText(fallbackNotes);
  if (!text) return [];
  const at =
    fallbackAt instanceof Date
      ? fallbackAt.toISOString()
      : fallbackAt
        ? new Date(String(fallbackAt)).toISOString()
        : null;
  return [
    {
      text,
      createdAt: at && at !== "Invalid Date" ? at : null,
      createdBy: null,
    },
  ];
}
