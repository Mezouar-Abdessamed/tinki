export const ELASTIC_MAX_PULL_PX = 88;
export const ELASTIC_RESISTANCE = 0.42;
export const ELASTIC_MAX_RAW_PULL_PX = 900;
export const ELASTIC_WHEEL_IDLE_MS = 120;
export const ELASTIC_SPRING_STIFFNESS = 230;
export const ELASTIC_SPRING_DAMPING = 25;
export const ELASTIC_SETTLE_OFFSET_PX = 0.15;
export const ELASTIC_SETTLE_VELOCITY = 0.5;
export const ELASTIC_ACTIVE_CLASS = "elastic-overscroll-active";

export type ElasticDirection = "top" | "bottom";

export interface ElasticSpringState {
  offset: number;
  velocity: number;
}

export interface ElasticSpringStep extends ElasticSpringState {
  settled: boolean;
}

/**
 * Asymptotically maps a signed overscroll pull (px) into a smooth rubber-band
 * visual offset bounded by `maxPull`.
 */
export function applyElasticResistance(
  rawPull: number,
  maxPull = ELASTIC_MAX_PULL_PX,
  resistance = ELASTIC_RESISTANCE,
): number {
  if (!Number.isFinite(rawPull) || rawPull === 0) return 0;
  const safeMax = Number.isFinite(maxPull) && maxPull > 0 ? maxPull : ELASTIC_MAX_PULL_PX;
  const safeResistance =
    Number.isFinite(resistance) && resistance > 0 ? resistance : ELASTIC_RESISTANCE;
  const sign = Math.sign(rawPull);
  const abs = Math.abs(rawPull);
  return sign * ((safeMax * abs * safeResistance) / (safeMax + abs * safeResistance));
}

export function clampElasticRawPull(rawPull: number, maxRaw = ELASTIC_MAX_RAW_PULL_PX): number {
  if (!Number.isFinite(rawPull)) return 0;
  const safeMax = Number.isFinite(maxRaw) && maxRaw > 0 ? maxRaw : ELASTIC_MAX_RAW_PULL_PX;
  return Math.max(-safeMax, Math.min(safeMax, rawPull));
}

export function isAtScrollBoundary(
  scrollTop: number,
  viewportHeight: number,
  scrollHeight: number,
  direction: ElasticDirection,
  epsilon = 1,
): boolean {
  const safeTop = Number.isFinite(scrollTop) ? Math.max(0, scrollTop) : 0;
  const safeView = Number.isFinite(viewportHeight) ? Math.max(0, viewportHeight) : 0;
  const safeHeight = Number.isFinite(scrollHeight) ? Math.max(0, scrollHeight) : 0;
  if (direction === "top") {
    return safeTop <= epsilon;
  }
  return safeTop + safeView >= safeHeight - epsilon;
}

/**
 * Advances a damped spring returning toward offset = 0.
 * Frame delta is clamped to keep tabs that wake from background sleep stable.
 */
export function stepElasticSpring(
  state: ElasticSpringState,
  dtSeconds: number,
  stiffness = ELASTIC_SPRING_STIFFNESS,
  damping = ELASTIC_SPRING_DAMPING,
): ElasticSpringStep {
  const dt = Number.isFinite(dtSeconds) ? Math.min(0.05, Math.max(0.001, dtSeconds)) : 1 / 60;
  const acceleration = -stiffness * state.offset - damping * state.velocity;
  const velocity = state.velocity + acceleration * dt;
  const offset = state.offset + velocity * dt;

  if (
    Math.abs(offset) <= ELASTIC_SETTLE_OFFSET_PX &&
    Math.abs(velocity) <= ELASTIC_SETTLE_VELOCITY
  ) {
    return { offset: 0, velocity: 0, settled: true };
  }

  return { offset, velocity, settled: false };
}

/**
 * Extracts the first (top) or last (bottom) color stop from a CSS gradient string
 * so the viewport edge matches full-page gradient backgrounds during rubber-band pulls.
 */
export function extractGradientEdgeColor(
  backgroundImage: string,
  edge: ElasticDirection,
): string | null {
  if (!backgroundImage || !backgroundImage.includes("gradient(")) return null;
  const matches = backgroundImage.match(
    /(?:rgba?|hsla?|oklch|oklab|color)\([^)]+\)|#[0-9a-f]{3,8}\b/gi,
  );
  if (!matches || matches.length === 0) return null;
  return edge === "top" ? (matches[0] ?? null) : (matches[matches.length - 1] ?? null);
}

function getDeltaPixels(event: WheelEvent): number {
  if (event.deltaMode === 1) return event.deltaY * 16;
  if (event.deltaMode === 2) return event.deltaY * window.innerHeight;
  return event.deltaY;
}

function isScrollableOverflow(value: string): boolean {
  return value === "auto" || value === "scroll" || value === "overlay";
}

