export const PROFILE_CARD_MAX_TILT_DEG = 10;
export const PROFILE_CARD_PERSPECTIVE_PX = 1000;

export type CardTiltAngles = {
  rotateX: number;
  rotateY: number;
};

export type TiltRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

/**
 * Computes 3D tilt angles (in degrees) so the card edge nearest the pointer
 * lifts forward toward the mouse, capped at `maxDeg`.
 */
export function computeCardTilt({
  clientX,
  clientY,
  rect,
  maxDeg = PROFILE_CARD_MAX_TILT_DEG,
}: {
  clientX: number;
  clientY: number;
  rect: TiltRect;
  maxDeg?: number;
}): CardTiltAngles {
  if (rect.width <= 0 || rect.height <= 0 || maxDeg <= 0) {
    return { rotateX: 0, rotateY: 0 };
  }

  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const nx = clamp((clientX - centerX) / (rect.width / 2), -1, 1);
  const ny = clamp((clientY - centerY) / (rect.height / 2), -1, 1);

  return {
    rotateX: normalizeZero(ny * maxDeg),
    rotateY: normalizeZero(-nx * maxDeg),
  };
}

export function formatCardTiltTransform(
  angles: CardTiltAngles,
  perspectivePx = PROFILE_CARD_PERSPECTIVE_PX,
): string {
  return `perspective(${perspectivePx}px) rotateX(${angles.rotateX.toFixed(2)}deg) rotateY(${angles.rotateY.toFixed(2)}deg)`;
}
