/**
 * Shared Mullybox 2.0 promo data (server and client safe).
 *
 * Prize photos are real items in the live prize pool on 2026-12-08, checked
 * against /mullybox/api/app/boxes: Omega Seamaster Diver 300M (Major), TAG
 * Heuer Formula 1 (Clubhouse) and Vessel Prime Mini Staff (Clubhouse). The
 * pool changes, so copy says "examples" and never lists a price or odds.
 * Re-check the pool before naming a brand in new copy.
 */
export const MULLYBOX_HREF = "/mullybox";

export const MULLYBOX_PRIZES = [
  { src: "/mullybox-promo/omega-seamaster-diver-300m.jpg", alt: "Omega Seamaster Diver 300M", name: "Omega Seamaster Diver 300M" },
  { src: "/mullybox-promo/tag-heuer-formula-1.jpg", alt: "TAG Heuer Formula 1", name: "TAG Heuer Formula 1" },
  { src: "/mullybox-promo/vessel-prime-mini-staff.jpg", alt: "Vessel Prime Mini Staff bag", name: "Vessel Prime Mini Staff bag" },
] as const;
