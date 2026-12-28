/**
 * Subscription entry point. Preserved from the former homepage on 2026-10-02.
 *
 * 2026-09-18: consolidated to a single winning surface. Previously `/`
 * redirected to /lp/consult, where a mr_ab cookie split traffic 50/50 between
 * modal_quiz and inline_quiz arms. Data over 30 days showed inline_quiz won
 * top-of-funnel decisively (session→CTA click 1.70% vs 0.97% for modal_quiz
 * and 1.17% for /lp/discover). Winner is now `/` for everyone; /lp/consult,
 * /lp/discover, /lp/subscription 301 to `/` in middleware. Modal-quiz arm
 * and the mr_ab bucket cookie are retired. These routes now lead to
 * /subscription; the curated shop is the homepage.
 *
 * The reveal step (/lp/reserve/reveal/{profileId}) has been rebuilt as a
 * tier picker (Discovery $50 first / Signature $125 first / Reserve $250)
 * so the final click carries the discount lever that made /lp/discover win
 * on reveal→CTA click rate (41.4%).
 */

import type { Metadata } from "next";
import ConsultQuizFirstClient from "../lp/consult/ConsultQuizFirstClient";
import { canonical } from "@/lib/seo";
import { SpringPreseason } from "@/components/spring/SpringPreseason";
import { isSpringPreseasonLive, springPreviewAllowed } from "@/lib/springPreseason";

// s41 (2026-12-21): /subscription had the same title as /lp/discover,
// /lp/consult and /lp/subscription; it now has its own. Only the title (and
// its og/twitter mirrors) changed. The description and the H1 (shared
// ConsultQuizFirstClient, also used by /lp/consult) stay as they were.
const SUBSCRIPTION_TITLE = "Mully Reserve: Quarterly Golf Clothing Subscription | Mully";
const SUBSCRIPTION_DESCRIPTION =
  "Take the 60-second style quiz and fit confirmed before anything ships. One stylist-picked Reserve each quarter, with free size exchanges.";
const SUBSCRIPTION_IMAGE = "/shop-redesign/lifestyle/loch-green-1600.jpg";

// Re-render every 5 minutes (like the homepage) so the Spring pre-season
// window opens on its date without a deploy.
export const revalidate = 300;

export const metadata: Metadata = {
  alternates: canonical("/subscription"),
  title: SUBSCRIPTION_TITLE,
  description: SUBSCRIPTION_DESCRIPTION,
  openGraph: {
    title: SUBSCRIPTION_TITLE,
    description: SUBSCRIPTION_DESCRIPTION,
    images: [SUBSCRIPTION_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SUBSCRIPTION_TITLE,
    description: SUBSCRIPTION_DESCRIPTION,
    images: [SUBSCRIPTION_IMAGE],
  },
};

export default function Home() {
  // Spring pre-season sits after the quiz, so the quiz stays the first path.
  return (
    <ConsultQuizFirstClient
      afterQuiz={<SpringPreseason live={isSpringPreseasonLive()} previewAllowed={springPreviewAllowed()} joinHref="#quiz" placement="subscription" />}
    />
  );
}
