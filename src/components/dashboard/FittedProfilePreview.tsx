import { useLayoutEffect, useRef, useState } from "react";

import { ProfilePreview } from "@/components/dashboard/ProfilePreview";
import type { ProfileCardData } from "@/components/ProfileCard";
import { computePreviewStageLayout, type PreviewStageLayout } from "@/lib/preview-stage-fit";
import { cn } from "@/lib/utils";

/**
 * Viewport-contained preview stage that proportionally scales ProfilePreview
 * to fit both its full background and complete card inside the frame without scrolling.
 */
export function FittedProfilePreview({
  profile,
  avatarUrl,
  fullPage = false,
  backgroundOnly = false,
  patternIconId,
  patternIconColor,
  className,
}: {
  profile: ProfileCardData & { id: string };
  avatarUrl?: string | null | undefined;
  fullPage?: boolean;
  backgroundOnly?: boolean;
  patternIconId?: string | null | undefined;
  patternIconColor?: string | null | undefined;
  className?: string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageLayout, setStageLayout] = useState<PreviewStageLayout>({
    scale: 1,
    stageWidth: 528,
    stageHeight: 680,
  });

  useLayoutEffect(() => {
    const frameEl = frameRef.current;
    const stageEl = stageRef.current;
    if (!frameEl || !stageEl) return;

    const measure = () => {
      const frameWidth = frameEl.clientWidth;
      const frameHeight = frameEl.clientHeight;
      const cardEl = stageEl.querySelector<HTMLElement>("[data-preview-card='true']");
      const cardHeight = cardEl ? cardEl.scrollHeight : 600;
      const next = computePreviewStageLayout({ frameWidth, frameHeight, cardHeight });
      setStageLayout((prev) =>
        Math.abs(prev.scale - next.scale) < 0.001 &&
        prev.stageWidth === next.stageWidth &&
        prev.stageHeight === next.stageHeight
          ? prev
          : next,
      );
    };

    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(frameEl);
    const cardEl = stageEl.querySelector<HTMLElement>("[data-preview-card='true']");
    if (cardEl) observer.observe(cardEl);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={frameRef}
      data-preview-stage="fit"
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-background shadow-sm",
        className,
      )}
    >
      <div
        ref={stageRef}
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: `${stageLayout.stageWidth}px`,
          height: `${stageLayout.stageHeight}px`,
          transform: `scale(${stageLayout.scale})`,
        }}
      >
        <ProfilePreview
          profile={profile}
          avatarUrl={avatarUrl}
          fullPage={fullPage}
          backgroundOnly={backgroundOnly}
          patternIconId={patternIconId}
          patternIconColor={patternIconColor}
          className="flex h-full min-h-0 flex-col items-center justify-center rounded-none border-0 px-8 py-8 sm:min-h-0 sm:px-8 sm:py-8 lg:min-h-0 lg:px-8 lg:py-8"
        />
      </div>
    </div>
  );
}
