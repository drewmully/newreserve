"use client";

/**
 * CuratorStrip — founder/curator trust accent for the Reserve LP.
 *
 * WHERE: Placed directly under <ReviewsBlock /> ("Taken care of." section)
 *        and above the final "See your edit before you commit." CTA.
 *
 * WHY: Reserve is a $250 blind first purchase. The reviews above say
 *      "Jack the COO personally resolved it" — putting the founder strip
 *      immediately below it lets a reader connect the operator they just
 *      heard praised with the operator behind the company. The credibility
 *      angle is "two capable, obsessive golfers" — not "two finance guys
 *      chasing margin."
 *
 * SSR: This component is a server component. Only the video lightbox
 *      (CuratorVideoModal) is a client island. The headline, copy, and
 *      avatars are in the initial server-rendered HTML. The primary CTA
 *      (quiz launcher) lives in a separate section below this one — this
 *      strip is intentionally CTA-free so it reads as warmth, not pitch.
 *
 * AVATARS: removed Dec 4, 2026. The /public/founders images are AI
 *          illustrations, and the site uses real imagery only. Add real
 *          headshots back when Drew sends them.
 */

import { CuratorVideoModal } from "./CuratorVideoModal";

const VIDEO_ID = "3rFZMFQWuDU";

export function CuratorStrip() {
  return (
    <section className="bg-bone py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="mb-10 text-center sm:mb-14">
          <div className="mb-2 text-[11px] uppercase tracking-[0.28em] text-ember/80">
            Who&rsquo;s behind Reserve
          </div>
          <h2 className="font-serif text-3xl leading-[1.1] text-forest sm:text-4xl">
            Built by two guys who build things and golf too much.
          </h2>
        </div>

        {/* Two-column on desktop, stacked on mobile. */}
        <div className="grid grid-cols-1 gap-10 sm:gap-12 md:grid-cols-2">
          <FounderCard
            name="Drew"
            role="CEO"
            bio={
              <>
                A venture investor who spent his career spotting what&rsquo;s
                worth building. Now he aims the same eye at what&rsquo;s
                actually worth wearing. 12 handicap, 20 years playing,
                the friend everyone texts before they buy anything for their
                bag.
              </>
            }
          />
          <FounderCard
            name="Jack"
            role="COO"
            bio={
              <>
                Ran large-scale digital operations, so every Reserve ships
                right, fits right, and gets handled when it doesn&rsquo;t. 7
                handicap, 20 years playing, the one who reads the spec
                sheet before he buys.
              </>
            }
          />
        </div>

        {/* Closing line — first person, spans full width beneath both cards. */}
        <p className="mx-auto mt-10 max-w-3xl text-center font-serif text-lg leading-snug text-forest/85 sm:mt-14 sm:text-xl">
          We&rsquo;ve been the guys our friends text for gear advice for
          years. Reserve is just us doing it on purpose.
        </p>

        {/* Understated video invitation. Opens modal — does NOT navigate to YouTube. */}
        <div className="mt-8 flex justify-center sm:mt-10">
          <CuratorVideoModal videoId={VIDEO_ID} />
        </div>
      </div>
    </section>
  );
}

function FounderCard({
  name,
  role,
  bio,
}: {
  name: string;
  role: string;
  bio: React.ReactNode;
}) {
  // Names and roles only until real headshots arrive (real imagery rule, Dec 4, 2026).
  return (
    <div className="border-t border-forest/15 pt-6 text-center sm:text-left">
      <div className="font-serif text-2xl text-forest">{name}</div>
      <div className="mt-1 text-[11px] uppercase tracking-[0.2em] text-charcoal/55">{role}</div>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-charcoal/80 sm:mx-0 sm:text-base">
        {bio}
      </p>
    </div>
  );
}
