import { useEffect } from "react";

import { mountElasticOverscroll } from "@/lib/elastic-overscroll";

export function ElasticOverscroll() {
  useEffect(() => {
    return mountElasticOverscroll();
  }, []);

  return null;
}
