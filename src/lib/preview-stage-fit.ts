export type PreviewStageLayout = {
  scale: number;
  stageWidth: number;
  stageHeight: number;
};

/**
 * Computes a proportional scale-to-fit transform so a full-page ProfilePreview
 * (non-compact ProfileCard + surrounding page background) fills the viewport-bounded
 * preview frame edge-to-edge without any internal scrollbar or clipped content.
 */
export function computePreviewStageLayout({
  frameWidth,
  frameHeight,
  cardHeight,
  minVirtualWidth = 528,
  verticalPadding = 64,
  minScale = 0.35,
}: {
  frameWidth: number;
  frameHeight: number;
  cardHeight: number;
  minVirtualWidth?: number;
  verticalPadding?: number;
  minScale?: number;
}): PreviewStageLayout {
  if (frameWidth <= 0 || frameHeight <= 0) {
    return {
      scale: 1,
      stageWidth: Math.max(1, minVirtualWidth),
      stageHeight: Math.max(1, cardHeight + verticalPadding),
    };
  }

  const virtualWidth = Math.max(frameWidth, minVirtualWidth);
  const neededHeight = Math.max(1, cardHeight + verticalPadding);
  const widthScale = frameWidth / virtualWidth;
  const heightScale = frameHeight / neededHeight;
  const rawScale = Math.max(minScale, Math.min(1, widthScale, heightScale));
  const scale = Number(rawScale.toFixed(4));

  return {
    scale,
    stageWidth: Math.ceil(frameWidth / scale),
    stageHeight: Math.ceil(frameHeight / scale),
  };
}
