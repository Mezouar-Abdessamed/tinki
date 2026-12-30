import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { getWatermarkPreference, setWatermarkPreference } from "@/lib/upload-preferences";

export function WatermarkToggle() {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let active = true;
    getWatermarkPreference()
      .then((value) => {
        if (!active) return;
        setOn(value);
        setBusy(false);
      })
      // The switch stays disabled, so an unknown value is never overwritten.
      .catch(() => {
        if (active) toast.error("Couldn't load the watermark setting");
      });
    return () => {
      active = false;
    };
  }, []);

  async function change(next: boolean) {
    setOn(next);
    setBusy(true);
    try {
      await setWatermarkPreference(next);
      toast.success(next ? "Watermark is on for new uploads" : "Watermark is off for new uploads");
    } catch {
      setOn(!next);
      toast.error("Could not save. Please try again");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dash-card-inner dash-layer-3 flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium">Photo watermark</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Adds your username to photos you upload from now on. GIFs are not changed
        </p>
      </div>
      <Switch
        className="shrink-0"
        checked={on}
        disabled={busy}
        onCheckedChange={(v) => void change(v)}
        aria-label="Add watermark to new photos"
      />
    </div>
  );
}
