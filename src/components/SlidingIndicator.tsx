import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";

import { computeOffsetIndicatorRect, type IndicatorRect } from "@/lib/sliding-indicator";
import {
  createRectSpringState,
  stepRectSpring,
  type RectSpringState,
  type SpringConfig,
} from "@/lib/spring-motion";
import { cn } from "@/lib/utils";

export type SlidingIndicatorVariant = "pill" | "layer3" | "underline" | "sidebar" | "navbar";

const VARIANT_CLASSES: Record<SlidingIndicatorVariant, string> = {
  pill: "rounded-lg bg-primary/12 border border-primary/35 shadow-2xs",
  layer3: "dash-layer-3 rounded-md border",
  underline: "pointer-events-none",
  sidebar:
    "rounded-lg border border-[color-mix(in_oklab,var(--primary)_26%,rgba(15,23,42,0.08))] bg-gradient-to-br from-white/95 to-[color-mix(in_oklab,var(--primary)_10%,rgba(255,255,255,0.82))] shadow-[0_2px_8px_-4px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.96)] dark:border-[color-mix(in_oklab,var(--primary)_32%,rgba(255,255,255,0.09))] dark:from-[color-mix(in_oklab,var(--primary)_17%,rgba(255,255,255,0.06))] dark:to-[color-mix(in_oklab,var(--primary)_9%,rgba(255,255,255,0.03))] dark:shadow-[0_6px_16px_-8px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.14)]",
  navbar:
    "rounded-full bg-[color-mix(in_oklab,var(--primary)_13%,transparent)] border border-[color-mix(in_oklab,var(--primary)_26%,transparent)] shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] dark:bg-[color-mix(in_oklab,var(--primary)_16%,rgba(255,255,255,0.03))] dark:border-[color-mix(in_oklab,var(--primary)_32%,rgba(255,255,255,0.08))] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]",
};

const INDICATOR_SPRING: Partial<SpringConfig> = {
  stiffness: 380,
  damping: 32,
  mass: 0.9,
  restDelta: 0.15,
  restSpeed: 0.15,
};

const DEFAULT_ACTIVE_SELECTOR =
  '[data-indicator-active="true"], [data-active="true"], [data-state="active"], [aria-selected="true"], [aria-pressed="true"], [aria-checked="true"], [aria-current="page"]';

