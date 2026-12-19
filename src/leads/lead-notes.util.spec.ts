import { appendLeadNote, serializeNotesHistory } from "./lead-notes.util";

describe("appendLeadNote", () => {
  it("seeds history from the current notes and appends a new follow-up", () => {
    const result = appendLeadNote({
      history: [],
      currentNotes: "First call",
      nextNotes: "Asked for pricing",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      now: new Date("2026-01-02T00:00:00.000Z"),
    });
    expect(result.appended).toBe(true);
    expect(result.notes).toBe("Asked for pricing");
    expect(result.notesHistory.map((row) => row.text)).toEqual([
      "First call",
      "Asked for pricing",
    ]);
  });

  it("does not duplicate an unchanged note", () => {
    const result = appendLeadNote({
      history: [
        { text: "First call", createdAt: new Date("2026-01-01T00:00:00.000Z") },
      ],
      currentNotes: "First call",
      nextNotes: "First call",
    });
    expect(result.appended).toBe(false);
    expect(result.notesHistory).toHaveLength(1);
  });
});

describe("serializeNotesHistory", () => {
  it("falls back to the legacy notes snapshot", () => {
    expect(
      serializeNotesHistory([], "Legacy note", "2026-01-01T00:00:00.000Z"),
    ).toEqual([
      {
        text: "Legacy note",
        createdAt: "2026-01-01T00:00:00.000Z",
        createdBy: null,
      },
    ]);
  });
});
