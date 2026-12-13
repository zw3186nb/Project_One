import { JudgeDeck, type DeckPost } from "@/components/judge-deck";
import { getSession } from "@/lib/auth";
import { getCrowdWinners, pickCount } from "@/lib/chain-runner";
import { getFeed, hasVotedOn } from "@/lib/feed";
import { createClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Judge | Three Takes",
  description: "One photo at a time: tap the funniest of three AI takes and see if the crowd agrees.",
};

/**
 * Judge mode: one photo at a time, pick the funniest take, see how
 * everyone else voted. Signed-in users only get photos they haven't
 * voted on yet; visitors can play along, but their picks aren't saved.
 */
export default async function PlayPage() {
  const session = await getSession();
  const viewerId = session?.user.id ?? null;
  const [{ posts, error }, winners] = await Promise.all([
    getFeed("new", viewerId),
    // The same list the AI is given as examples when the next photo is posted.
    createClient().then((supabase) => getCrowdWinners(supabase, 3)).catch(() => []),
  ]);

  const queue: DeckPost[] = posts
    // Skip photos you already judged, and your own (no voting for yourself here).
    .filter(
      (post) => post.captions.length > 0 && !(viewerId && (hasVotedOn(post) || post.user_id === viewerId)),
    )
    .map((post) => ({
      id: post.id,
      image_path: post.image_path,
      note: post.note,
      author_name: post.author_name,
      ai_location: post.ai_location,
      mine: post.user_id === viewerId,
      captions: post.captions.map(({ id, voice, content, upvotes, downvotes }) => ({
        id,
        voice,
        content,
        upvotes,
        downvotes,
      })),
    }));

  return (
    <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-xl">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-amber-300/90">Judge mode</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Which take wins?</h1>
        <p className="mt-2 text-sm text-white/55">
          One photo at a time. Tap the funniest caption, then see if the crowd agrees.
          <span className="hidden sm:inline"> Keyboard: 1 2 3 to pick, Enter for the next photo.</span>
        </p>

        {/* Why Judge mode exists, and what a pick does besides showing a percentage. */}
        <section
          aria-labelledby="why-judge"
          className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] p-4 text-sm text-white/75"
        >
          <h2 id="why-judge" className="font-semibold text-white">
            Why judge?
          </h2>
          <ul className="mt-2 flex flex-col gap-1.5">
            <li>
              <span className="text-amber-300">1.</span> You pick <em>before</em> you see any votes, so the crowd
              can&apos;t sway you. That makes it an honest answer to &ldquo;which joke actually lands?&rdquo;
            </li>
            <li>
              <span className="text-amber-300">2.</span> Your picks teach the AI. The takes students pick most are
              shown to it as examples when the next photo is posted, so new captions sound more like the ones that
              won.
            </li>
          </ul>
          {winners.length > 0 && (
            <div className="mt-3 border-t border-white/10 pt-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-white/45">
                The AI is learning from these right now
              </p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {winners.map((winner) => (
                  <li key={winner.id} className="text-[13px] leading-snug text-white/80">
                    &ldquo;{winner.content}&rdquo;{" "}
                    <span className="whitespace-nowrap text-white/45">
                      · {winner.voice} · picked by {pickCount(winner.picks)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <div className="mt-6">
          {error ? (
            <p className="rounded-xl border border-red-400/30 bg-red-500/10 p-5 text-red-200">
              Could not load photos: {error}
            </p>
          ) : (
            <JudgeDeck posts={queue} signedIn={viewerId !== null} />
          )}
        </div>
      </div>
    </main>
  );
}
