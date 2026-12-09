/**
 * Dev-only fixture profile for the Reserve reveal page.
 *
 * Reveal pages need a real Firestore style profile, which local `next dev`
 * and screenshot runs don't have. This returns a fixed sample profile only
 * when ALL of these hold:
 *   - NODE_ENV is not "production" (Vercel live AND preview builds are
 *     production builds, so they can never serve it),
 *   - no Firebase Admin credentials are configured, and
 *   - the requested id is exactly DEV_FIXTURE_PROFILE_ID.
 * Anything else returns null and the page reads Firestore as usual.
 */
import type { StyleProfileDoc } from "./types";

export const DEV_FIXTURE_PROFILE_ID = "dev-fixture-reveal";

type Env = Record<string, string | undefined>;

export function hasStyleProfileStoreEnv(env: Env = process.env): boolean {
  return Boolean(
    env.FIREBASE_SERVICE_ACCOUNT_BASE64 ||
      env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      (env.FIREBASE_ADMIN_PROJECT_ID &&
        env.FIREBASE_ADMIN_CLIENT_EMAIL &&
        env.FIREBASE_ADMIN_PRIVATE_KEY)
  );
}

export type DevFixtureProfile = Pick<StyleProfileDoc, "profileId" | "styleBucket" | "answers" | "status">;

export function getDevFixtureProfile(
  profileId: string,
  env: Env = process.env
): DevFixtureProfile | null {
  if (env.NODE_ENV === "production") return null;
  if (hasStyleProfileStoreEnv(env)) return null;
  if (profileId !== DEV_FIXTURE_PROFILE_ID) return null;
  return {
    profileId: DEV_FIXTURE_PROFILE_ID,
    styleBucket: "modern",
    status: "completed",
    answers: {
      golfStyle: "modern",
      categoryPrefs: ["polos", "layers"],
      fit: "regular",
      topSize: "M",
      bottomSize: "34",
      favoriteBrands: [],
      playFrequency: "weekly",
    },
  };
}