export function SlidingIndicator({
  containerRef,
  activeKey,
  targetSelector = DEFAULT_ACTIVE_SELECTOR,
  variant = "layer3",
  className,
  showAccentBar = false,
}: {
  containerRef: RefObject<HTMLElement | null>;
  activeKey?: string | number | boolean | null;
  targetSelector?: string;
  variant?: SlidingIndicatorVariant;
  className?: string;
  showAccentBar?: boolean;
}) {
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const springStateRef = useRef<RectSpringState | null>(null);
  const targetRectRef = useRef<IndicatorRect | null>(null);
  const rafIdRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0);

  const applyRectToDom = useCallback((rect: IndicatorRect | null, visible: boolean) => {
    const el = indicatorRef.current;
    if (!el) return;
    if (!rect || !visible) {
      el.style.opacity = "0";
      return;
    }
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
    el.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
    el.style.opacity = "1";
  }, []);

  const stopLoop = useCallback(() => {
    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = 0;
    }
  }, []);

  const startSpringTo = useCallback(
    (next: IndicatorRect | null) => {
      targetRectRef.current = next;
      if (!next || next.width <= 0 || next.height <= 0) {
        stopLoop();
        applyRectToDom(null, false);
        return;
      }

      const prefersReducedMotion =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      // Snap immediately on first mount, when previously hidden, or when reduced motion is preferred
      if (prefersReducedMotion || !springStateRef.current) {
        springStateRef.current = createRectSpringState(next);
        stopLoop();
        applyRectToDom(next, true);
        return;
      }

      if (indicatorRef.current?.style.opacity === "0") {
        springStateRef.current = createRectSpringState(next);
        stopLoop();
        applyRectToDom(next, true);
        return;
      }

      // If loop already running, it seamlessly retargets using updated targetRectRef + live velocity!
      if (rafIdRef.current) return;

      lastFrameTimeRef.current = performance.now();
      const step = (now: number) => {
        const dt = now - lastFrameTimeRef.current;
        lastFrameTimeRef.current = now;
        const target = targetRectRef.current;
        const current = springStateRef.current;

        if (!target || !current) {
          rafIdRef.current = 0;
          return;
        }

        const stepped = stepRectSpring(current, target, dt, INDICATOR_SPRING);
        springStateRef.current = stepped;

        applyRectToDom(
          {
            x: stepped.x.position,
            y: stepped.y.position,
            width: Math.max(0, stepped.width.position),
            height: Math.max(0, stepped.height.position),
          },
          true,
        );

        if (!stepped.resting) {
          rafIdRef.current = requestAnimationFrame(step);
        } else {
          rafIdRef.current = 0;
          applyRectToDom(target, true);
        }
      };

      rafIdRef.current = requestAnimationFrame(step);
    },
    [applyRectToDom, stopLoop],
  );

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    let target: HTMLElement | null = null;
    if (activeKey !== undefined && activeKey !== null && activeKey !== false) {
      const keyStr = String(activeKey);
      const candidates = container.querySelectorAll<HTMLElement>("[data-indicator-id]");
      for (const el of candidates) {
        if (el.dataset.indicatorId === keyStr) {
          target = el;
          break;
        }
      }
    }
    if (!target && activeKey !== null) {
      target = container.querySelector<HTMLElement>(targetSelector);
    }

    if (!target) {
      startSpringTo(null);
      return;
    }

    let next = computeOffsetIndicatorRect(container, target);
    if (!next) {
      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      if (targetRect.width <= 0 || targetRect.height <= 0) {
        startSpringTo(null);
        return;
      }
      next = {
        x: targetRect.left - containerRect.left - container.clientLeft + container.scrollLeft,
        y: targetRect.top - containerRect.top - container.clientTop + container.scrollTop,
        width: targetRect.width,
        height: targetRect.height,
      };
    }

    startSpringTo(next);
  }, [containerRef, activeKey, targetSelector, startSpringTo]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => measure());
    observer.observe(container);
    for (const child of Array.from(container.children)) {
      if (child instanceof HTMLElement && !child.dataset.slidingIndicator) {
        observer.observe(child);
      }
    }

    const mutationObserver =
      typeof MutationObserver !== "undefined" ? new MutationObserver(() => measure()) : null;
    mutationObserver?.observe(container, {
      attributes: true,
      attributeFilter: [
        "data-state",
        "data-active",
        "data-indicator-active",
        "aria-selected",
        "aria-pressed",
        "aria-checked",
        "aria-current",
      ],
      subtree: true,
      childList: true,
    });

    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(() => measure());
    }

    return () => {
      observer.disconnect();
      mutationObserver?.disconnect();
    };
  }, [containerRef, measure, activeKey]);

  useEffect(() => stopLoop, [stopLoop]);

  return (
    <span
      ref={indicatorRef}
      data-sliding-indicator="true"
      aria-hidden="true"
      style={{
        left: 0,
        top: 0,
        width: "0px",
        height: "0px",
        transform: "translate3d(0, 0, 0)",
        opacity: 0,
      }}
      className={cn(
        "pointer-events-none absolute z-0 transition-opacity duration-150 motion-reduce:transition-none",
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {variant === "underline" ? (
        <span className="absolute inset-x-1 bottom-0 h-[2.5px] rounded-full bg-primary shadow-[0_0_10px_color-mix(in_oklab,var(--primary)_45%,transparent)]" />
      ) : null}
      {variant === "navbar" ? (
        <span className="absolute inset-x-3 -bottom-px h-[2px] rounded-full bg-primary/90 shadow-[0_1px_8px_color-mix(in_oklab,var(--primary)_50%,transparent)]" />
      ) : null}
      {(variant === "sidebar" || showAccentBar) && (
        <span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-primary" />
      )}
    </span>
  );
}
