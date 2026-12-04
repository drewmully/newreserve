/**
 * Sitewide and page-level structured data for the Mully brand entity
 * (SEO recovery s08, brand signals; GEO refresh Dec 2026).
 *
 * sameAs lists only the profiles already linked from the site's member home
 * footer. Never use "Mully Golf" here; that is a different brand.
 * No prices, stock, reviews or ratings are hard-coded in any schema here.
 */
import { SITE_URL } from "@/lib/seo";

export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

export const ORGANIZATION_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: "Mully",
  alternateName: ["MyMully", "Mullybox", "Mully Reserve"],
  url: SITE_URL,
  logo: `${SITE_URL}/checkout-branding/header-logo.png`,
  sameAs: [
    "https://instagram.com/MullyReserve",
    "https://x.com/MyMully",
    "https://facebook.com/Mullybox",
  ],
};

export const WEBSITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: "Mully",
  alternateName: ["MyMully", "Mullybox", "mymully.com"],
  url: `${SITE_URL}/`,
  publisher: { "@id": ORGANIZATION_ID },
};

/** Mully Reserve: the subscription. Pricing lives on the page, not here. */
export const RESERVE_SERVICE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Service",
  "@id": `${SITE_URL}/subscription#service`,
  name: "Mully Reserve",
  serviceType: "Golf apparel styling subscription",
  description:
    "Mully Reserve is a quarterly golf apparel styling subscription: one curated shipment each season. A Mully stylist picks 4 to 6 pieces from 20+ premium brands after a short style quiz. Fit confirmed before anything ships.",
  url: `${SITE_URL}/subscription`,
  provider: { "@id": ORGANIZATION_ID },
  brand: { "@type": "Brand", name: "Mully" },
  areaServed: { "@type": "Country", name: "United States" },
  category: "Subscription",
};

/** Mullybox 2.0: a one-time mystery format, not a subscription. */
export const MULLYBOX_PAGE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/mullybox#webpage`,
      url: `${SITE_URL}/mullybox`,
      name: "Mullybox 2.0",
      description: "Mullybox 2.0 is a one-time golf mystery format from Mully. No subscription. Open it live on your phone and see what you got.",
      isPartOf: { "@id": WEBSITE_ID },
      about: { "@id": `${SITE_URL}/mullybox#product` },
      publisher: { "@id": ORGANIZATION_ID },
    },
    {
      "@type": "Product",
      "@id": `${SITE_URL}/mullybox#product`,
      name: "Mullybox 2.0",
      description: "A one-time golf mystery format from Mully, with no subscription. You open it live on your phone and see what you got.",
      brand: { "@type": "Brand", name: "Mully" },
      manufacturer: { "@id": ORGANIZATION_ID },
      url: `${SITE_URL}/mullybox`,
    },
  ],
};
