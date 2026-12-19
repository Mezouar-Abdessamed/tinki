import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n";
import { useWebsiteAppearance } from "@/lib/website-appearance";
import { websiteThemes } from "@/lib/website-theme";
import { Popover, PopoverAnchor, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { useId, useRef, useState, useEffect } from "react";

/**
 * Geometric path from Tinki's signature QR-center mark (/public/assets/tinki-qr-logo.svg),
 * reusable as an inline SVG emblem when needed.
 */
export function TinkiQrMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="240 220 720 720"
      aria-hidden="true"
      className={className}
    >
      <g transform="translate(610 660) rotate(-36) translate(-87 0)">
        <path
          d="M315 130 L-10 130 A130 130 0 0 1 -10 -130 L236 -130 A65 65 0 0 1 236 0 L78 0"
          fill="none"
          stroke="currentColor"
          strokeWidth="96"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <circle cx="818" cy="337" r="84" fill="currentColor" />
    </svg>
  );
}

/**
 * Primary Tinki emblem: a beveled carbon-glass tile housing a
 * dual-tone cyan-teal link-ribbon and warm amber node.
 */
export function TinkiEmblem({ className = "h-8 w-8" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `tinki-tile-${uid}`;
  const strokeId = `tinki-stroke-${uid}`;
  const nodeId = `tinki-node-${uid}`;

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
        <linearGradient
          id={strokeId}
          x1="14"
          y1="50"
          x2="50"
          y2="14"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="var(--primary-glow)" />
        </linearGradient>
        <linearGradient id={nodeId} x1="38" y1="12" x2="52" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--verified)" />
          <stop offset="100%" stopColor="#f59e0b" />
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

      {/* Re-proportioned Tinki ribbon loop */}
      <g transform="translate(32 37) rotate(-36) translate(-4 0) scale(0.044)">
        <path
          d="M315 130 L-10 130 A130 130 0 0 1 -10 -130 L236 -130 A65 65 0 0 1 236 0 L78 0"
          fill="none"
          stroke={`url(#${strokeId})`}
          strokeWidth="112"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Signature warm signal-amber node */}
      <circle cx="46.5" cy="17.5" r="5.5" fill={`url(#${nodeId})`} />
    </svg>
  );
}

/**
 * Clean single-mark Tinki logo lockup: one emblem paired with the wordmark.
 */
export function TinkiBrand({
  size = "md",
  to = "/",
  onNavigate,
}: {
  size?: "sm" | "md" | "lg";
  to?: "/" | "/dashboard";
  onNavigate?: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const { active, apply, saving } = useWebsiteAppearance();
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const hovering = useRef(false);
  function cancelClose() {
    window.clearTimeout(timer.current);
  }
  useEffect(() => cancelClose, []);
  function leave(event: React.PointerEvent) {
    if (event.pointerType === "mouse" && hovering.current) {
      cancelClose();
      timer.current = window.setTimeout(() => setOpen(false), 180);
    }
  }
  const label = t("Website appearance");

  const iconSize = size === "lg" ? "h-9 w-9" : size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const textSize = size === "lg" ? "text-xl" : size === "sm" ? "text-base" : "text-lg";

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        cancelClose();
        hovering.current = false;
        setOpen(next);
      }}
    >
      <PopoverAnchor asChild>
        <span
          onPointerEnter={(event) => {
            cancelClose();
            if (event.pointerType === "mouse" && !open) {
              hovering.current = true;
              setOpen(true);
            }
          }}
          onPointerLeave={leave}
          className="group/brand inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap select-none"
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={label}
              className="brand-picker -m-1.5 inline-grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-xl focus-visible:ring-2 focus-visible:ring-ring"
            >
              <TinkiEmblem
                className={`${iconSize} shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/brand:-rotate-6 group-hover/brand:scale-105`}
              />
            </button>
          </PopoverTrigger>
          <Link
            activeOptions={{ exact: true }}
            to={to}
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            className="inline-flex min-h-11 items-center rounded focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              dir="ltr"
              className={`inline-flex items-baseline font-display ${textSize} font-bold tracking-tight text-foreground`}
            >
              <span>tin</span>
              <span className="text-primary transition-colors duration-200 group-hover/brand:text-primary-glow">
                ki
              </span>
            </span>
          </Link>
        </span>
      </PopoverAnchor>
      <PopoverContent
        aria-label={label}
        side={
          typeof window !== "undefined" && window.innerWidth < 520
            ? "bottom"
            : typeof document !== "undefined" && document.documentElement.dir === "rtl"
              ? "left"
              : "right"
        }
        collisionPadding={8}
        sideOffset={6}
        onPointerEnter={cancelClose}
        onPointerLeave={leave}
        onOpenAutoFocus={(event) => {
          if (hovering.current) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          if (hovering.current) event.preventDefault();
        }}
        onKeyDown={() => {
          hovering.current = false;
          cancelClose();
        }}
        className="z-[100] flex w-fit rounded-full p-1 shadow-lg"
      >
        {websiteThemes.map(({ id, name }) => (
          <button
            type="button"
            key={id}
            aria-label={t(name)}
            title={t(name)}
            aria-pressed={active === id}
            disabled={saving}
            className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => {
              setOpen(false);
              apply(id).catch(() =>
                toast.error(t("Could not save the website theme. Please try again.")),
              );
            }}
          >
            <span
              className={
                active === id
                  ? "rounded-full ring-2 ring-foreground ring-offset-2 ring-offset-popover"
                  : "rounded-full ring-1 ring-border"
              }
            >
              <span
                data-website-theme={id}
                className="grid size-7 place-items-center rounded-full border-[5px] border-primary bg-background text-foreground"
              >
                {active === id && <Check className="size-3.5" strokeWidth={3} />}
              </span>
            </span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
