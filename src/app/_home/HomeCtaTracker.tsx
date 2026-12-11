"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/tracking";

/** Fires home_cta_click for any element tagged data-home-cta (hero, sticky, final, join). */
export function HomeCtaTracker() {
  useEffect(() => {
    void trackEvent("home_view", { properties: { layout: "subscription_v1" } });
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-home-cta]");
      if (el) void trackEvent("home_cta_click", { properties: { placement: el.dataset.homeCta, layout: "subscription_v1" } });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
