import type { Metadata } from "next";

// Legacy page kept reachable for old member links, but out of search
// (2026-12-04 stale pages audit). The page itself is a client component, so
// the robots metadata lives here.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
