export type HelpRouteShortcut = {
  to:
    | "/dashboard"
    | "/dashboard/informations"
    | "/dashboard/links"
    | "/dashboard/customize"
    | "/dashboard/customize-qr-code"
    | "/dashboard/profile"
    | "/dashboard/feedback"
    | "/dashboard/feedbacks"
    | "/dashboard/settings"
    | "/dashboard/account";
  label: string;
};

const KNOWN_ROUTES: ReadonlyArray<HelpRouteShortcut> = [
  { to: "/dashboard/customize-qr-code", label: "QR Code" },
  { to: "/dashboard/customize", label: "Appearance" },
  { to: "/dashboard/informations", label: "Edit Profile" },
  { to: "/dashboard/links", label: "My Links" },
  { to: "/dashboard/profile", label: "Preview & Share" },
  { to: "/dashboard/feedbacks", label: "Feedbacks" },
  { to: "/dashboard/feedback", label: "Feedback & Review" },
  { to: "/dashboard/settings", label: "Settings" },
  { to: "/dashboard/account", label: "Account & Security" },
  { to: "/dashboard", label: "Dashboard" },
];

/**
 * Extracts up to 3 allowlisted internal dashboard routes referenced in an
 * assistant reply so users can jump straight to the mentioned page.
 */
export function extractHelpRouteLinks(text: string): HelpRouteShortcut[] {
  const found: HelpRouteShortcut[] = [];
  const seen = new Set<string>();
  let remaining = text;

  for (const route of KNOWN_ROUTES) {
    // Match exact route path not followed by another slug character (e.g. avoid matching /dashboard inside /dashboard/settings)
    const escaped = route.to.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`${escaped}(?![a-z0-9/_-])`, "i");
    if (regex.test(remaining) && !seen.has(route.to)) {
      seen.add(route.to);
      found.push(route);
      // Strip matched longer paths so "/dashboard" does not also trigger when only "/dashboard/settings" appeared
      remaining = remaining.replace(new RegExp(escaped, "gi"), " ");
      if (found.length >= 3) break;
    }
  }

  return found;
}

export type InlineSegment =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "code"; value: string };

export function parseInlineSegments(line: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;

  for (const match of line.matchAll(tokenRegex)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      segments.push({ type: "text", value: line.slice(lastIndex, start) });
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      segments.push({ type: "bold", value: token.slice(2, -2) });
    } else if (token.startsWith("`") && token.endsWith("`")) {
      segments.push({ type: "code", value: token.slice(1, -1) });
    } else {
      segments.push({ type: "text", value: token });
    }
    lastIndex = start + token.length;
  }

  if (lastIndex < line.length) {
    segments.push({ type: "text", value: line.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ type: "text", value: line }];
}

export type FormattedBlock =
  | { type: "paragraph"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] };

export function parseFormattedBlocks(raw: string): FormattedBlock[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const blocks: FormattedBlock[] = [];
  let paragraphLines: string[] = [];
  let ulItems: string[] = [];
  let olItems: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: "paragraph", text: paragraphLines.join("\n") });
      paragraphLines = [];
    }
  };
  const flushUl = () => {
    if (ulItems.length > 0) {
      blocks.push({ type: "ul", items: ulItems });
      ulItems = [];
    }
  };
  const flushOl = () => {
    if (olItems.length > 0) {
      blocks.push({ type: "ol", items: olItems });
      olItems = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushUl();
      flushOl();
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      flushParagraph();
      flushOl();
      ulItems.push(bulletMatch[1]!.trim());
      continue;
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.*)$/);
    if (orderedMatch) {
      flushParagraph();
      flushUl();
      olItems.push(orderedMatch[1]!.trim());
      continue;
    }

    flushUl();
    flushOl();
    paragraphLines.push(line);
  }

  flushParagraph();
  flushUl();
  flushOl();

  return blocks;
}

export type SseEvent = {
  event: string;
  data: string;
};

/**
 * Parses complete Server-Sent Events frames from a streaming text buffer and
 * returns any trailing incomplete frame in `rest`.
 */
export function parseSseBuffer(buffer: string): { events: SseEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const events: SseEvent[] = [];
  let cursor = 0;

  while (true) {
    const boundary = normalized.indexOf("\n\n", cursor);
    if (boundary === -1) break;

    const frame = normalized.slice(cursor, boundary);
    cursor = boundary + 2;

    let event = "message";
    const dataLines: string[] = [];

    for (const line of frame.split("\n")) {
      if (!line || line.startsWith(":")) continue;
      const colonIdx = line.indexOf(":");
      const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
      let value = colonIdx === -1 ? "" : line.slice(colonIdx + 1);
      if (value.startsWith(" ")) value = value.slice(1);

      if (field === "event") {
        event = value || "message";
      } else if (field === "data") {
        dataLines.push(value);
      }
    }

    if (dataLines.length > 0) {
      events.push({ event, data: dataLines.join("\n") });
    }
  }

  return { events, rest: normalized.slice(cursor) };
}
