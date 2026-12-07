import { notFound } from "next/navigation";
import { getWearGuide, guidesOfKind } from "@/lib/wearGuides";
import { WearGuidePage, guideMetadata } from "../../components/WearGuidePage";

// ISR one hour, same cadence as /shop: the outfit block reads live stock.
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return guidesOfKind("dress-code").map((g) => ({ course: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ course: string }> }) {
  const guide = getWearGuide("dress-code", (await params).course);
  return guide ? guideMetadata(guide) : {};
}

export default async function Page({ params }: { params: Promise<{ course: string }> }) {
  const guide = getWearGuide("dress-code", (await params).course);
  if (!guide) notFound();
  return <WearGuidePage guide={guide} />;
}
