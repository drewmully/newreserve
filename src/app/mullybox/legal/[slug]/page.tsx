import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

/**
 * Mullybox 2.0 policies on mymully.com (Terms of Service, Box Rules, Sell-back, Shipping and Returns, Spending
 * Controls, Privacy). The text is the published version from the Mullybox 2.0 app (drewmully/mullybox-2,
 * GET /api/legal/[slug]), so this page never drifts from what customers accept in the app. When MULLYBOX_ORIGIN
 * is set (next.config.ts beforeFiles rewrite), the app serves /mullybox/legal/* itself and this page is unused.
 */
const SOURCE = (process.env.MULLYBOX_LEGAL_SOURCE || "https://mullybox-2.vercel.app").replace(/\/$/, "");
export const revalidate = 300;

type Doc = { slug: string; title: string; version: number; effective_at: string; html: string; nav: { slug: string; title: string }[] };

async function getDoc(slug: string): Promise<Doc | null> {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  try {
    const r = await fetch(`${SOURCE}/api/legal/${slug}`, { next: { revalidate: 300 } });
    if (!r.ok) return null;
    return (await r.json()) as Doc;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const doc = await getDoc(slug);
  return {
    title: doc ? `${doc.title} | Mullybox 2.0 | Mully` : "Mullybox 2.0 | Mully",
    alternates: { canonical: `https://www.mymully.com/mullybox/legal/${slug}` },
  };
}

export default async function MullyboxLegal({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = await getDoc(slug);
  if (!doc) notFound();
  // Links inside the policies point at app paths (/legal/...); on mymully.com they live under /mullybox.
  const html = doc.html.replace(/href="\/(?!\/)/g, 'href="/mullybox/');
  const effective = new Date(doc.effective_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
  return (
    <main className="min-h-[100svh] bg-[#0c0a1c] text-[#f5f1e8]">
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-5 md:px-8 md:pt-6">
        <header className="flex items-center justify-between">
          <Link href="/mullybox" className="text-sm font-semibold uppercase tracking-[.22em] text-[#f5f1e8]/90 hover:text-white">Mullybox 2.0</Link>
          <Link href="/" className="text-xs font-semibold uppercase tracking-[.16em] text-[#f5f1e8]/75 underline-offset-4 hover:text-white hover:underline">Mully</Link>
        </header>
        <nav aria-label="Policies" className="mt-6 flex flex-wrap gap-2">
          {doc.nav.map((n) => (
            <Link key={n.slug} href={`/mullybox/legal/${n.slug}`}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${n.slug === doc.slug ? "bg-white text-[#120d24]" : "border border-white/15 bg-white/5 text-white/75 hover:text-white"}`}>
              {n.title}
            </Link>
          ))}
        </nav>
        <article className="mt-8">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#22e1d0]">Version {doc.version}, effective {effective}</p>
          <div className="mb-legal mt-2" dangerouslySetInnerHTML={{ __html: html }} />
        </article>
      </div>
      <style>{`
        .mb-legal{font-size:15px;line-height:1.65;color:rgba(245,241,232,.86)}
        .mb-legal h1{font-size:2rem;line-height:1.1;font-weight:800;color:#fff;margin:0 0 1.25rem;letter-spacing:-.01em}
        .mb-legal h2{font-size:1.15rem;font-weight:700;color:#fff;margin:2rem 0 .6rem}
        .mb-legal h3{font-size:1rem;font-weight:700;color:#fff;margin:1.4rem 0 .4rem}
        .mb-legal p{margin:.7rem 0}
        .mb-legal ul,.mb-legal ol{margin:.6rem 0 .6rem 1.25rem;list-style:disc}
        .mb-legal ol{list-style:decimal}
        .mb-legal li{margin:.35rem 0}
        .mb-legal strong{color:#fff}
        .mb-legal a{color:#22e1d0;text-decoration:underline;text-underline-offset:3px}
        .mb-legal table{width:100%;border-collapse:collapse;margin:1rem 0;font-size:13px}
        .mb-legal th,.mb-legal td{border:1px solid rgba(255,255,255,.15);padding:.5rem .6rem;text-align:left;vertical-align:top}
        .mb-legal th{background:rgba(255,255,255,.06);color:#fff}
      `}</style>
    </main>
  );
}
