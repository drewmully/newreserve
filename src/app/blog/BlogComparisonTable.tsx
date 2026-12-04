import type { BlogComparison } from "@/lib/blogAddenda";
import { InlineText } from "./InlineText";

/** Scannable comparison table for Journal posts (content only, no CTAs). */
export function BlogComparisonTable({ comparison }: { comparison: BlogComparison }) {
  return <section className="my-8" aria-labelledby="comparison-table">
    <h2 id="comparison-table">{comparison.caption}</h2>
    <div className="md:overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm max-md:block md:min-w-[640px]">
        <thead className="max-md:hidden">
          <tr className="border-b border-forest/30 text-xs uppercase tracking-[0.12em] text-charcoal/60">
            <th scope="col" className="py-2 pr-3 font-medium">Service</th>
            <th scope="col" className="py-2 pr-3 font-medium">Model</th>
            <th scope="col" className="py-2 pr-3 font-medium">Cadence</th>
            <th scope="col" className="py-2 pr-3 font-medium">Brands</th>
            <th scope="col" className="py-2 font-medium">Best for</th>
          </tr>
        </thead>
        <tbody className="max-md:block">
          {comparison.rows.map((r) => <tr key={r.service} className="border-b border-charcoal/10 align-top max-md:block max-md:py-3">
            <th scope="row" className="py-3 pr-3 font-medium text-forest max-md:block max-md:p-0 max-md:text-base"><InlineText text={r.service} /></th>
            <td data-label="Model: " className="py-3 pr-3 max-md:block max-md:py-1 max-md:pr-0 max-md:before:mr-1 max-md:before:text-xs max-md:before:uppercase max-md:before:tracking-[0.12em] max-md:before:text-charcoal/60 max-md:before:content-[attr(data-label)]"><InlineText text={r.model} /></td>
            <td data-label="Cadence: " className="py-3 pr-3 max-md:block max-md:py-1 max-md:pr-0 max-md:before:mr-1 max-md:before:text-xs max-md:before:uppercase max-md:before:tracking-[0.12em] max-md:before:text-charcoal/60 max-md:before:content-[attr(data-label)]"><InlineText text={r.cadence} /></td>
            <td data-label="Brands: " className="py-3 pr-3 max-md:block max-md:py-1 max-md:pr-0 max-md:before:mr-1 max-md:before:text-xs max-md:before:uppercase max-md:before:tracking-[0.12em] max-md:before:text-charcoal/60 max-md:before:content-[attr(data-label)]"><InlineText text={r.brands} /></td>
            <td data-label="Best for: " className="py-3 max-md:block max-md:py-1 max-md:pr-0 max-md:before:mr-1 max-md:before:text-xs max-md:before:uppercase max-md:before:tracking-[0.12em] max-md:before:text-charcoal/60 max-md:before:content-[attr(data-label)]"><InlineText text={r.bestFor} /></td>
          </tr>)}
        </tbody>
      </table>
    </div>
    {comparison.note && <p className="mt-3 text-xs text-charcoal/60"><InlineText text={comparison.note} /></p>}
  </section>;
}
