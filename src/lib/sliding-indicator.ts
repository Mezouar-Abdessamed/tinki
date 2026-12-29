export type IndicatorRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type OffsetNode = {
  offsetLeft: number;
  offsetTop: number;
  offsetWidth: number;
  offsetHeight: number;
  offsetParent: unknown;
};

/**
 * Walks offsetParent links up to `container` so coordinates stay immune to
 * CSS transforms/scales (e.g., active button press) and RTL overflow quirks.
 */
export function computeOffsetIndicatorRect(
  container: unknown,
  target: OffsetNode | null | undefined,
): IndicatorRect | null {
  if (!container || !target) return null;
  const width = target.offsetWidth;
  const height = target.offsetHeight;
  if (width <= 0 || height <= 0) return null;

  let x = 0;
  let y = 0;
  let current: OffsetNode | null = target;
  let reachedContainer = false;
  let depth = 0;

  while (current && depth < 12) {
    x += current.offsetLeft;
    y += current.offsetTop;
    if (current.offsetParent === container) {
      reachedContainer = true;
      break;
    }
    current = (current.offsetParent as OffsetNode | null) ?? null;
    depth += 1;
  }

  if (!reachedContainer) return null;
  return { x, y, width, height };
}

export type SectionBound = {
  id: string;
  top: number;
  height: number;
};

/**
 * Picks the active landing section for the navbar indicator based on viewport
 * scroll position. Returns `null` while still at the top hero above the first section.
 */
export function resolveActiveSectionId(
  sections: ReadonlyArray<SectionBound>,
  scrollY: number,
  viewportHeight: number,
  triggerRatio = 0.32,
): string | null {
  if (sections.length === 0) return null;
  const sorted = [...sections].sort((a, b) => a.top - b.top);
  const first = sorted[0]!;
  const probeY = scrollY + Math.max(88, Math.round(viewportHeight * triggerRatio));

  if (scrollY < 48 || probeY < first.top - 40) {
    return null;
  }

  let active = first.id;
  for (const section of sorted) {
    if (probeY >= section.top) {
      active = section.id;
    } else {
      break;
    }
  }
  return active;
}