function shouldIgnoreElasticTarget(
  target: EventTarget | null,
  direction: ElasticDirection,
): boolean {
  if (!(target instanceof Element)) return false;

  let el: Element | null = target;
  while (el && el !== document.body && el !== document.documentElement) {
    if (
      el.hasAttribute("data-elastic-prevent") ||
      el.getAttribute("role") === "dialog" ||
      el.getAttribute("role") === "listbox" ||
      el.getAttribute("role") === "menu"
    ) {
      return true;
    }

    const style = window.getComputedStyle(el);
    if (isScrollableOverflow(style.overflowY) && el.scrollHeight > el.clientHeight + 1) {
      if (style.overscrollBehaviorY === "contain" || style.overscrollBehaviorY === "none") {
        return true;
      }
      if (direction === "top" && el.scrollTop > 1) return true;
      if (direction === "bottom" && el.scrollTop + el.clientHeight < el.scrollHeight - 1) {
        return true;
      }
    }

    el = el.parentElement;
  }

  return false;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Attaches passive wheel & touch elastic rubber-band overscroll to `document.body`.
 * Clears inline transform/will-change whenever settled so fixed/sticky layouts stay native.
 */
export function mountElasticOverscroll(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const html = document.documentElement;
  const body = document.body;
  if (!html || !body) return () => {};

  let rawPull = 0;
  let offset = 0;
  let velocity = 0;
  let springRaf: number | null = null;
  let pullRaf: number | null = null;
  let wheelReleaseTimer: number | null = null;
  let lastFrameTime = 0;
  let active = false;

  let touchStartX = 0;
  let touchStartY = 0;
  let touchTracking = false;
  let touchDraggingElastic = false;
  let touchDirection: ElasticDirection | null = null;

  let htmlEdgeBgSynced: ElasticDirection | null = null;

  const isTransparentBg = (value: string) =>
    !value || value === "transparent" || value === "rgba(0, 0, 0, 0)";

  const syncEdgeBackground = (edge: ElasticDirection) => {
    const mainEl = body.querySelector("main");
    const shellEl = body.querySelector(".dash-shell");
    const mainStyle = mainEl ? window.getComputedStyle(mainEl) : null;
    const gradientEdge = mainStyle
      ? extractGradientEdgeColor(mainStyle.backgroundImage, edge)
      : null;
    const mainBg = mainStyle?.backgroundColor ?? "";
    const shellBg = shellEl ? window.getComputedStyle(shellEl).backgroundColor : "";
    const bodyBg = window.getComputedStyle(body).backgroundColor;
    const edgeBg =
      gradientEdge ??
      (!isTransparentBg(mainBg)
        ? mainBg
        : !isTransparentBg(shellBg)
          ? shellBg
          : !isTransparentBg(bodyBg)
            ? bodyBg
            : "");
    if (edgeBg) {
      html.style.backgroundColor = edgeBg;
      htmlEdgeBgSynced = edge;
    }
  };

  const applyTransform = (nextOffset: number) => {
    offset = nextOffset;
    if (nextOffset === 0) {
      body.style.transform = "";
      body.style.willChange = "";
      if (htmlEdgeBgSynced) {
        html.style.backgroundColor = "";
        htmlEdgeBgSynced = null;
      }
    } else {
      const edge: ElasticDirection = nextOffset > 0 ? "top" : "bottom";
      if (htmlEdgeBgSynced !== edge) {
        syncEdgeBackground(edge);
      }
      body.style.willChange = "transform";
      body.style.transform = `translate3d(0, ${nextOffset.toFixed(2)}px, 0)`;
    }
  };

  const stopTimers = () => {
    if (wheelReleaseTimer !== null) {
      window.clearTimeout(wheelReleaseTimer);
      wheelReleaseTimer = null;
    }
    if (pullRaf !== null) {
      window.cancelAnimationFrame(pullRaf);
      pullRaf = null;
    }
    if (springRaf !== null) {
      window.cancelAnimationFrame(springRaf);
      springRaf = null;
    }
  };

  const resetImmediately = () => {
    stopTimers();
    rawPull = 0;
    velocity = 0;
    touchTracking = false;
    touchDraggingElastic = false;
    touchDirection = null;
    applyTransform(0);
  };

  const schedulePullRender = () => {
    if (pullRaf !== null) return;
    pullRaf = window.requestAnimationFrame(() => {
      pullRaf = null;
      applyTransform(applyElasticResistance(rawPull));
    });
  };

  const startSpringBack = () => {
    if (wheelReleaseTimer !== null) {
      window.clearTimeout(wheelReleaseTimer);
      wheelReleaseTimer = null;
    }
    if (pullRaf !== null) {
      window.cancelAnimationFrame(pullRaf);
      pullRaf = null;
    }
    if (rawPull === 0 && offset === 0) return;

    rawPull = 0;
    velocity = 0;
    if (springRaf !== null) return;

    lastFrameTime = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastFrameTime) / 1000;
      lastFrameTime = now;
      const next = stepElasticSpring({ offset, velocity }, dt);
      velocity = next.velocity;
      applyTransform(next.offset);
      if (next.settled) {
        springRaf = null;
        return;
      }
      springRaf = window.requestAnimationFrame(tick);
    };
    springRaf = window.requestAnimationFrame(tick);
  };

  const scheduleWheelRelease = () => {
    if (wheelReleaseTimer !== null) {
      window.clearTimeout(wheelReleaseTimer);
    }
    wheelReleaseTimer = window.setTimeout(() => {
      wheelReleaseTimer = null;
      startSpringBack();
    }, ELASTIC_WHEEL_IDLE_MS);
  };

  const getScrollMetrics = () => ({
    scrollTop: window.scrollY || html.scrollTop || body.scrollTop || 0,
    viewportHeight: window.innerHeight || html.clientHeight || 0,
    scrollHeight: Math.max(html.scrollHeight, body.scrollHeight),
  });

  const onWheel = (event: WheelEvent) => {
    if (!active || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

    const deltaY = getDeltaPixels(event);
    if (deltaY === 0) return;

    const direction: ElasticDirection = deltaY < 0 ? "top" : "bottom";
    const { scrollTop, viewportHeight, scrollHeight } = getScrollMetrics();

    if (!isAtScrollBoundary(scrollTop, viewportHeight, scrollHeight, direction)) {
      // Scrolling back into the page cancels any pending edge pull.
      if (rawPull !== 0 || offset !== 0) startSpringBack();
      return;
    }

    if (shouldIgnoreElasticTarget(event.target, direction)) return;

    if (springRaf !== null) {
      window.cancelAnimationFrame(springRaf);
      springRaf = null;
      velocity = 0;
    }

    // Wheel delta < 0 pulls page down (positive translateY); delta > 0 pulls page up (negative).
    rawPull = clampElasticRawPull(rawPull - deltaY);
    schedulePullRender();
    scheduleWheelRelease();
  };

  const onTouchStart = (event: TouchEvent) => {
    if (!active || event.touches.length !== 1) {
      touchTracking = false;
      return;
    }
    const touch = event.touches[0];
    if (!touch) return;
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    touchTracking = true;
    touchDraggingElastic = false;
    touchDirection = null;
  };

  const onTouchMove = (event: TouchEvent) => {
    if (!active || !touchTracking || event.touches.length !== 1) return;
    const touch = event.touches[0];
    if (!touch) return;

    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;

    if (!touchDraggingElastic) {
      if (Math.abs(dy) < 4 || Math.abs(dx) > Math.abs(dy)) return;
      const direction: ElasticDirection = dy > 0 ? "top" : "bottom";
      const { scrollTop, viewportHeight, scrollHeight } = getScrollMetrics();
      if (!isAtScrollBoundary(scrollTop, viewportHeight, scrollHeight, direction)) {
        touchTracking = false;
        return;
      }
      if (shouldIgnoreElasticTarget(event.target, direction)) {
        touchTracking = false;
        return;
      }
      touchDraggingElastic = true;
      touchDirection = direction;
      if (springRaf !== null) {
        window.cancelAnimationFrame(springRaf);
        springRaf = null;
        velocity = 0;
      }
    }

    if ((touchDirection === "top" && dy <= 0) || (touchDirection === "bottom" && dy >= 0)) {
      touchDraggingElastic = false;
      touchDirection = null;
      if (rawPull !== 0 || offset !== 0) startSpringBack();
      return;
    }

    rawPull = clampElasticRawPull(dy);
    schedulePullRender();
  };

  const onTouchEnd = () => {
    if (!touchTracking && !touchDraggingElastic) return;
    touchTracking = false;
    touchDraggingElastic = false;
    touchDirection = null;
    if (rawPull !== 0 || offset !== 0) {
      startSpringBack();
    }
  };

  const onScroll = () => {
    if (rawPull === 0 && offset === 0) return;
    const { scrollTop, viewportHeight, scrollHeight } = getScrollMetrics();
    const pullingDown = rawPull > 0 || offset > 0;
    const stillAtEdge = pullingDown
      ? isAtScrollBoundary(scrollTop, viewportHeight, scrollHeight, "top")
      : isAtScrollBoundary(scrollTop, viewportHeight, scrollHeight, "bottom");
    if (!stillAtEdge) {
      startSpringBack();
    }
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === "hidden") {
      resetImmediately();
    }
  };

  const syncReducedMotion = () => {
    const shouldBeActive = !prefersReducedMotion();
    if (shouldBeActive === active) return;
    active = shouldBeActive;
    html.classList.toggle(ELASTIC_ACTIVE_CLASS, active);
    if (!active) {
      resetImmediately();
    }
  };

  syncReducedMotion();

  const motionMedia =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;

  window.addEventListener("wheel", onWheel, { passive: true });
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchmove", onTouchMove, { passive: true });
  window.addEventListener("touchend", onTouchEnd, { passive: true });
  window.addEventListener("touchcancel", onTouchEnd, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("blur", resetImmediately);
  document.addEventListener("visibilitychange", onVisibilityChange);
  motionMedia?.addEventListener("change", syncReducedMotion);

  return () => {
    active = false;
    resetImmediately();
    html.classList.remove(ELASTIC_ACTIVE_CLASS);
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchmove", onTouchMove);
    window.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("touchcancel", onTouchEnd);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("blur", resetImmediately);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    motionMedia?.removeEventListener("change", syncReducedMotion);
  };
}
