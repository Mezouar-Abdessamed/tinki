import { Download } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { ExpandingLabel } from "@/components/ExpandingButton";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { QR_CENTER_LOGO_URL, renderQrPng, renderQrSvg, type QrAvatar } from "@/lib/qr-render";
import { DEFAULT_QR_SETTINGS, type QrSettings } from "@/lib/qr-settings";

type QrCodeProps = {
  value: string;
  username: string;
  size?: number;
  showDownload?: boolean;
  /** Customization chosen on "Customize QR Code"; falls back to the app defaults. */
  settings?: QrSettings;
  /** Existing profile image and name; also drives the initials fallback. */
  avatar?: QrAvatar;
};

export function QrCode({
  value,
  username,
  size = 180,
  showDownload = true,
  settings = DEFAULT_QR_SETTINGS,
  avatar,
}: QrCodeProps) {
  const svgInstanceId = useId();
  const [svg, setSvg] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const { foregroundColor, backgroundColor, margin, errorCorrection, moduleShape, eyeShape } =
    settings;

  useEffect(() => {
    try {
      setSvg(renderQrSvg(value, settings, size, avatar, QR_CENTER_LOGO_URL, svgInstanceId));
    } catch {
      setSvg(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    value,
    size,
    foregroundColor,
    backgroundColor,
    margin,
    errorCorrection,
    moduleShape,
    eyeShape,
    avatar,
    svgInstanceId,
  ]);

  function triggerDownload(href: string, filename: string) {
    const link = document.createElement("a");
    link.href = href;
    link.download = filename;
    link.click();
  }

  /** High-resolution PNG, suitable for printing or sharing. */
  async function download() {
    setDownloading(true);
    try {
      const png = await renderQrPng(
        value,
        { ...settings, margin: settings.margin + 1 },
        1024,
        avatar,
      );
      triggerDownload(png, `${username}-qr.png`);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="flex max-w-full flex-col items-center gap-3">
      <div className="max-w-full overflow-hidden rounded-xl border border-border bg-surface p-3 shadow-sm">
        {svg ? (
          <div
            className="block max-w-full [&_svg]:h-auto [&_svg]:max-w-full"
            style={{ width: size }}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <Skeleton
            style={{ width: size, height: size }}
            className="max-w-full rounded-md"
            aria-label="Generating QR code"
          />
        )}
      </div>
      {showDownload && (
        <Button
          variant="tonal"
          size="sm"
          onClick={download}
          disabled={downloading}
          className="group/expand"
        >
          <Download className="me-2 h-4 w-4 shrink-0" />
          <span>{downloading ? "Preparing…" : "Download QR Code"}</span>
          <ExpandingLabel expanded={downloading} className="ms-0 font-mono text-[11px] opacity-80">
            {downloading ? "1024px" : "· 1024px"}
          </ExpandingLabel>
        </Button>
      )}
    </div>
  );
}
