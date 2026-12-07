"use client";

/**
 * Sticky Reserve bar for phones (s20). Hidden on desktop (>= 768px) by CSS.
 * It slides in once the reader has scrolled past the answer box and slides
 * out again when the end-of-post Reserve panel comes into view, so the two
 * never stack. Dismiss hides it for the rest of the browser session.
 *
 * Layout: position fixed, so showing it never moves page content (no layout
 * shift). It floats above the bottom row where the Take a Shot launcher
 * (bottom left) and the support chat bubble (bottom right) sit, so it never
 * covers their open or close buttons, and it sits below the header, cart
 * and dialogs in z-order.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { RESERVE_STICKY_COPY } from "@/lib/blogCommerce";
import { useBlogCtaTracking } from "./BlogCommerceClient";

const DISMISS_KEY = "mully_blog_sticky_dismissed";
const MOBILE = "(max-width: 767.98px)";

export function BlogStickyCta({ anchorId }: { anchorId: string }) {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const seen = useRef(false);
  const track = useBlogCtaTracking("reserve_sticky", "sticky_mobile", RESERVE_STICKY_COPY.href);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration
      if (sessionStorage.getItem(DISMISS_KEY) === "1") { setDismissed(true); return; }
    } catch { /* storage blocked: show normally */ }
    const anchor = document.getElementById(anchorId);
    if (!anchor) return;
    const mq = window.matchMedia(MOBILE);
    let frame = 0;
    const update = () => {
      frame = 0;
      const end = document.querySelector('[data-bc-block="end_block"]');
      const past = anchor.getBoundingClientRect().bottom < 0;
      const atEnd = end ? end.getBoundingClientRect().top < window.innerHeight : false;
      setVisible(mq.matches && past && !atEnd);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    mq.addEventListener?.("change", onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      mq.removeEventListener?.("change", onScroll);
    };
  }, [anchorId]);

  const shown = visible && !dismissed;
  useEffect(() => {
    if (shown && !seen.current) { seen.current = true; track.viewed(); }
  }, [shown, track]);

  if (dismissed) return null;
  return (
    <aside
      className="bc-sticky"
      data-visible={shown ? "true" : "false"}
      aria-label={RESERVE_STICKY_COPY.eyebrow}
      aria-hidden={!shown}
      inert={!shown}
    >
      <p className="bc-sticky__text"><strong>{RESERVE_STICKY_COPY.eyebrow}</strong> <span>{RESERVE_STICKY_COPY.body}</span></p>
      <Link className="bc-sticky__cta" href={RESERVE_STICKY_COPY.href} onClick={() => track.clicked()}>{RESERVE_STICKY_COPY.cta}</Link>
      <button
        type="button"
        className="bc-sticky__x"
        aria-label="Dismiss"
        onClick={() => {
          setDismissed(true);
          try { sessionStorage.setItem(DISMISS_KEY, "1"); } catch { /* ignore */ }
        }}
      >×</button>
    </aside>
  );
}
