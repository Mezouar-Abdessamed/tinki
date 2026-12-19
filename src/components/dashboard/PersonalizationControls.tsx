import { useState } from "react";
import { Artwork } from "../ProfileArtwork";
import { packs, type Personalization } from "@/lib/personalization";

const slots = {
  status: "Status icon",
  pattern: "Pattern",
  decoration: "About Me decoration",
  frame: "Avatar frame",
} as const;
export function PersonalizationControls({
  value,
  change,
}: {
  value: Personalization;
  change: (next: Personalization) => void;
}) {
  const [slot, setSlot] = useState<keyof typeof slots>("status");
  const [pack, setPack] = useState<keyof typeof packs>("Aesthetic");
  const [page, setPage] = useState(0);
  const patch = (p: Partial<Personalization>) => change({ ...value, ...p });
  const count = 24;
  return (
    <div
      className="mt-5 space-y-4 border-t pt-5 text-sm"
      style={{ "--profile-accent": value.accent } as React.CSSProperties}
    >
      <label className="flex items-center gap-3">
        Accent color
        <input
          type="color"
          value={value.accent}
          onChange={(e) => patch({ accent: e.target.value })}
        />
      </label>
      <label className="block">
        Profile status
        <input
          className="mt-2 w-full rounded-lg border p-3"
          id="profile-status"
          placeholder="Optional short message"
          value={value.text}
          onChange={(e) => patch({ text: Array.from(e.target.value).slice(0, 48).join("") })}
        />
      </label>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,160px),1fr))] gap-2">
        {(Object.keys(slots) as (keyof typeof slots)[]).map((key) => (
          <button
            type="button"
            key={key}
            aria-pressed={slot === key}
            onClick={() => setSlot(key)}
            className="flex items-center gap-2 rounded-lg border p-2 aria-pressed:border-primary"
          >
            {value[key] && <Artwork id={value[key]} />}
            {slots[key]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {(Object.keys(packs) as (keyof typeof packs)[]).map((key) => (
          <button
            type="button"
            key={key}
            aria-pressed={pack === key}
            className="aria-pressed:underline underline-offset-4"
            onClick={() => {
              setPack(key);
              setPage(0);
            }}
          >
            {key}
          </button>
        ))}
        <button
          type="button"
          className="ms-auto text-muted-foreground"
          onClick={() => patch({ [slot]: null, ...(slot === "status" ? { text: "" } : {}) })}
        >
          Remove {slot}
        </button>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(44px,1fr))] gap-1">
        {Array.from({ length: Math.min(count, packs[pack] - page * count) }, (_, i) => {
          const id = pack + ":" + (page * count + i + 1);
          return (
            <button
              key={id}
              type="button"
              className="grid h-12 place-items-center rounded-lg border bg-[#201a30] hover:border-white aria-pressed:border-primary"
              aria-pressed={value[slot] === id}
              aria-label={slots[slot] + " " + id}
              onClick={() =>
                patch({
                  [slot]: id,
                  ...(slot === "pattern"
                    ? { visible: true }
                    : slot === "decoration"
                      ? { decorated: true }
                      : {}),
                })
              }
            >
              <Artwork id={id} />
            </button>
          );
        })}
      </div>
      <div className="flex justify-between">
        <button type="button" disabled={!page} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        {page + 1} / {Math.ceil(packs[pack] / count)}
        <button
          type="button"
          disabled={(page + 1) * count >= packs[pack]}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
      {value.decoration && (
        <label className="block">
          <input
            type="checkbox"
            checked={value.decorated}
            onChange={(e) => patch({ decorated: e.target.checked })}
          />{" "}
          Show decoration
        </label>
      )}
      {value.pattern && (
        <>
          <label className="block">
            <input
              type="checkbox"
              checked={value.visible}
              onChange={(e) => patch({ visible: e.target.checked })}
            />{" "}
            Show pattern
          </label>
          {(["size", "spacing", "opacity"] as const).map((key) => (
            <label key={key} className="flex flex-wrap items-center gap-3">
              Pattern {key}{" "}
              <input
                type="range"
                min={{ size: 16, spacing: 8, opacity: 1 }[key]}
                max={{ size: 80, spacing: 96, opacity: 15 }[key]}
                value={value[key]}
                onChange={(e) => patch({ [key]: e.target.valueAsNumber })}
              />
              {value[key]}
              {key === "opacity" ? "%" : "px"}
            </label>
          ))}
        </>
      )}
    </div>
  );
}
