import type { Metadata } from "next";
import { SITE_URL, canonical } from "@/lib/seo";
import { SubscriptionHome } from "./_home/SubscriptionHome";

export const revalidate = 300;

const HOME_TITLE = "Mully Reserve | Golf Wardrobe Styling Subscription";
const HOME_DESCRIPTION =
  "A Mully stylist picks premium golf apparel from brands like Rhone, Olydoe, Duck Head and Quiet Golf, in your size, every 3 months.";

export const metadata: Metadata = {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  alternates: canonical("/"),
  openGraph: { title: HOME_TITLE, description: HOME_DESCRIPTION, url: `${SITE_URL}/`, siteName: "Mully", type: "website", images: [{ url: `${SITE_URL}/real/reserve-open-box.webp` }] },
  twitter: { card: "summary_large_image", title: HOME_TITLE, description: HOME_DESCRIPTION },
};

// Organization and WebSite structured data render sitewide from the root
// layout (src/lib/brandJsonLd.ts).
export default async function Home() {
  return <SubscriptionHome />;
}
