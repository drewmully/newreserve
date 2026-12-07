"use client";

/**
 * Reveal Page — Tier Picker (2026-09-18 rewrite, 2026-09-18 image update).
 *
 * The reveal step is the last conversion moment. Three tiers:
 *
 *   Discovery ($50 first, then $250/quarter, 2 to 4 pieces)
 *   Signature ($125 first, then $250/quarter, 4 to 6 pieces)
 *   Reserve   ($250 first, then $250/quarter, 4 to 6 pieces)
 *
 * Each card renders a small square thumbnail of that tier's real Box-Preview
 * photograph (assets shared with the retired /lp/discover surface). Tapping
 * the thumbnail opens a lightbox with a large image and a clear close button
 * so a visitor can inspect the shipment before selecting a tier.
 *
 * The trust-chip row below the CTA reflects the currently selected tier. On
 * initial load, before the visitor has actively tapped a tier card, the chips
 * default to Reserve's numbers (4 to 6 pieces) so the
 * aspirational spec is the baseline. A card tap syncs the chips to that tier
 * for the remainder of the session.
 *
 * Copy rules (must hold across the file):
 *   - No em or double dashes anywhere. Use commas, periods, parentheses.
 *   - Reserve renewal price is $250. Never $249.
 *   - Never use the word "box". Use "edit" / "quarter" / "curation".
 *   - "Mully", never "Mullybox".
 *   - Limit text. Chip icons + short lines. No AI filler.
 */

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { readOutfitGuide } from "@/lib/shopOutfit";
import { ShopOutfitGuide } from "@/app/lp/_shared/ShopOutfitGuide";
import type { StyleBucket } from "@/lib/styleProfiles/types";
import {
  ReserveCheckoutCTA,
  TIER_META,
  type QuizLineItemPropsInput,
  type ReserveTier,
} from "./ReserveCheckoutCTA";
import { RevealPageView } from "./RevealPageView";
import type { ReserveTierValues } from "@/lib/reserveTierPricing";

interface RevealBrickProps {
  profileId: string;
  bucket: StyleBucket;
  quizLineItemProps: QuizLineItemPropsInput;
  alreadyConverted: boolean;
  /** Live first-quarter prices for the Meta AddToCart value (null = fallback). */
  liveTierValues?: ReserveTierValues | null;
  /**
   * Optional first name from the quiz submission. Not currently rendered on
   * the tier picker surface (kept in the interface for callers).
   */
  firstName?: string;
  /**
   * Gift mode (Father's Day flow). Currently routes to the same tier picker
   * with a small copy tweak; the giftMode flag is retained for the wrapper
   * page but this surface treats it identically to the standard flow. The
   * dedicated gift flow lives at /lp/gift.
   */
  giftMode?: boolean;
}

const TIER_ORDER: ReserveTier[] = ["discovery", "signature", "reserve"];

// Short, punchy blurb per tier. One line max. No "box", no em dashes, no AI.
const TIER_BLURB: Record<ReserveTier, string> = {
  discovery: "A shorter first shipment. Try the format before you go all in.",
  signature: "Half the first quarter, curated the same way. Most-picked.",
  reserve: "The full quarterly edit from day one.",
};

// Piece counts per tier.
// Retail-value claims removed (CMO, 12/4) until backed by real pack data.
const TIER_SPECS: Record<ReserveTier, { pieces: string }> = {
  discovery: { pieces: "2 to 4 pieces" },
  signature: { pieces: "4 to 6 pieces" },
  reserve: { pieces: "4 to 6 pieces" },
};

// Preview photography per tier. These are the same production photos we shot
// for /lp/discover; the reveal tier picker inherits them so every visitor
// coming through the quiz sees a real edit before committing.
const TIER_IMAGES: Record<
  ReserveTier,
  { thumb: string; full: string; alt: string }
