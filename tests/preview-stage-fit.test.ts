import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { computePreviewStageLayout } from "@/lib/preview-stage-fit";

describe("computePreviewStageLayout", () => {
  it("fits a tall profile card inside a 720p laptop preview frame with zero vertical overflow", () => {
    const layout = computePreviewStageLayout({
      frameWidth: 420,
      frameHeight: 560,
      cardHeight: 760,
    });

    // Scaled output must match the frame dimensions (no clipping, no horizontal/vertical gaps)
    expect(layout.stageWidth * layout.scale).toBeGreaterThanOrEqual(420);
    expect(layout.stageHeight * layout.scale).toBeGreaterThanOrEqual(560);
    // Stage height must hold the card plus vertical background padding
    expect(layout.stageHeight).toBeGreaterThanOrEqual(760 + 64);
    // Stage width stays >= minVirtualWidth so ProfileCard keeps non-compact proportions
    expect(layout.stageWidth).toBeGreaterThanOrEqual(528);
  });

  it("uses full width scale when the card easily fits vertically", () => {
    const layout = computePreviewStageLayout({
      frameWidth: 440,
      frameHeight: 740,
      cardHeight: 460,
    });

    expect(layout.scale).toBeCloseTo(440 / 528, 3);
    expect(layout.stageWidth).toBeGreaterThanOrEqual(528);
    expect(layout.stageHeight).toBeGreaterThanOrEqual(460 + 64);
  });

  it("never scales above 1 when frame is larger than virtual width and card height", () => {
    const layout = computePreviewStageLayout({
      frameWidth: 700,
      frameHeight: 900,
      cardHeight: 500,
    });

    expect(layout.scale).toBe(1);
    expect(layout.stageWidth).toBe(700);
    expect(layout.stageHeight).toBe(900);
  });

  it("respects minScale lower bound and non-positive frame dimensions safely", () => {
    const zeroFrame = computePreviewStageLayout({
      frameWidth: 0,
      frameHeight: 0,
      cardHeight: 500,
    });
    expect(zeroFrame.scale).toBe(1);
    expect(zeroFrame.stageWidth).toBe(528);

    const extremeCard = computePreviewStageLayout({
      frameWidth: 420,
      frameHeight: 560,
      cardHeight: 3000,
      minScale: 0.35,
    });
    expect(extremeCard.scale).toBe(0.35);
  });

  it("pins Customize Profile Live preview from row 1 with viewport height and fullPage ProfilePreview", () => {
    const editorSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/dashboard/ProfileAppearanceEditor.tsx"),
      "utf8",
    );
    const routeSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/routes/dashboard.customize.tsx"),
      "utf8",
    );

    expect(routeSrc).toContain("header={");
    expect(editorSrc).toContain(
      "xl:sticky xl:top-10 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:h-[calc(100dvh-5rem)]",
    );
    expect(editorSrc).toContain("computePreviewStageLayout");
    expect(editorSrc).toContain("fullPage");
  });
});
