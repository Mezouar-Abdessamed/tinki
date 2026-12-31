import { Fragment, useEffect, useId, useState } from "react";

import {
  splitTinkiBrandTokens,
  TINKI_ICON_PATH,
  TINKI_LOGO_PATH,
  TINKI_LOGO_VIEWBOX_HEIGHT,
  TINKI_LOGO_VIEWBOX_WIDTH,
} from "@/lib/tinki-brand-tokens";

/**
 * Geometric path from Tinki's signature QR-center mark (/public/assets/tinki-qr-logo.svg),
 * reusable as an inline SVG emblem when needed.
 */
export function TinkiQrMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="-236 -387 2050 2050"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path fillRule="evenodd" d={TINKI_ICON_PATH} />
    </svg>
  );
}

/**
 * Primary Tinki emblem: a beveled carbon-glass tile housing the centered Tinki icon mark.
 */
export function TinkiEmblem({ className = "h-8 w-8" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `tinki-tile-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={bgId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1b2230" />
          <stop offset="100%" stopColor="#0f131b" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        fill="none"
        stroke="white"
        strokeOpacity="0.14"
        strokeWidth="1.5"
      />

      <g transform="translate(32 32) scale(0.0281) translate(-788.9 -638.0)">
        <path fill="#f8fafc" fillRule="evenodd" d={TINKI_ICON_PATH} />
      </g>
    </svg>
  );
}

/**
 * Full Tinki brand lockup (mark + wordmark SVG).
 */
export function TinkiBrand({
  size = "md",
  inheritColor = false,
  interactive = true,
  className = "",
}: {
  size?: "xs" | "sm" | "md" | "lg";
  inheritColor?: boolean;
  interactive?: boolean;
  className?: string;
}) {
  const logoHeight =
    size === "lg"
      ? "h-7 sm:h-9"
      : size === "sm"
        ? "h-5 sm:h-[22px]"
        : size === "xs"
          ? "h-[1.02em]"
          : "h-[22px] sm:h-[26px]";

  return (
    <span
      dir="ltr"
      className={`${interactive ? "group/brand " : ""}inline-flex shrink-0 items-center whitespace-nowrap select-none ${
        inheritColor ? "text-current" : "text-foreground dark:text-slate-50"
      } ${className}`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${TINKI_LOGO_VIEWBOX_WIDTH} ${TINKI_LOGO_VIEWBOX_HEIGHT}`}
        fill="currentColor"
        aria-hidden="true"
        className={`${logoHeight} w-auto shrink-0 ${
          interactive
            ? "transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/brand:scale-[1.03]"
            : ""
        }`}
      >
        <path fillRule="evenodd" d={TINKI_LOGO_PATH} />
      </svg>
      <span className="sr-only">Tinki</span>
    </span>
  );
}

/**
 * Renders UI copy with every standalone "Tinki" word replaced inline by the SVG logo
 * while inheriting the surrounding typography color and scale.
 */
export function TinkiInlineText({
  text,
  logoClassName = "",
}: {
  text: string;
  logoClassName?: string;
}) {
  const tokens = splitTinkiBrandTokens(text);

  return (
    <>
      {tokens.map((token, index) =>
        token.type === "logo" ? (
          <TinkiBrand
            key={index}
            size="xs"
            inheritColor
            interactive={false}
            className={`align-[-0.14em] ${logoClassName}`}
          />
        ) : (
          <Fragment key={index}>{token.value}</Fragment>
        ),
      )}
    </>
  );
}

/**
 * Renders the copyright year deterministically during SSR + hydration (UTC) and
 * syncs to the visitor's local year after mount so timezone offsets never trigger
 * a hydration mismatch around New Year's Eve.
 */
export function CopyrightYear() {
  const [year, setYear] = useState<number>(() => new Date().getUTCFullYear());

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  return <span suppressHydrationWarning>{year}</span>;
}
