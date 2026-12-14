/**
 * GET /api/gifts/notice-health
 *
 * Daily cron (vercel.json, 17:30 UTC = 12:30pm ET in winter, 1:30pm in
 * summer, so always after noon New York). Finds Gift a Season gift notes
 * that are past their date, or dated today and still unsent after noon New
 * York, and alerts ops (see runGiftNoticeHealthCheck). Read-only on
 * gift_orders: it never sends or retries a note itself.
 *
 * Auth: CRON_SECRET (Bearer header from Vercel cron, or ?key= for manual).
 */

import { NextRequest, NextResponse } from "next/server";
import { runGiftNoticeHealthCheck } from "@/lib/gifts/giftNoticeHealth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  if (request.headers.get("authorization") === `Bearer ${secret}`) return true;
  return request.nextUrl.searchParams.get("key") === secret;
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json(await runGiftNoticeHealthCheck(Date.now()));
  } catch (err) {
    console.error("[gifts/notice-health] failed", err instanceof Error ? err.message : String(err));
    return NextResponse.json({ ok: false, error: "health_check_failed" }, { status: 500 });
  }
}
