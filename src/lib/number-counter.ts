export type ParsedNumericDisplay = {
  prefix: string;
  target: number;
  decimals: number;
  suffix: string;
  useGrouping: boolean;
};

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function easeOutQuart(progress: number): number {
  const t = clampUnit(progress);
  return 1 - (1 - t) ** 4;
}

export function interpolateCounterValue(from: number, to: number, progress: number): number {
  if (!Number.isFinite(from) || !Number.isFinite(to)) return 0;
  return from + (to - from) * easeOutQuart(progress);
}

export function parseNumericDisplay(raw: string | number): ParsedNumericDisplay | null {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return null;
    const str = String(raw);
    const dotIndex = str.indexOf(".");
    return {
      prefix: "",
      target: raw,
      decimals: dotIndex >= 0 ? str.length - dotIndex - 1 : 0,
      suffix: "",
      useGrouping: true,
    };
  }

  const trimmed = raw.trim();
  const match = /^([^0-9-]*)(-?[\d,]+(?:\.(\d+))?)(.*)$/.exec(trimmed);
  if (!match) return null;

  const prefix = match[1] ?? "";
  const numericToken = (match[2] ?? "").replace(/,/g, "");
  const fraction = match[3] ?? "";
  const suffix = match[4] ?? "";
  const target = Number(numericToken);
  if (!Number.isFinite(target)) return null;

  return {
    prefix,
    target,
    decimals: fraction.length,
    suffix,
    useGrouping: (match[2] ?? "").includes(","),
  };
}

export function formatAnimatedValue(
  value: number,
  options: {
    decimals?: number;
    useGrouping?: boolean;
    prefix?: string;
    suffix?: string;
  } = {},
): string {
  const decimals = Math.max(0, options.decimals ?? 0);
  const useGrouping = options.useGrouping ?? true;
  const prefix = options.prefix ?? "";
  const suffix = options.suffix ?? "";

  const safeValue = Number.isFinite(value) ? value : 0;
  const formatted =
    decimals > 0
      ? safeValue.toLocaleString("en-US", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
          useGrouping,
        })
      : Math.round(safeValue).toLocaleString("en-US", { useGrouping });

  return `${prefix}${formatted}${suffix}`;
}
