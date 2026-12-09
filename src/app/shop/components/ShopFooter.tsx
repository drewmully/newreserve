import Link from "next/link";
import { MullyWordmark } from "./MullyWordmark";

const SOCIAL_LINKS = [
  {
    href: "https://www.instagram.com/MullyReserve",
    label: "Mully on Instagram",
    icon: "M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 2c-3.1 0-3.5 0-4.7.1-1.1.1-1.7.2-2.1.4-.5.2-.9.4-1.2.8-.4.4-.6.7-.8 1.2-.2.4-.3 1-.4 2.1-.1 1.2-.1 1.6-.1 4.7s0 3.5.1 4.7c.1 1.1.2 1.7.4 2.1.2.5.4.9.8 1.2.4.4.7.6 1.2.8.4.2 1 .3 2.1.4 1.2.1 1.6.1 4.7.1s3.5 0 4.7-.1c1.1-.1 1.7-.2 2.1-.4.5-.2.9-.4 1.2-.8.4-.4.6-.7.8-1.2.2-.4.3-1 .4-2.1.1-1.2.1-1.6.1-4.7s0-3.5-.1-4.7c-.1-1.1-.2-1.7-.4-2.1-.2-.5-.4-.9-.8-1.2-.4-.4-.7-.6-1.2-.8-.4-.2-1-.3-2.1-.4-1.2-.1-1.6-.1-4.7-.1zm0 3.1a4.7 4.7 0 1 1 0 9.4 4.7 4.7 0 0 1 0-9.4zm0 7.7a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm4.9-8.9a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2z",
  },
  {
    href: "https://www.pinterest.com/mullyboxgolf/",
    label: "Mully on Pinterest",
    icon: "M12 2C6.5 2 2 6.5 2 12c0 4.2 2.6 7.8 6.4 9.3-.1-.8-.2-2 0-2.9l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.5 1.8-2.5.9 0 1.3.7 1.3 1.5 0 .9-.6 2.2-.9 3.4-.2 1 .5 1.9 1.6 1.9 1.9 0 3.3-2 3.3-4.9 0-2.6-1.8-4.4-4.5-4.4-3 0-4.8 2.3-4.8 4.6 0 .9.4 1.9.8 2.4.1.1.1.2.1.3l-.3 1.2c0 .2-.2.3-.4.2-1.3-.6-2.2-2.6-2.2-4.2 0-3.4 2.5-6.6 7.2-6.6 3.8 0 6.7 2.7 6.7 6.3 0 3.8-2.4 6.8-5.7 6.8-1.1 0-2.2-.6-2.5-1.3l-.7 2.6c-.2 1-.9 2.2-1.4 2.9 1 .3 2.1.5 3.3.5 5.5 0 10-4.5 10-10S17.5 2 12 2z",
  },
] as const;

/**
 * Shop-native footer. Two-column layout with SHOP + SUPPORT link groups,
 * wordmark left, legal at the bottom. Modeled on the V1 storefront footer.
 */
export function ShopFooter({ accent }: { accent: string }) {
  return (
    <footer id="shop-site-footer" className="border-t border-charcoal/10 bg-white">
      <div className="mx-auto max-w-7xl px-6 py-14 md:px-12 md:py-20">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-[2fr_1fr_1fr]">
          {/* Wordmark + tagline */}
          <div className="col-span-2 md:col-span-1">
            <MullyWordmark accent={accent} className="text-2xl" />
            <p className="mt-4 max-w-xs text-sm text-charcoal/60">
              Golf apparel and gear, selected by Mully.
            </p>
          </div>

          {/* Shop links */}
          <div>
            <h4 className="text-[11px] font-mono uppercase tracking-[0.28em] text-charcoal/50">
              Shop
            </h4>
            <ul className="mt-4 space-y-2 text-sm text-charcoal/70">
              <li><Link href="/login?returnTo=%2Fshop" className="hover:text-charcoal">Log in / Account</Link></li>
              <li><Link href="/blog" className="hover:text-charcoal">From the Journal</Link></li>
              <li><Link href="/blog/letters" className="hover:text-charcoal">The Mully Letter</Link></li>
              <li><Link href="/subscription" className="hover:text-charcoal">Explore Mully Reserve</Link></li>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <li><a href="/mullybox" className="hover:text-charcoal">Mullybox 2.0</a></li>
              <li>
                <Link href="/shop/collection/shop-tops" className="hover:text-charcoal">
                  Tops
                </Link>
              </li>
              <li>
                <Link href="/shop/collection/shop-bottoms" className="hover:text-charcoal">
                  Bottoms
                </Link>
              </li>
              <li>
                <Link href="/shop/collection/shop-outerwear" className="hover:text-charcoal">
                  Outerwear
                </Link>
              </li>
              <li><Link href="/shop/vests" className="hover:text-charcoal">Golf vests</Link></li>
              <li><Link href="/shop/quarter-zips" className="hover:text-charcoal">Golf quarter-zips</Link></li>
              <li><Link href="/guides/dress-code" className="hover:text-charcoal">Golf dress codes</Link></li>
              <li>
                <Link href="/shop/collection/shop-gear" className="hover:text-charcoal">
                  Gear
                </Link>
              </li>
              <li>
                <Link href="/shop/collection/shop-bags" className="hover:text-charcoal">
                  Bags
                </Link>
              </li>
              <li>
                <Link href="/shop/collection/shop-accessories" className="hover:text-charcoal">
                  Accessories
                </Link>
              </li>
            </ul>
          </div>

          {/* Support links */}
          <div>
            <h4 className="text-[11px] font-mono uppercase tracking-[0.28em] text-charcoal/50">
              Support
            </h4>
            <ul className="mt-4 space-y-2 text-sm text-charcoal/70">
              <li>
                <Link href="/contact" className="hover:text-charcoal">
                  Contact us
                </Link>
              </li>
              <li>
                <Link href="/policies/shipping" className="hover:text-charcoal">
                  Shipping policy
                </Link>
              </li>
              <li>
                <Link href="/policies/refund" className="hover:text-charcoal">
                  Return policy
                </Link>
              </li>
              <li>
                <Link href="/returns" className="hover:text-charcoal">
                  Start a return
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-charcoal">
                  About
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-charcoal">
                  FAQ
                </Link>
              </li>
              <li>
                <Link href="/policies/terms" className="hover:text-charcoal">
                  Terms
                </Link>
              </li>
              <li>
                <Link href="/policies/privacy" className="hover:text-charcoal">
                  Privacy
                </Link>
              </li>
            </ul>
            <ul className="-ml-2 mt-6 flex items-center gap-2 text-charcoal/60" aria-label="Mully on social">
              {SOCIAL_LINKS.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={l.label}
                    className="inline-flex h-9 w-9 items-center justify-center hover:text-charcoal"
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                      <path d={l.icon} />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom rule */}
        <div className="mt-14 flex flex-col items-center justify-between gap-3 border-t border-charcoal/10 pt-6 md:flex-row">
          <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-charcoal/40">
            &copy; {new Date().getFullYear()} Mully Group
          </p>
          <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-charcoal/40">
            Built in Detroit
          </p>
        </div>
      </div>
    </footer>
  );
}
