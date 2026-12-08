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

export const metadata: Metadata = {
  alternates: canonical("/subscription"),
  title: "Mully | Personalized golf apparel, curated by hand",
  description:
    "Take the 60-second style quiz and fit confirmed before anything ships. One stylist-picked Reserve each quarter, with free size exchanges.",
  openGraph: {
    title: "Mully | Personalized golf apparel, curated by hand",
    description:
      "Take the 60-second style quiz and fit confirmed before anything ships. One stylist-picked Reserve each quarter, with free size exchanges.",
    images: ["/shop-redesign/lifestyle/loch-green-1600.jpg"],
  },
};

export default function Home() {
  return <ConsultQuizFirstClient />;
}
