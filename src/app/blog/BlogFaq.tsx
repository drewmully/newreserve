import type { BlogFaqItem } from "@/lib/blogAddenda";
import { InlineText } from "./InlineText";

/** Visible FAQ block for Journal posts. FAQPage JSON-LD mirrors these items. */
export function BlogFaq({ heading, items }: { heading: string; items: BlogFaqItem[] }) {
  return <section aria-labelledby="post-faq">
    <h2 id="post-faq">{heading}</h2>
    {items.map((f) => <div key={f.q} className="mt-5">
      <h3 className="font-serif text-xl text-forest">{f.q}</h3>
      <p><InlineText text={f.a} /></p>
    </div>)}
  </section>;
}
