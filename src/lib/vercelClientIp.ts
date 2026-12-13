import type { NextRequest } from "next/server";

const IP_RE = /^(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-fA-F:.]{2,45})$/;

/** The visitor's IP as Vercel's edge sees it at this site. Vercel sets x-real-ip itself and overwrites any value the
 *  client sent, so a browser cannot choose it. Client-sent X-Forwarded-For is never read. Anything that is not a plain
 *  IPv4 or IPv6 address is dropped. */
export function vercelClientIp(request: NextRequest): string {
  const ip = (request.headers.get("x-real-ip") ?? "").trim();
  return IP_RE.test(ip) ? ip : "";
}
