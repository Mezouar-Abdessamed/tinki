import { describe, expect, it } from "vitest";

import { evaluatePassword } from "@/components/PasswordFeedback";

describe("evaluatePassword", () => {
  it("returns empty evaluation for empty input", () => {
    const result = evaluatePassword("");
    expect(result.level).toBe(0);
    expect(result.label).toBe("");
    expect(result.allMet).toBe(false);
    expect(result.requirements.every((r) => !r.met)).toBe(true);
  });

  it("flags weak short passwords without numbers", () => {
    const result = evaluatePassword("abc");
    expect(result.level).toBe(1);
    expect(result.label).toBe("Weak");
    expect(result.requirements).toEqual([
      { key: "length", label: "At least 8 characters", met: false },
      { key: "letter", label: "At least one letter", met: true },
      { key: "number", label: "At least one number", met: false },
    ]);
  });

  it("rates partially satisfied passwords as Fair", () => {
    const result = evaluatePassword("abcdefg1");
    // 8 chars + letter + number = Strong
    expect(result.allMet).toBe(true);
    expect(result.level).toBe(3);
    expect(result.label).toBe("Strong");

    const fair = evaluatePassword("abc123");
    expect(fair.allMet).toBe(false);
    expect(fair.level).toBe(2);
    expect(fair.label).toBe("Fair");
  });

  it("rates long or complex passwords meeting all rules as Very strong", () => {
    expect(evaluatePassword("abcdefgh1234").level).toBe(4);
    expect(evaluatePassword("abcdefgh1234").label).toBe("Very strong");
    expect(evaluatePassword("Abc123!@").level).toBe(4);
    expect(evaluatePassword("Abc123!@").label).toBe("Very strong");
  });
});
