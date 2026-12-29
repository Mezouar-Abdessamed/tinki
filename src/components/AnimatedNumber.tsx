import { useEffect, useMemo, useRef, useState } from "react";

import { formatAnimatedValue, parseNumericDisplay } from "@/lib/number-counter";
import { createSpringState, stepSpring, type SpringState } from "@/lib/spring-motion";
import { cn } from "@/lib/utils";

export function AnimatedNumber({
  value,
  decimals,
  useGrouping,
  prefix,
  suffix,
  duration = 680,
  triggerOnView = false,
  animateOnMount = true,
  className,
}: {
  value: number | string;
  decimals?: number;
  useGrouping?: boolean;
  prefix?: string;
  suffix?: string;
  duration?: number;
  triggerOnView?: boolean;
  animateOnMount?: boolean;
  className?: string;
}) {
  const parsed = useMemo(() => parseNumericDisplay(value), [value]);
  const target = parsed?.target ?? 0;
  const resolvedDecimals = decimals ?? parsed?.decimals ?? 0;
  const resolvedGrouping = useGrouping ?? parsed?.useGrouping ?? true;
  const resolvedPrefix = prefix ?? parsed?.prefix ?? "";
  const resolvedSuffix = suffix ?? parsed?.suffix ?? "";

  const hostRef = useRef<HTMLSpanElement>(null);
  const initialVal = animateOnMount ? 0 : target;
  const springRef = useRef<SpringState>(createSpringState(initialVal));
  const [displayed, setDisplayed] = useState<number>(initialVal);
  const [inView, setInView] = useState<boolean>(!triggerOnView);

  useEffect(() => {
    if (!triggerOnView || inView) return;
    const node = hostRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -24px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [triggerOnView, inView]);

  useEffect(() => {
    if (!parsed) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion || duration <= 0) {
      springRef.current = createSpringState(target);
      setDisplayed(target);
      return;
    }

    if (!inView) {
      springRef.current = createSpringState(0);
      setDisplayed(0);
      return;
    }

    const current = springRef.current;
    const delta = Math.abs(target - current.position);
    if (delta < 1e-6 && Math.abs(current.velocity) < 1e-6) {
      springRef.current = createSpringState(target);
      setDisplayed(target);
      return;
    }

    // Scale spring speed subtly with `duration` prop while preserving live velocity on interruption
    const speedFactor = 680 / Math.max(220, duration);
    const stiffness = 195 * speedFactor * speedFactor;
    const damping = 26 * speedFactor;
    const restThreshold = Math.max(0.002, Math.abs(target) * 0.00025);

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;

      const stepped = stepSpring(springRef.current, target, dt, {
        stiffness,
        damping,
        mass: 1,
        restDelta: restThreshold,
        restSpeed: restThreshold * 4,
      });

      springRef.current = stepped;
      setDisplayed(stepped.position);

      if (!stepped.resting) {
        rafId = requestAnimationFrame(tick);
      } else {
        springRef.current = createSpringState(target);
        setDisplayed(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [parsed, target, duration, inView]);

  if (!parsed) {
    return <span className={cn("tabular-nums", className)}>{String(value)}</span>;
  }

  return (
    <span ref={hostRef} className={cn("tabular-nums", className)}>
      {formatAnimatedValue(displayed, {
        decimals: resolvedDecimals,
        useGrouping: resolvedGrouping,
        prefix: resolvedPrefix,
        suffix: resolvedSuffix,
      })}
    </span>
  );
}
