import { describe, expect, it } from "vitest";

import { normalizeNoteBody } from "../commands/ticketsNote.js";

describe("normalizeNoteBody", () => {
  it("trims note bodies", () => {
    expect(normalizeNoteBody("  hello world  ")).toBe("hello world");
  });

  it("rejects empty note bodies", () => {
    expect(() => normalizeNoteBody("   ")).toThrowError(/cannot be empty/i);
  });
});
