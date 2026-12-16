import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// jsdom has a window, so src/lib/firebase.ts initializes client Auth at import
// time. Give it a syntactically valid dummy config so modules that import it
// load in tests. No network calls are made with these values.
process.env.NEXT_PUBLIC_FIREBASE_API_KEY ??= "test-firebase-api-key";
process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ??= "demo-mully-test.firebaseapp.com";
process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??= "demo-mully-test";
process.env.NEXT_PUBLIC_FIREBASE_APP_ID ??= "1:000000000000:web:test";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
