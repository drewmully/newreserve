import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEV_FIXTURE_PROFILE_ID,
  getDevFixtureProfile,
  hasStyleProfileStoreEnv,
} from "@/lib/styleProfiles/devFixture";

describe("reveal dev fixture profile", () => {
  it("is never served in production, even with no profile store configured", () => {
    expect(getDevFixtureProfile(DEV_FIXTURE_PROFILE_ID, { NODE_ENV: "production" })).toBeNull();
    expect(
      getDevFixtureProfile(DEV_FIXTURE_PROFILE_ID, { NODE_ENV: "production", VERCEL_ENV: "preview" }),
    ).toBeNull();
  });

  it("is not served when the profile store env is configured", () => {
    const store = { FIREBASE_SERVICE_ACCOUNT_BASE64: "x" };
    expect(hasStyleProfileStoreEnv(store)).toBe(true);
    expect(getDevFixtureProfile(DEV_FIXTURE_PROFILE_ID, { NODE_ENV: "development", ...store })).toBeNull();
    expect(
      getDevFixtureProfile(DEV_FIXTURE_PROFILE_ID, {
        NODE_ENV: "development",
        FIREBASE_ADMIN_PROJECT_ID: "p",
        FIREBASE_ADMIN_CLIENT_EMAIL: "e",
        FIREBASE_ADMIN_PRIVATE_KEY: "k",
      }),
    ).toBeNull();
  });

  it("only answers its exact id in dev without a store", () => {
    expect(getDevFixtureProfile("26da0ef9-9216-4447-9874-6a63a40b2170", { NODE_ENV: "development" })).toBeNull();
    const fixture = getDevFixtureProfile(DEV_FIXTURE_PROFILE_ID, { NODE_ENV: "development" });
    expect(fixture?.styleBucket).toBe("modern");
    expect(fixture?.answers.topSize).toBe("M");
  });
});

describe("reveal page in production", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.doUnmock("@/lib/styleProfiles/admin");
  });

  it("404s the fixture id instead of rendering the fixture", async () => {
    vi.stubEnv("NODE_ENV", "production");
    for (const k of ["FIREBASE_SERVICE_ACCOUNT_BASE64", "FIREBASE_SERVICE_ACCOUNT_JSON", "FIREBASE_ADMIN_PRIVATE_KEY"]) {
      vi.stubEnv(k, "");
    }
    const getStyleProfile = vi.fn().mockResolvedValue(null);
    vi.doMock("@/lib/styleProfiles/admin", () => ({ getStyleProfile }));
    vi.doMock("@/lib/email/sequences", () => ({ getFirstNameForProfile: vi.fn() }));
    vi.doMock("@/lib/reserveTierPricing.server", () => ({ getLiveReserveTierValues: vi.fn() }));
    const { default: Page } = await import("@/app/lp/reserve/reveal/[profileId]/page");
    await expect(Page({ params: Promise.resolve({ profileId: DEV_FIXTURE_PROFILE_ID }) })).rejects.toThrow(
      /NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/,
    );
    expect(getStyleProfile).toHaveBeenCalledWith(DEV_FIXTURE_PROFILE_ID);
  });
});
