import { useId } from "react";
import { iconUrl, type Personalization } from "@/lib/personalization";
export function Artwork({ id }: { id: string }) {
  return (
    <span className="profile-art" aria-hidden style={{ maskImage: "url(" + iconUrl(id) + ")" }} />
  );
}
export function Pattern({ value, page = false }: { value: Personalization; page?: boolean }) {
  const id = useId().replace(/:/g, "");
  if (!value.visible || !value.pattern) return null;
  const step = value.size + value.spacing;
  return (
    <svg
      aria-hidden
      className={"pointer-events-none absolute inset-0 size-full " + (page ? "z-0" : "-z-1")}
      style={{ opacity: value.opacity / 100 }}
    >
      <defs>
        <pattern id={id} patternUnits="userSpaceOnUse" width={step} height={step}>
          <image href={iconUrl(value.pattern)} width={value.size} height={value.size} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={"url(#" + id + ")"} />
    </svg>
  );
}