> = {
  discovery: {
    thumb: "/real/tile-reserve-square.webp",
    full: "/real/tile-reserve-square.webp",
    alt: "Olydoe Pima long sleeve polo, the kind of piece a Discovery shipment brings.",
  },
  signature: {
    thumb: "/real/tile-apparel-square.webp",
    full: "/real/tile-apparel-square.webp",
    alt: "Duck Head quilted vest, the kind of piece a Signature shipment brings.",
  },
  reserve: {
    thumb: "/real/tile-gear-square.webp",
    full: "/real/tile-gear-square.webp",
    alt: "Jolly Golf Purist case, the kind of piece a Reserve quarter brings.",
  },
};

// Which tier gets the visual center weight + default selection.
// Signature is the anchor because Discovery-first cohorts historically
// churn harder and full-price Reserve is a harder ask cold.
const DEFAULT_TIER: ReserveTier = "signature";

// Renewal price fallback when the live Shopify read misses its timeout.
// The live value is the RES-MEM variant price (the full-price Reserve tier).
const RENEWAL_PRICE_FALLBACK = 250;

function formatUsd(value: number): string {
  return Number.isInteger(value) ? `$${value}` : `$${value.toFixed(2)}`;
}

/**
 * One quiet recap line from the quiz answers already on the page, for example
 * "Modern / Athletic · Top M · Waist 34". Missing fields are skipped; null
 * when nothing is available so the line is hidden.
 */
export function buildProfileRecap(
  props: Pick<QuizLineItemPropsInput, "styleLabel" | "topSize" | "bottomSize">
): string | null {
  const parts = [
    props.styleLabel?.trim() || null,
    props.topSize?.trim() ? `Top ${props.topSize.trim()}` : null,
    props.bottomSize?.trim() ? `Waist ${props.bottomSize.trim()}` : null,
  ].filter((part): part is string => Boolean(part));
  return parts.length ? parts.join(" · ") : null;
}

// Body class that hides the Alhena chat launcher on phones while the CTA or
// chips are on screen (same pattern as /lp/gift-season).
const HIDE_CHAT_CLASS = "rv-hide-chat";

// Small label on the visually-central tier.
const RECOMMENDED_TIER: ReserveTier = "signature";

