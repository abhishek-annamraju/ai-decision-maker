"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { endView, startView } from "@/lib/visits/client";

/**
 * One page view per page: a small beacon when it opens, then "still here" signals until it closes or
 * the visitor moves on, so /admin can list who visited and for how long (see lib/visits/).
 */
export function VisitBeacon() {
  const path = usePathname();
  useEffect(() => {
    if (!path || path.startsWith("/admin")) return;
    try {
      startView(path, document.referrer || null);
    } catch {
      /* never get in the way of the page */
    }
    return () => {
      try {
        endView("moved");
      } catch {
        /* as above */
      }
    };
  }, [path]);
  return null;
}
