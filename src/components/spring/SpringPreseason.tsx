"use client";

/**
 * Spring Reserve pre-season section: what Spring brings, the primary Reserve
 * join CTA, and a "Get first look at Spring" email capture. Gated by
 * src/lib/springPreseason.ts: `live` comes from the server (date window,
 * from 2027-01-12 00:00 ET); ?spring_preview=1 shows it on non-production deploys
 * only. Rendering is client-side for the preview so the page stays static.
 *
 * The capture posts to the existing /api/shop/signup route (email stage,
 * source "spring-preseason", interest "spring"), which stores consent in
 * Firestore and syncs to Klaviyo through the "Mully Site Signup" event.
 */

import Image from "next/image";
import { useEffect, useId, useState } from "react";
import { trackEvent } from "@/lib/tracking";
import { markSignedUp } from "@/lib/takeAShot/popupRules";
import { signalVisitorIdentified } from "@/lib/visitorIdentified";
import { EMAIL_CONSENT } from "@/lib/shopSignup";
import { isSpringPreviewParam, SPRING_COPY, SPRING_SIGNUP_INTEREST, SPRING_SIGNUP_SOURCE } from "@/lib/springPreseason";

type Status = "idle" | "busy" | "done" | "error";

export function SpringPreseason({
  live,
  previewAllowed,
  joinHref,
  placement,
}: {
  /** isSpringPreseasonLive(), evaluated on the server. */
  live: boolean;
  /** springPreviewAllowed(), evaluated on the server (false on production). */
  previewAllowed: boolean;
  joinHref: string;
  placement: "home" | "subscription";
}) {
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    if (!live && previewAllowed && isSpringPreviewParam(window.location.search)) setPreview(true);
  }, [live, previewAllowed]);
  const show = live || preview;
  useEffect(() => {
    if (show) void trackEvent("spring_preseason_view", { properties: { placement, preview } });
  }, [show, placement, preview]);
  if (!show) return null;
  return <SpringPreseasonSection joinHref={joinHref} placement={placement} />;
}

export function SpringPreseasonSection({ joinHref, placement }: { joinHref: string; placement: string }) {
  const c = SPRING_COPY;
  return (
    <section id="spring" aria-labelledby="spring-h" className="bg-cream py-14 md:py-20 border-y border-obsidian/5 scroll-mt-20" data-testid="spring-preseason">
      <div className="max-w-[1180px] mx-auto px-5 md:px-10">
        <div className="grid md:grid-cols-[1fr_auto] gap-5 md:gap-10 md:items-end mb-8 md:mb-10">
          <div>
            <div className="text-[11px] tracking-[0.3em] uppercase text-sage font-medium mb-3">{c.kicker}</div>
            <h2 id="spring-h" className="font-serif text-[30px] md:text-[44px] leading-[1.08] text-obsidian mb-3">{c.headline}</h2>
            <p className="text-[15px] md:text-[17px] leading-relaxed text-charcoal/75 max-w-[34rem]">{c.body}</p>
          </div>
          <a
            href={joinHref}
            onClick={() => void trackEvent("spring_preseason_cta_click", { properties: { placement } })}
            className="inline-flex items-center justify-center w-full md:w-auto bg-forest hover:bg-forest-dark text-white text-[13px] tracking-[0.14em] uppercase font-semibold px-8 py-[18px] rounded-[2px] transition-colors"
            data-spring-cta="join"
          >
            {c.joinCta}
          </a>
        </div>

        <ul className="grid gap-3 md:grid-cols-3 md:gap-6">
          {c.cards.map((card) => (
            <li key={card.title} className="bg-white border border-obsidian/[0.08] grid grid-cols-[112px_1fr] md:grid-cols-1 items-stretch">
              <div className="relative min-h-[112px] md:min-h-0 md:aspect-[4/3] bg-[#f4f1e9]">
                <Image src={card.image} alt={card.alt} fill sizes="(min-width:768px) 360px, 112px" className="object-contain p-1 md:p-3 mix-blend-darken" />
              </div>
              <div className="p-4 md:p-6 self-center md:self-auto">
                <div className="text-[10px] tracking-[0.22em] uppercase text-sage mb-1.5">{card.kicker}</div>
                <h3 className="font-serif text-[18px] md:text-[23px] leading-tight text-obsidian mb-1.5">{card.title}</h3>
                <p className="text-[14px] md:text-[15px] leading-snug text-charcoal/70">{card.body}</p>
              </div>
            </li>
          ))}
        </ul>

        <SpringFirstLook placement={placement} />
      </div>
    </section>
  );
}

function SpringFirstLook({ placement }: { placement: string }) {
  const id = useId();
  const c = SPRING_COPY;
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "busy") return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    setStatus("busy");
    setError("");
    try {
      const response = await fetch("/api/shop/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stage: "email",
          source: SPRING_SIGNUP_SOURCE,
          interest: SPRING_SIGNUP_INTEREST,
          email,
          consent: form.get("consent") === "on",
          company: form.get("company"),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) {
        throw new Error(
          result.error === "invalid_email_or_interest"
            ? "That email doesn't look right. Check it and try again."
            : result.error === "rate_limited"
              ? "Too many tries. Give it a few minutes."
              : "We couldn't save that just now. Please try again.",
        );
      }
      void trackEvent("email_submitted", {
        email,
        properties: { source: "spring_preseason", placement, signup_source: SPRING_SIGNUP_SOURCE },
      });
      markSignedUp("spring_preseason");
      signalVisitorIdentified();
      setStatus("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
      setStatus("error");
    }
  }

  return (
    <div className="mt-6 md:mt-8 bg-white border border-obsidian/[0.08] p-5 md:p-8 grid md:grid-cols-[1fr_1.3fr] gap-4 md:gap-10 md:items-center">
      <div>
        <h3 id={`${id}-h`} className="font-serif text-[22px] md:text-[26px] leading-tight text-obsidian mb-1">{c.captureTitle}</h3>
        <p className="text-[14px] md:text-[15px] text-charcoal/70">{c.captureBody}</p>
      </div>
      {status === "done" ? (
        <p role="status" className="text-[15px] text-forest font-medium">{c.done}</p>
      ) : (
        <form onSubmit={submit} aria-labelledby={`${id}-h`} data-source={SPRING_SIGNUP_SOURCE}>
          <div className="flex flex-col sm:flex-row gap-3">
            <label htmlFor={`${id}-email`} className="sr-only">Email address</label>
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              maxLength={254}
              placeholder="Email address"
              className="min-h-[52px] flex-1 min-w-0 border border-obsidian/20 bg-white px-4 text-[16px] text-obsidian placeholder:text-charcoal/45 rounded-[2px] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
            />
            <button
              type="submit"
              disabled={status === "busy"}
              className="min-h-[52px] border border-forest text-forest hover:bg-forest hover:text-white text-[13px] tracking-[0.14em] uppercase font-semibold px-6 rounded-[2px] transition-colors disabled:opacity-60"
              data-spring-cta="first_look"
            >
              {status === "busy" ? "Saving" : c.captureButton}
            </button>
          </div>
          <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
          <label className="mt-3 flex items-start gap-2.5 text-[12px] leading-snug text-charcoal/60">
            <input name="consent" type="checkbox" required className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-forest)]" />
            <span>
              {EMAIL_CONSENT} <a href="/policies/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Privacy</a>
            </span>
          </label>
          {error && <p role="alert" className="mt-2 text-[13px] text-[#b4412f]">{error}</p>}
        </form>
      )}
    </div>
  );
}
