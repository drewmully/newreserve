import { serializeJsonLd } from "@/lib/safeJsonLd";
import { RESERVE_SERVICE_JSON_LD } from "@/lib/brandJsonLd";

/** Adds Mully Reserve Service schema (no price, no ratings) to /subscription. */
export default function SubscriptionLayout({ children }: { children: React.ReactNode }) {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(RESERVE_SERVICE_JSON_LD) }} />
    {children}
  </>;
}
