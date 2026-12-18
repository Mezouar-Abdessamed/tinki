import { useEffect, useMemo, useState } from "react";

import { getAmbientLayerConfigs, shouldAnimateAmbientBackground } from "@/lib/landing-motion";

/**
 * Lightweight, GPU-composited ambient motion background tuned to Tinki's
 * ink-and-mint palette. Uses pre-feathered radial gradients animated strictly via
 * transform3d and pauses automatically when hidden or when reduced motion is active.
 */
export function AmbientBackground() {
  const layers = useMemo(() => getAmbientLayerConfigs(), []);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [pageHidden, setPageHidden] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(query.matches);
    const syncVisibility = () => setPageHidden(document.hidden);

    syncMotion();
    syncVisibility();

    query.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);

    return () => {
      query.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  const animating = shouldAnimateAmbientBackground({ reducedMotion, pageHidden });

  return (
    <div
      data-testid="landing-ambient-bg"
      data-animating={animating ? "true" : "false"}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-background"
    >
      {/* Subtle architectural dot-grid & top atmospheric wash (static, zero GPU lag) */}
      <div
        className="bg-studio-grid absolute inset-0 opacity-35"
        style={{
          maskImage: "radial-gradient(ellipse 85% 60% at 50% 20%, black 35%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 85% 60% at 50% 20%, black 35%, transparent 100%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(75% 48% at 50% 0%, color-mix(in oklab, var(--primary) 8%, transparent) 0%, transparent 70%), radial-gradient(45% 35% at 85% 15%, color-mix(in oklab, var(--verified) 4%, transparent) 0%, transparent 65%), linear-gradient(180deg, oklch(0.11 0.01 258 / 40%) 0%, oklch(0.118 0.01 258 / 0%) 35%, oklch(0.10 0.01 258 / 60%) 100%)",
        }}
      />

      {layers.map((layer) => (
        <div
          key={layer.id}
          data-paused={animating ? "false" : "true"}
          className={`absolute rounded-full ${animating ? "will-change-transform" : ""} ${layer.positionClass} ${layer.animationClass}`}
          style={{
            opacity: layer.opacity * 0.6,
            backgroundImage: layer.backgroundImage,
          }}
        />
      ))}
    </div>
  );
}
