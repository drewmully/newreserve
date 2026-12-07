import { notFound } from "next/navigation";
import { getWearGuide, guidesOfKind } from "@/lib/wearGuides";
import { WearGuidePage, guideMetadata } from "../../components/WearGuidePage";

// ISR one hour, same cadence as /shop: the outfit block reads live stock.
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return guidesOfKind("weather").map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const guide = getWearGuide("weather", (await params).slug);
  return guide ? guideMetadata(guide) : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const guide = getWearGuide("weather", (await params).slug);
  if (!guide) notFound();
  return <WearGuidePage guide={guide} />;
}
