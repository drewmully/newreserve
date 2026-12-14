"use client";

import { useSyncExternalStore } from "react";
import { restockWeeks } from "../components/EstShipDate";
import { giftRestockCopy, giftRestockCutoff, isPastGiftOrderBy } from "@/lib/giftGuideDates";

const noopSubscribe = () => () => {};

/**
 * Christmas note for a restocking card, computed on the shopper's clock so a
 * cached page never shows a stale answer. Before the restock cutoff (order-by
 * date minus the restock lead time) it gives the date to order by; after it,
 * it warns the piece may not arrive by Christmas. The server render uses the
 * render time (pages revalidate hourly), so no-JS readers and crawlers get the
 * right answer too. Once the Christmas order-by date itself has passed the
 * note drops out: the card's Restocking label already says it is not in stock.
 */
export function RestockChristmasNote({ weeks }: { weeks?: number }) {
  const now = useSyncExternalStore(noopSubscribe, () => Date.now(), () => Date.now());
  const w = restockWeeks(weeks);
  const inTime = now > 0 && now <= giftRestockCutoff(w);
  if (now > 0 && isPastGiftOrderBy(new Date(now))) return null;
  return (
    <p className="gg-pick__meta gg-pick__meta--warn">
      {inTime ? giftRestockCopy(w) : "May not arrive by Christmas."}
    </p>
  );
}
