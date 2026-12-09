import { canonical } from "@/lib/seo";

export const metadata = {
  title: "Shipping Policy | Mully",
  description: "Mully shipping methods and rates, delivery coverage and tracking.",
  alternates: canonical("/policies/shipping"),
};

/* ═══════════════════════════════════════════
   SHIPPING POLICY
   ═══════════════════════════════════════════ */

export default function ShippingPolicyPage() {
  return (
    <article>
      <PolicyHeader title="Shipping Policy" updated="December 9, 2026" />

      <div className="policy-prose">
        <p>
          At Mully Group, Inc. (&ldquo;Mully,&rdquo; &ldquo;we,&rdquo; &ldquo;us&rdquo;), we&rsquo;re committed to getting your gear to you reliably. Here&rsquo;s everything you need to know about our shipping.
        </p>

        <h2>Shipping Methods &amp; Rates</h2>

        <h3>Shop orders</h3>
        <ul>
          <li><strong>Live carrier rates:</strong> shipping is calculated at checkout from your address and package. You&rsquo;ll see each option, its price and an estimated delivery date before you pay. Options currently include USPS Ground Advantage, UPS Ground and USPS Priority Mail.</li>
          <li><strong>Free shipping on orders of $150 or more.</strong> It&rsquo;s applied automatically at checkout.</li>
          <li><strong>Free shipping on your first order</strong> of $100 or more (one-time purchases, once per customer). It&rsquo;s applied in your bag.</li>
        </ul>

        <h3>Reserve</h3>
        <ul>
          <li><strong>Each Reserve shipment is $15.50</strong>, shown at checkout as Subscription Delivery.</li>
        </ul>

        <h2>Shipping Coverage</h2>
        <p>
          We currently ship to all 50 US states and Washington, D.C. We do not yet ship to US territories, APO/FPO addresses, or international destinations. International shipping is on our roadmap.
        </p>

        <h2>Order Tracking</h2>
        <p>
          You&rsquo;ll receive a shipping confirmation email with a tracking number as soon as your order ships. You can also view tracking information in your order history on the Account page.
        </p>

        <h2>Reserve Shipments</h2>
        <p>
          Reserve ships every 3 months on your plan&rsquo;s schedule. You&rsquo;ll receive a tracking notification when your shipment ships. Shipping for each Reserve is listed above.
        </p>

        <h2>Delivery Issues</h2>
        <p>
          If your package is lost, damaged in transit, or significantly delayed, contact us at <a href="mailto:Info@MyMully.com">Info@MyMully.com</a> with your order number. We&rsquo;ll work with the carrier to resolve the issue or send a replacement at no cost.
        </p>

        <h2>Address Accuracy</h2>
        <p>
          Please double-check your shipping address before placing an order. We are not responsible for orders shipped to incorrect addresses provided by the customer. If you notice an error, contact us immediately. We may be able to update the address before the order ships.
        </p>

        <h2>Questions?</h2>
        <p>
          Reach us at <a href="mailto:Info@MyMully.com">Info@MyMully.com</a> or visit our <a href="/faq">FAQ page</a>.
        </p>
      </div>
    </article>
  );
}

function PolicyHeader({ title, updated }: { title: string; updated: string }) {
  return (
    <div className="mb-10">
      <span className="inline-flex items-center gap-2.5 text-[11px] tracking-[0.35em] uppercase text-sage font-medium mb-4">
        <span className="w-6 h-px bg-sage/40" />
        Policies
        <span className="w-6 h-px bg-sage/40" />
      </span>
      <h1 className="font-serif text-2xl md:text-3xl text-obsidian mb-2">{title}</h1>
      <p className="text-xs text-charcoal/35">Last updated {updated}</p>
    </div>
  );
}