export function RevealBrick({
  profileId,
  bucket,
  quizLineItemProps,
  alreadyConverted,
  liveTierValues,
}: RevealBrickProps) {
  const [selectedTier, setSelectedTier] = useState<ReserveTier>(DEFAULT_TIER);
  useEffect(() => {
    // Restore the visitor's explicit shop choice after browser-storage hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (readOutfitGuide()) setSelectedTier("reserve");
  }, []);

  // Chips always mirror the currently selected tier so the numbers next to
  // the CTA match the tier the visitor is about to check out with. On first
  // paint that is DEFAULT_TIER (Signature).
  const chipsSpec = TIER_SPECS[selectedTier];
  const renewalPrice = formatUsd(liveTierValues?.reserve ?? RENEWAL_PRICE_FALLBACK);
  const recap = buildProfileRecap(quizLineItemProps);
  const editImage = TIER_IMAGES[selectedTier];

  const [lightboxTier, setLightboxTier] = useState<ReserveTier | null>(null);
  const closeLightbox = useCallback(() => setLightboxTier(null), []);

  // Escape closes the lightbox.
  useEffect(() => {
    if (!lightboxTier) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeLightbox();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxTier, closeLightbox]);

  // Phones: keep the chat launcher off the CTA and chips while they show.
  const actionsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = actionsRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => document.body.classList.toggle(HIDE_CHAT_CLASS, entry.isIntersecting),
      { threshold: 0 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      document.body.classList.remove(HIDE_CHAT_CLASS);
    };
  }, [alreadyConverted]);

  if (alreadyConverted) {
    return <BrickConvertedState />;
  }

  return (
    <main className="min-h-screen bg-bone text-charcoal">
      <style>{`@media (max-width: 639px) { body.${HIDE_CHAT_CLASS} #helix-chat-container, body.${HIDE_CHAT_CLASS} div:has(> [aria-label="Mully Group, Inc. customer support chat"]) { opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; transition: opacity 150ms; } }`}</style>

      {/* Slim brand bar. Wordmark only (same mark as the site header), no nav. */}
      <header className="border-b border-forest/10">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-center px-5 lg:justify-start lg:px-8">
          <Link href="/" aria-label="Mully home" className="flex items-center gap-2 text-forest">
            <svg viewBox="0 0 1002 540" fill="currentColor" className="h-4 w-auto" aria-hidden="true"><path d="M0,0 H1002 V540 H0 Z M50,1 L998,269 L50,538 Z" fillRule="evenodd" /></svg>
            <span className="font-serif text-xl font-bold tracking-wide">mully.</span>
          </Link>
        </div>
      </header>

      <div className="px-4 pt-4"><ShopOutfitGuide /></div>
      <RevealPageView profileId={profileId} bucket={bucket} variant="v3_tier_picker" />

      <section className="mx-auto flex max-w-xl flex-col px-5 pb-10 pt-5 sm:px-6 sm:pt-8 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:items-start lg:gap-14 lg:px-8 lg:pt-10">
        {/* Desktop left column: the selected tier's real product photo, larger. */}
        <aside className="hidden lg:sticky lg:top-8 lg:block" data-testid="reveal-edit-visual">
          <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-ember/90">
            A piece from a past Reserve
          </p>
          <button
            type="button"
            onClick={() => setLightboxTier(selectedTier)}
            aria-label={`View a larger preview of the ${TIER_META[selectedTier].label} shipment`}
            className="group relative mt-3 block aspect-[4/3] w-full max-w-[34rem] overflow-hidden rounded-lg border border-forest/15 bg-white"
          >
            <Image
              key={editImage.full}
              src={editImage.full}
              alt={editImage.alt}
              fill
              sizes="(min-width: 1024px) 34rem, 0px"
              className="object-cover object-top transition duration-500 group-hover:scale-[1.02]"
            />
          </button>
          <p className="mt-3 text-xs uppercase tracking-[0.22em] text-charcoal/60">
            {TIER_META[selectedTier].label} · {chipsSpec.pieces}
          </p>
          {recap && (
            <p className="mt-2 text-sm text-charcoal/70" data-testid="reveal-recap-desktop">
              {recap}
            </p>
          )}
        </aside>

        <div>
          {/* Kicker, recap (phones), one-line headline, renewal disclosure */}
          <div className="text-center lg:text-left">
            <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-ember/90">
              Your quiz is in
            </p>
            {recap && (
              <p className="mt-1.5 text-xs text-charcoal/60 lg:hidden" data-testid="reveal-recap">
                {recap}
              </p>
            )}
            <h1 className="mt-2 font-serif text-2xl leading-[1.15] text-forest sm:text-3xl">
              Pick your first quarter.
            </h1>
            <p className="mt-2 text-sm text-charcoal/70 sm:text-base">
              All three renew at {renewalPrice} / quarter after the first.
            </p>
          </div>

          {/* Tier picker */}
          <fieldset className="mt-6 space-y-3">
            <legend className="sr-only">Pick your first quarter</legend>
            {TIER_ORDER.map((tier) => (
              <TierCard
                key={tier}
                tier={tier}
                selected={selectedTier === tier}
                onSelect={() => setSelectedTier(tier)}
                onOpenImage={() => setLightboxTier(tier)}
                recommended={tier === RECOMMENDED_TIER}
              />
            ))}
          </fieldset>

          <div ref={actionsRef}>
            {/* Single CTA, reassurance directly under it */}
            <div className="mt-5">
              <ReserveCheckoutCTA
                profileId={profileId}
                styleBucket={bucket}
                tier={selectedTier}
                quizLineItemProps={quizLineItemProps}
                liveTierValues={liveTierValues}
              />
              <p className="mt-2 text-center text-xs text-charcoal/60" data-testid="reveal-reassurance">
                Free size exchanges · Four times a year
              </p>
            </div>

            {/* Trust points. The first chip reflects the current tier. */}
            <ul className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
              <Chip icon={<IconBox />} text={chipsSpec.pieces} />
              <Chip icon={<IconGift />} text="Tuned to your style and size" />
              <Chip icon={<IconStar />} text="Fit confirmed first" />
            </ul>
          </div>

          <p className="mt-6 text-center text-[10px] uppercase tracking-[0.22em] text-charcoal/45 lg:text-left">
            Built by golfers in Detroit
          </p>
        </div>
      </section>

      {lightboxTier && (
        <ImageLightbox
          tier={lightboxTier}
          onClose={closeLightbox}
        />
      )}
    </main>
  );
}

