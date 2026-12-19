import { describe, expect, it } from "vitest";

import { splitTinkiBrandTokens } from "@/lib/tinki-brand-tokens";

describe("splitTinkiBrandTokens", () => {
  it("replaces standalone Tinki occurrences while preserving surrounding punctuation and spaces", () => {
    expect(splitTinkiBrandTokens("Powered by Tinki")).toEqual([
      { type: "text", value: "Powered by " },
      { type: "logo", value: "Tinki" },
    ]);

    expect(splitTinkiBrandTokens("What is Tinki?")).toEqual([
      { type: "text", value: "What is " },
      { type: "logo", value: "Tinki" },
      { type: "text", value: "?" },
    ]);

    expect(splitTinkiBrandTokens("© 2026 Tinki All rights reserved")).toEqual([
      { type: "text", value: "© 2026 " },
      { type: "logo", value: "Tinki" },
      { type: "text", value: " All rights reserved" },
    ]);
  });

  it("handles Arabic RTL strings cleanly", () => {
    expect(splitTinkiBrandTokens("مدعوم من Tinki")).toEqual([
      { type: "text", value: "مدعوم من " },
      { type: "logo", value: "Tinki" },
    ]);
  });

  it("preserves URLs and email addresses containing tinki", () => {
    expect(splitTinkiBrandTokens("tinki.app/abdessamed")).toEqual([
      { type: "text", value: "tinki.app/abdessamed" },
    ]);

    expect(splitTinkiBrandTokens("Contact abdessamed@tinki.app or Tinki")).toEqual([
      { type: "text", value: "Contact abdessamed@tinki.app or " },
      { type: "logo", value: "Tinki" },
    ]);
  });
});
