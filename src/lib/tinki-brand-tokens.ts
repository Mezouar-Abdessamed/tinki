export interface TinkiBrandToken {
  type: "text" | "logo";
  value: string;
}

/**
 * Splits a display string into plain text segments and standalone "Tinki" brand
 * tokens while preserving URLs (tinki.app) and email addresses (abdessamed@tinki.app).
 */
export function splitTinkiBrandTokens(text: string): TinkiBrandToken[] {
  if (!text) return [];

  const tokens: TinkiBrandToken[] = [];
  const pattern = /(^|[^./@a-zA-Z0-9_-])(tinki)(?=$|[^./@a-zA-Z0-9_-])/gi;
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const matchIndex = match.index ?? 0;
    const prefix = match[1] ?? "";
    const word = match[2] ?? "";
    const wordStart = matchIndex + prefix.length;

    if (wordStart > lastIndex) {
      tokens.push({ type: "text", value: text.slice(lastIndex, wordStart) });
    }
    tokens.push({ type: "logo", value: word });
    lastIndex = wordStart + word.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: "text", value: text.slice(lastIndex) });
  }

  return tokens;
}
