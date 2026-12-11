"use client";

import { useEffect, useState } from "react";

/** Mobile-only sticky CTA that appears after the hero scrolls away. */
export function ConceptStickyCta({ href, label }: { href: string; label: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    // Hide while the builder is on screen so the bar never covers its Join button.
    const onScroll = () => {
      const r = document.getElementById("build")?.getBoundingClientRect();
      const builderVisible = !!r && r.top < window.innerHeight && r.bottom > 0;
      setShow(window.scrollY > 620 && !builderVisible);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div
      className={`md:hidden fixed inset-x-0 bottom-0 z-50 p-3 bg-cream/95 backdrop-blur border-t border-obsidian/10 transition-transform duration-300 ${show ? "translate-y-0" : "translate-y-full"}`}
    >
      <a href={href} className="sf-btn w-full" data-concept-cta="sticky">{label}</a>
    </div>
  );
}
