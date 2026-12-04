/**
 * POST /api/reserve/member-check  { email }
 *
 * Server-to-server check used by Mullybox 2.0 (Drew, 12/4): active Reserve subscribers get a one-time $10 box credit
 * when they create a Mullybox account. Mullybox sends the verified sign-in email; this answers only whether Loop has
 * an ACTIVE subscription for it. Requires the shared key MULLYBOX_RESERVE_KEY in the x-mullybox-key header.
 */
import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getLoopSubscriptionStatus } from "@/app/api/_lib/loopAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function keyOk(given: string | null) {
  const want = process.env.MULLYBOX_RESERVE_KEY;
  if (!want || !given) return false;
  const a = Buffer.from(given), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!keyOk(req.headers.get("x-mullybox-key"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "bad email" }, { status: 400 });
  try {
    const s = await getLoopSubscriptionStatus(email);
    return NextResponse.json({ active: s.mullybox_active === true });
  } catch (e) {
    // A Loop 404 means no customer; anything else is a failed check, not a "no".
    const msg = String((e as Error)?.message ?? e);
    if (/Loop API error 404/.test(msg)) return NextResponse.json({ active: false });
    console.error("member-check failed", msg);
    return NextResponse.json({ error: "check failed" }, { status: 502 });
  }
}