/* -------------------------------------------------------------------------- */
/*  Tier card                                                                 */
/* -------------------------------------------------------------------------- */

function TierCard({
  tier,
  selected,
  onSelect,
  onOpenImage,
  recommended,
}: {
  tier: ReserveTier;
  selected: boolean;
  onSelect: () => void;
  onOpenImage: () => void;
  recommended: boolean;
}) {
  const meta = TIER_META[tier];
  const blurb = TIER_BLURB[tier];
  const image = TIER_IMAGES[tier];

  return (
    <label
      className={[
        "relative block cursor-pointer rounded-md border px-4 py-4 transition sm:px-5 sm:py-5",
        selected
          ? "border-forest bg-forest/[0.04] shadow-[0_1px_0_rgba(0,0,0,0.03)]"
          : "border-forest/15 bg-white hover:border-forest/40",
      ].join(" ")}
    >
      <input
        type="radio"
        name="reserve-tier"
        value={tier}
        checked={selected}
        onChange={onSelect}
        className="sr-only"
      />

      {recommended && (
        <span className="absolute -top-2.5 right-3 rounded-full bg-ember px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.22em] text-bone">
          Most picked
        </span>
      )}

      <div className="flex items-start gap-3">
        {/* Radio dot */}
        <span
          aria-hidden="true"
          className={[
            "mt-1 h-4 w-4 flex-shrink-0 rounded-full border-2 transition",
            selected
              ? "border-forest bg-forest ring-4 ring-forest/15"
              : "border-forest/35 bg-white",
          ].join(" ")}
        />

        {/* Product thumbnail. Nested <button> is invalid inside <label>, so
            we use a keyboard-accessible span with role=button and stop the
            click so the surrounding label doesn't also toggle the radio. */}
        <span
          role="button"
          tabIndex={0}
          aria-label={`View a larger preview of the ${meta.label} shipment`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onOpenImage();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              onOpenImage();
            }
          }}
          className="group relative block h-16 w-16 flex-shrink-0 overflow-hidden rounded-md border border-forest/15 bg-bone-dark/20 sm:h-20 sm:w-20"
        >
          <Image
            src={image.thumb}
            alt={image.alt}
            fill
            sizes="80px"
            className="object-cover transition group-hover:scale-[1.02]"
          />
          {/* Tiny expand cue on the corner. Not a label, just a visual hint. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded-sm bg-charcoal/70 text-bone"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              width="10"
              height="10"
            >
              <path d="M5 5h5M5 5v5M19 19h-5M19 19v-5" />
            </svg>
          </span>
        </span>

        {/* Label + blurb */}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-serif text-lg text-forest sm:text-xl">
              {meta.label}
            </p>
            <p className="whitespace-nowrap text-right text-base font-semibold text-forest sm:text-lg">
              {meta.firstBoxPrice}
              <span className="ml-1 text-[11px] font-normal text-charcoal/60">
                first
              </span>
            </p>
          </div>
          <p className="mt-1 text-[13px] leading-snug text-charcoal/75 sm:text-sm">
            {blurb}
          </p>
          <p className="mt-1.5 text-[10px] uppercase tracking-[0.18em] text-charcoal/45">
            {meta.renewalCopy}
          </p>
        </div>
      </div>
    </label>
  );
}

