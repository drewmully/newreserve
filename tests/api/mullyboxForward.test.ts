import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { vercelClientIp } from "@/lib/vercelClientIp";

const KEY = "k".repeat(32);
const fwd = (res: Response, name: string) => res.headers.get(`x-middleware-request-${name}`);
const req = (headers: Record<string, string>) => new NextRequest("https://www.mymully.com/mullybox/api/app/me", { headers });

describe("mullybox proxy client IP", () => {
  afterEach(() => { delete process.env.MULLYBOX_PROXY_KEY; });

  it("sets x-mb-client-ip from Vercel's x-real-ip, not from X-Forwarded-For", () => {
    process.env.MULLYBOX_PROXY_KEY = KEY;
    const res = middleware(req({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" }));
    expect(fwd(res, "x-mb-client-ip")).toBe("203.0.113.7");
    expect(fwd(res, "x-mb-proxy-key")).toBe(KEY);
  });

  it("replaces a browser-sent x-mb-client-ip", () => {
    process.env.MULLYBOX_PROXY_KEY = KEY;
    const res = middleware(req({ "x-real-ip": "203.0.113.7", "x-mb-client-ip": "10.0.0.1" }));
    expect(fwd(res, "x-mb-client-ip")).toBe("203.0.113.7");
  });

  it("drops a browser-sent x-mb-client-ip when Vercel gives no usable IP", () => {
    process.env.MULLYBOX_PROXY_KEY = KEY;
    const res = middleware(req({ "x-mb-client-ip": "10.0.0.1", "x-real-ip": "not an ip" }));
    expect(fwd(res, "x-mb-client-ip")).toBeNull();
    expect((res.headers.get("x-middleware-override-headers") ?? "").split(",")).not.toContain("x-mb-client-ip");
  });

  it("forwards nothing trusted without the proxy key", () => {
    const res = middleware(req({ "x-real-ip": "203.0.113.7", "x-mb-client-ip": "10.0.0.1", "x-mb-proxy-key": "forged" }));
    expect(fwd(res, "x-mb-client-ip")).toBeNull();
    expect(fwd(res, "x-mb-proxy-key")).toBeNull();
  });

  it("accepts IPv6 and rejects junk", () => {
    expect(vercelClientIp(req({ "x-real-ip": "2001:db8::1" }))).toBe("2001:db8::1");
    expect(vercelClientIp(req({ "x-real-ip": "1.2.3.4, 5.6.7.8" }))).toBe("");
    expect(vercelClientIp(req({}))).toBe("");
  });
});
