import { useEffect, useState } from "react";
export function useAvatarMedia(url: string | null | undefined, animated = !!url?.endsWith(".gif")) {
  const [still, setStill] = useState<{ src: string; poster: string }>();
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    if (!url || !animated) return;
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(query.matches);
    update();
    query.addEventListener("change", update);
    let active = true;
    const controller = new AbortController();
    void fetch(url, { signal: controller.signal })
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b))
      .then((bitmap) => {
        try {
          if (!active) return;
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
          setStill({ src: url, poster: canvas.toDataURL() });
        } finally {
          bitmap.close();
        }
      })
      .catch(() => {
        /* The profile initials remain available if decoding fails. */
      });
    return () => {
      active = false;
      controller.abort();
      query.removeEventListener("change", update);
    };
  }, [url, animated]);
  const poster = animated ? (still?.src === url ? still?.poster : null) : url;
  return { src: reduce ? poster : url, poster };
}
