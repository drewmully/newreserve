import type { ReactNode } from "react";
import "../shop/shop-pages.css";
import "../shop/components/color-swatches.css";

/** /guides uses the shop chrome. Clamp horizontal overflow like the shop layout. */
export default function GuidesLayout({ children }: { children: ReactNode }) {
  return <div className="overflow-x-hidden">{children}</div>;
}
