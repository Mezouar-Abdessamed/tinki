import {
  useLayoutEffect,
  useRef,
  type ComponentPropsWithoutRef,
  type ElementType,
  type ReactNode,
} from "react";

import { computeFlipDeltas, type FlipRect } from "@/lib/spring-motion";
import { cn } from "@/lib/utils";

type FlipListProps<T extends ElementType = "div"> = {
  as?: T;
  /** Key array or primitive signature representing the visible order/set; changes trigger FLIP capture. */
  orderKey?: string | number | readonly (string | number)[];
  /** IDs currently under pointer drag so FLIP won't fight active drag transforms. */
  skipIds?: ReadonlySet<string>;
  /** Duration in ms for settle animation. */
  duration?: number;
  /** Optional ID of a recently restored/inserted item to softly pulse-highlight. */
  restoredId?: string | null;
  children: ReactNode;
  className?: string;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "children" | "className">;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Interruptible FLIP animation container.
 * Any child element carrying `data-flip-id="..."` automatically animates from its exact
 * pre-commit visual bounding box (accounting for any in-flight FLIP transform!) to its new slot.
 */
export function FlipList<T extends ElementType = "div">({
  as,
  orderKey,
  skipIds,
  duration = 340,
  restoredId,
  children,
  className,
  ...rest
}: FlipListProps<T>) {
  const Component = (as ?? "div") as ElementType;
  const containerRef = useRef<HTMLElement>(null);
  const prevNaturalRectsRef = useRef<Map<string, FlipRect>>(new Map());
  const prevIdsRef = useRef<Set<string>>(new Set());
  const hasMountedRef = useRef(false);

  const normalizedKey = Array.isArray(orderKey) ? orderKey.join("|") : String(orderKey ?? "");

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const nodes = Array.from(container.querySelectorAll<HTMLElement>("[data-flip-id]"));
    const reduced = prefersReducedMotion();

    // Step 1: Capture post-commit rect BEFORE cancelling our active WAAPI animations,
    // so we can extract exact live in-flight offset `(withAnim - cleanNatural)`.
    const activeNodes = new Map<string, HTMLElement>();
    const withAnimRects = new Map<string, { left: number; top: number; hasAnim: boolean }>();

    for (const el of nodes) {
      const id = el.dataset.flipId;
      if (!id) continue;
      activeNodes.set(id, el);

      let hadFlipAnim = false;
      if (typeof el.getAnimations === "function") {
        for (const anim of el.getAnimations()) {
          if (anim.id === "tinki-flip") {
            hadFlipAnim = true;
            break;
          }
        }
      }

      if (hadFlipAnim) {
        const r = el.getBoundingClientRect();
        withAnimRects.set(id, { left: r.left, top: r.top, hasAnim: true });
      }

      if (typeof el.getAnimations === "function") {
        for (const anim of el.getAnimations()) {
          if (anim.id === "tinki-flip" || anim.id === "tinki-flip-enter") {
            anim.cancel();
          }
        }
      }
    }

    // Step 2: Measure clean post-sort natural layout rects without any FLIP transform.
    const nextNaturalRects = new Map<string, FlipRect>();
    const currentIds = new Set<string>();

    for (const [id, el] of activeNodes) {
      currentIds.add(id);
      const r = el.getBoundingClientRect();
      nextNaturalRects.set(id, { left: r.left, top: r.top, width: r.width, height: r.height });
    }

    // Step 3: Reconstruct exact pre-commit visual rects = prevNatural + activeInFlightOffset
    if (hasMountedRef.current && !reduced && typeof Element !== "undefined") {
      const sourceVisualRects = new Map<string, FlipRect>();
      for (const [id, prevNatural] of prevNaturalRectsRef.current) {
        const nextNatural = nextNaturalRects.get(id);
        const withAnim = withAnimRects.get(id);
        if (withAnim?.hasAnim && nextNatural) {
          const inFlightDx = withAnim.left - nextNatural.left;
          const inFlightDy = withAnim.top - nextNatural.top;
          sourceVisualRects.set(id, {
            left: prevNatural.left + inFlightDx,
            top: prevNatural.top + inFlightDy,
            width: prevNatural.width,
            height: prevNatural.height,
          });
        } else {
          sourceVisualRects.set(id, prevNatural);
        }
      }

      const deltas = computeFlipDeltas(sourceVisualRects, nextNaturalRects);

      for (const [id, el] of activeNodes) {
        if (skipIds?.has(id)) continue;

        const delta = deltas.get(id);
        const isRestored = restoredId === id;
        const isNewlyInserted = !prevIdsRef.current.has(id);

        if (delta && typeof el.animate === "function") {
          const anim = el.animate(
            [
              {
                transform: `translate3d(${delta.dx}px, ${delta.dy}px, 0)`,
              },
              {
                transform: "translate3d(0, 0, 0)",
              },
            ],
            {
              id: "tinki-flip",
              duration,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            },
          );
          void anim.finished.catch(() => {});
        } else if ((isNewlyInserted || isRestored) && typeof el.animate === "function") {
          const anim = el.animate(
            [
              {
                opacity: 0,
                transform: "translate3d(0, 8px, 0) scale(0.975)",
              },
              {
                opacity: 1,
                transform: "translate3d(0, 0, 0) scale(1)",
              },
            ],
            {
              id: "tinki-flip-enter",
              duration: Math.min(320, duration),
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            },
          );
          void anim.finished.catch(() => {});
        }
      }
    }

    prevNaturalRectsRef.current = nextNaturalRects;
    prevIdsRef.current = currentIds;
    hasMountedRef.current = true;
  }, [normalizedKey, children, duration, restoredId, skipIds]);

  return (
    <Component ref={containerRef} data-flip-list="true" className={cn(className)} {...rest}>
      {children}
    </Component>
  );
}
