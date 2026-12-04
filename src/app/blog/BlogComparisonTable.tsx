import type { BlogComparison } from "@/lib/blogAddenda";
import { InlineText } from "./InlineText";

/** Scannable comparison table for Journal posts (content only, no CTAs). */
export function BlogComparisonTable({ comparison }: { comparison: BlogComparison }) {
  return <section className="my-8" aria-labelledby="comparison-table">
    <h2 id="comparison-table">{comparison.caption}</h2>
    <div className="overflow-x-auto -mx-1 px-1">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-forest/30 text-xs uppercase tracking-[0.12em] text-charcoal/60">
            <th scope="col" className="py-2 pr-3 font-medium">Service</th>
            <th scope="col" className="py-2 pr-3 font-medium">Model</th>
            <th scope="col" className="py-2 pr-3 font-medium">Cadence</th>
            <th scope="col" className="py-2 pr-3 font-medium">Brands</th>
            <th scope="col" className="py-2 font-medium">Best for</th>
          </tr>
        </thead>
        <tbody>
          {comparison.rows.map((r) => <tr key={r.service} className="border-b border-charcoal/10 align-top">
            <th scope="row" className="py-3 pr-3 font-medium text-forest"><InlineText text={r.service} /></th>
            <td className="py-3 pr-3"><InlineText text={r.model} /></td>
            <td className="py-3 pr-3"><InlineText text={r.cadence} /></td>
            <td className="py-3 pr-3"><InlineText text={r.brands} /></td>
            <td className="py-3"><InlineText text={r.bestFor} /></td>
          </tr>)}
        </tbody>
      </table>
    </div>
    {comparison.note && <p className="mt-3 text-xs text-charcoal/60"><InlineText text={comparison.note} /></p>}
  </section>;
}