/* -------------------------------------------------------------------------- */
/*  Image lightbox                                                            */
/* -------------------------------------------------------------------------- */

function ImageLightbox({
  tier,
  onClose,
}: {
  tier: ReserveTier;
  onClose: () => void;
}) {
  const image = TIER_IMAGES[tier];
  const meta = TIER_META[tier];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${meta.label} shipment preview`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/85 px-4 py-6 backdrop-blur-sm"
      onClick={onClose}
    >
      {/* Close button. Sits on the backdrop so it works even when the image
          box is tapped through by a passthrough. */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close preview"
        className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-bone/30 bg-charcoal/70 text-bone shadow-lg transition hover:bg-charcoal focus:outline-none focus:ring-2 focus:ring-bone/80 sm:right-6 sm:top-6"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          width="22"
          height="22"
        >
          <path d="M6 6l12 12M18 6l-12 12" />
        </svg>
      </button>

      {/* The image sizes to its own intrinsic aspect ratio (currently 1:1
          for all three tier photos). The wrapper caps the width and height
          so the image plus its caption always fit inside the viewport with
          padding for the close button. */}
      <div
        className="flex max-h-[calc(100vh-6rem)] max-w-[min(90vw,42rem)] flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <Image
          src={image.full}
          alt={image.alt}
          width={1080}
          height={1080}
          sizes="(max-width: 768px) 90vw, 42rem"
          className="h-auto max-h-[calc(100vh-9rem)] w-auto max-w-full rounded-lg"
          priority
        />
        <p className="mt-3 text-center text-xs uppercase tracking-[0.22em] text-bone/80">
          {meta.label} · {TIER_SPECS[tier].pieces}
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Chip                                                                      */
/* -------------------------------------------------------------------------- */

function Chip({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <li className="flex flex-col items-center justify-start gap-1.5 rounded-md border border-forest/15 bg-bone-dark/30 px-2 py-2.5 text-center text-[12px] leading-snug text-forest sm:text-[13px]">
      <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center text-ember">
        {icon}
      </span>
      <span className="font-medium">{text}</span>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/*  Inline SVG icons                                                          */
/* -------------------------------------------------------------------------- */

function svgProps() {
  return {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    width: "100%",
    height: "100%",
  };
}

function IconBox() {
  return (
    <svg {...svgProps()}>
      <rect x="3" y="5" width="18" height="4" rx="0.5" />
      <rect x="3" y="11" width="18" height="4" rx="0.5" />
      <rect x="3" y="17" width="18" height="3" rx="0.5" />
    </svg>
  );
}

function IconGift() {
  return (
    <svg {...svgProps()}>
      <rect x="3" y="9" width="18" height="12" rx="1" />
      <path d="M3 13h18M12 9v12" />
      <path d="M12 9c-1.5-3-5-3-5-1s2 2 5 1zM12 9c1.5-3 5-3 5-1s-2 2-5 1z" />
    </svg>
  );
}

function IconStar() {
  return (
    <svg {...svgProps()}>
      <path d="M12 3l2.5 6.2L21 10l-5 4.4L17.4 21 12 17.6 6.6 21 8 14.4 3 10l6.5-0.8L12 3z" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Already-converted state                                                   */
/* -------------------------------------------------------------------------- */

function BrickConvertedState() {
  return (
    <main className="min-h-screen bg-bone text-charcoal">
      <section className="mx-auto max-w-xl px-5 py-16 sm:px-6">
        <div className="rounded-lg border border-forest/30 bg-forest/5 p-8 text-center">
          <div className="text-[11px] uppercase tracking-[0.22em] text-forest/80">
            You&apos;re in
          </div>
          <h2 className="mt-2 font-serif text-2xl text-forest">
            Looks like you&apos;ve already joined Reserve.
          </h2>
          <p className="mt-3 text-sm text-charcoal/75">
            Check your inbox for next steps. If nothing landed, reply to drew@mymully.com and I&apos;ll sort it out personally.
          </p>
        </div>
      </section>
    </main>
  );
}
