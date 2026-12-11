"use client";

/**
 * Homepage direct-join panel. Three quick picks (style, top size, waist),
 * then straight to Shopify checkout for quarterly Reserve. The picks ride on
 * the subscription line as the same properties the reveal flow writes
 * (Style, Fit, Top size, Waist), so fulfillment sees them. The full style
 * profile moves to after payment.
 */
import Image from "next/image";
import { useState } from "react";
import { createMembershipCheckout } from "@/lib/shopifyCheckout";
import { trackEvent } from "@/lib/tracking";

const STYLES = [
  { value: "classic", label: "Classic", img: "/real/style-classic.webp" },
  { value: "modern", label: "Modern", img: "/real/style-modern.webp" },
  { value: "bold", label: "Bold", img: "/real/style-bold.webp" },
  { value: "quiet", label: "Quiet", img: "/real/style-quiet.webp" },
];
const FITS = ["Tailored", "Regular", "Relaxed"];
const TOPS = ["S", "M", "L", "XL", "XXL"];
const WAISTS = ["30", "32", "34", "36", "38", "40", "42"];

function Chips({ options, value, onPick, label }: { options: string[]; value: string | null; onPick: (v: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={value === o}
          onClick={() => onPick(o)}
          className={`min-w-[52px] h-11 px-3 border text-[14px] transition ${value === o ? "bg-forest text-white border-forest" : "bg-white text-obsidian border-obsidian/15 hover:border-forest"}`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function ReserveBuilder({ price }: { price: string | null }) {
  const [style, setStyle] = useState<string | null>(null);
  const [fit, setFit] = useState<string | null>("Regular");
  const [top, setTop] = useState<string | null>(null);
  const [waist, setWaist] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = Boolean(style && top && waist);

  async function join() {
    if (!ready) {
      setError("Pick a style, top size and waist to continue.");
      return;
    }
    setError(null);
    setLoading(true);
    void trackEvent("home_direct_join_clicked", { properties: { style, fit, top, waist, price } });
    const styleLabel = STYLES.find((s) => s.value === style)?.label ?? style!;
    try {
      await createMembershipCheckout("member", {
        returnPath: "/auth/callback",
        attributes: [
          { key: "lp_source", value: "home_direct_join" },
          { key: "style_bucket", value: style! },
          // Same key the reveal flow writes; the orders-paid webhook tags the first order with it.
          { key: "discover_tier", value: "reserve" },
        ],
        subscriptionLineAttributes: [
          { key: "First Box Edition", value: "Reserve Collection" },
          { key: "Style", value: styleLabel },
          ...(fit ? [{ key: "Fit", value: fit }] : []),
          { key: "Top size", value: top! },
          { key: "Waist", value: waist! },
        ],
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open checkout. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="sf-card p-5 md:p-8">
      <div className="flex items-baseline justify-between gap-4 mb-1">
        <h2 className="font-serif text-[26px] md:text-[32px] text-obsidian leading-tight">Build your Reserve</h2>
        {price ? (
          <div className="text-right shrink-0">
            <span className="font-serif text-[26px] md:text-[30px] text-obsidian">{price}</span>
            <span className="text-[13px] text-charcoal/60"> / quarter</span>
          </div>
        ) : null}
      </div>
      <p className="text-[14px] text-charcoal/65 mb-6">4 to 6 pieces every 3 months. Your stylist handles the rest.</p>

      <div className="mb-6">
        <div className="text-[12px] tracking-[0.16em] uppercase text-obsidian font-medium mb-3">1. Your style</div>
        <div className="grid grid-cols-4 gap-2">
          {STYLES.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={style === s.value}
              onClick={() => setStyle(s.value)}
              className={`text-left border transition ${style === s.value ? "border-forest ring-2 ring-forest" : "border-obsidian/10 hover:border-forest"}`}
            >
              <div className="relative aspect-[4/3] bg-[#f4f3ef]">
                <Image src={s.img} alt={`${s.label} style`} fill sizes="140px" className="object-cover" />
              </div>
              <div className="px-2 py-2 text-[13px] text-obsidian">{s.label}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-6">
        <div>
          <div className="text-[12px] tracking-[0.16em] uppercase text-obsidian font-medium mb-3">2. Top size</div>
          <Chips options={TOPS} value={top} onPick={setTop} label="Top size" />
        </div>
        <div>
          <div className="text-[12px] tracking-[0.16em] uppercase text-obsidian font-medium mb-3">3. Waist</div>
          <Chips options={WAISTS} value={waist} onPick={setWaist} label="Waist" />
        </div>
      </div>
      <div className="mb-7">
        <div className="text-[12px] tracking-[0.16em] uppercase text-obsidian font-medium mb-3">Fit you like</div>
        <Chips options={FITS} value={fit} onPick={setFit} label="Fit" />
      </div>

      <button type="button" onClick={join} disabled={loading} className="sf-btn w-full disabled:opacity-60" data-home-cta="join">
        {loading ? "Opening checkout…" : price ? `Join Mully Reserve · ${price} / quarter` : "Join Mully Reserve"}
      </button>
      {error ? <p className="mt-3 text-[13px] text-red-700" role="alert">{error}</p> : null}
      <p className="mt-3 text-[12px] text-charcoal/60 text-center">
        Your stylist confirms fit with you before anything ships · Free size exchanges · Shipping shown at checkout
      </p>
    </div>
  );
}
