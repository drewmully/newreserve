/**
 * Gift a Season FAQ: the visible "Questions" block on /lp/gift-season and
 * its FAQPage JSON-LD. One source so the schema always matches the page.
 */

export interface GiftFaqItem {
  q: string;
  a: string;
  /** Excluded from FAQPage schema (date-driven shipping copy). */
  timing?: boolean;
}

export function giftFaq(timingLine: string): GiftFaqItem[] {
  return [
    {
      q: "How many seasons can I give?",
      a: "1, 2 or 4 seasons, in one payment. Each season is one Reserve, picked by a Mully stylist in their sizes.",
    },
    {
      q: "What if I don't know their size?",
      a: "Pick their usual size. Before each season we email a link to update sizes, and Easy Returns covers the rest.",
    },
    {
      q: "Who enters the shipping address?",
      a: "You do, at checkout. Choose Ship to them and enter their address, or Ship to me to hand it over yourself. If it ships to you, we email them after they open it to collect their address for the next seasons.",
    },
    {
      q: "When does it ship?",
      a: `${timingLine} The next seasons ship every 3 months after that.`,
      timing: true,
    },
    {
      q: "What if they're already a member?",
      // Pending ops confirmation of how gift + membership stacking works.
      a: "We coordinate it with their membership so pieces don't repeat. Reply to your order confirmation with any questions.",
    },
    {
      q: "Does it really never renew?",
      a: "Yes. It's one payment with no subscription attached. Before their last Reserve we invite them to continue as a member, and they're only charged if they choose to join.",
    },
  ];
}

/**
 * FAQPage schema for the questions on the page. Shipping-timing answers are
 * left out so no date or ship window is published in structured data.
 */
export function giftFaqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: giftFaq("")
      .filter((f) => !f.timing)
      .map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}
