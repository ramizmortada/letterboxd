import T from "@/lib/core";
import { Button } from "@/components/ui/button";
import { run } from "../store";
import { plural, scoreColor } from "../score";
import { Breakdown } from "./Breakdown";
import { FilmSection } from "./FilmSection";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 bg-card px-[11px] py-2">
      <dt className="text-ink-3">{label}</dt>
      <dd className="m-0 text-right font-semibold text-ink">{value}</dd>
    </div>
  );
}

/**
 * The result in two parts, side by side once the view itself is wide enough (a container query
 * on the view's own width, not the window's): the score, range, breakdown and totals on the
 * left; the film lists on the right. Below 860px the two stack.
 */
export function ResultView({ r, ts }: { r: any; ts: number }) {
  const score = scoreColor(r.match);

  const sections =
    r.ratedShared > 0 || r.sharedWatched > 0 ? (
      <>
        {r.ratedShared > 0 ? (
          <>
            <FilmSection
              secKey="same"
              title="Same rating"
              items={r.same}
              kind="same"
              emptyText="No film got the exact same rating from both of you."
            />
            <FilmSection
              secKey="disagreements"
              title="Biggest disagreements"
              items={r.disagreements}
              kind="clash"
              emptyText="No film 1.5★ or more apart — you rated every shared film within 1★ of each other."
            />
            <FilmSection
              secKey="loved"
              title="Both loved · 4★ or more"
              items={r.loved}
              kind="loved"
              emptyText="No film was rated 4★ or higher by both of you."
            />
          </>
        ) : null}
        {r.sharedWatched > 0 ? (
          <>
            <FilmSection
              secKey="bothLiked"
              title="Both liked"
              items={r.bothLiked}
              kind="liked"
              emptyText="None of the films you have both watched has been liked by both of you."
            />
            <FilmSection
              secKey="oneLiked"
              title="Only one liked"
              items={r.oneLiked}
              kind="onesided"
              emptyText="No one-sided likes — you liked the same shared films."
            />
          </>
        ) : null}
      </>
    ) : null;

  const left = (
    <>
      {r.enough ? (
        <>
          <div className="flex items-baseline gap-[9px]">
            <b className="text-[54px] leading-none font-extrabold tracking-[-2px]" style={{ color: score }}>
              {r.match}
            </b>
            <span className="text-sm text-ink-3">% match</span>
          </div>
          {r.range ? (
            <div className="mt-[5px] text-[12.5px] text-ink-3">
              Likely <b className="font-semibold text-ink">{r.range.low}–{r.range.high}%</b>
            </div>
          ) : null}
          <p className="mt-1.5 mb-0 text-ink-3">
            Based on {plural(r.ratedShared, "film", "films")} you both rated out of{" "}
            {plural(r.sharedWatched, "film", "films")} you&apos;ve both watched
            {r.coverage != null && r.coverage < 1 ? " (" + Math.round(r.coverage * 100) + "%)" : ""}.
          </p>

          <div className="relative mt-4 mb-1 h-1.5 overflow-hidden rounded-[3px] bg-[var(--tm-raise-2)]">
            {r.range && r.range.high > r.range.low ? (
              <span
                className="absolute inset-y-0 rounded-[3px] bg-[rgba(230,237,243,.24)]"
                style={{ left: r.range.low + "%", width: r.range.high - r.range.low + "%" }}
              />
            ) : null}
            <i className="relative block h-full rounded-[3px]" style={{ width: r.match + "%", background: score }} />
          </div>
          <div className="mb-4 grid grid-cols-[1fr_auto_1fr] gap-1.5 text-[10px] text-ink-4">
            <span>0% opposite</span>
            <span className="text-center">50% = no relation</span>
            <span className="text-right">100% identical</span>
          </div>

          <Breakdown r={r} />
        </>
      ) : r.ratedShared === 0 ? (
        <>
          <p className="m-0 text-xl leading-tight font-bold text-ink">No shared ratings yet</p>
          <p className="mt-1.5 mb-0 text-ink-3">
            {r.sharedWatched
              ? "You've both watched " + plural(r.sharedWatched, "film", "films") + ", but none you've both rated."
              : "You haven't logged any of the same films yet."}
          </p>
          <p className="mt-3 mb-0 text-xs text-ink-3">
            Ratings are what make a score possible — watched-but-unrated films only count toward overlap and the liked
            lists below.
          </p>
        </>
      ) : (
        <>
          <p className="m-0 text-xl leading-tight font-bold text-ink">Not enough shared ratings yet</p>
          <p className="mt-1.5 mb-0 text-ink-3">
            You've both rated {r.ratedShared} of the same {r.ratedShared === 1 ? "film" : "films"}. {r.minShared} are
            needed before a score means anything.
          </p>
        </>
      )}

      <dl className="mt-4 mb-0 grid gap-px overflow-hidden rounded-[10px] border border-border bg-border">
        <Row label="Both rated" value={plural(r.ratedShared, "film", "films")} />
        <Row label="Both watched" value={plural(r.sharedWatched, "film", "films")} />
        <Row label="Overlap" value={Math.round(r.overlap * 100) + "% of either library"} />
        {r.avgGap != null ? <Row label="Average rating gap" value={T.stars(Math.round(r.avgGap * 10) / 10)} /> : null}
        {r.within1 != null ? <Row label="Within 1★ of each other" value={Math.round(r.within1 * 100) + "%"} /> : null}
        {r.likedByEither > 0 ? (
          <>
            <Row label="Both liked" value={plural(r.bothLiked.length, "film", "films")} />
            <Row label="Like agreement" value={Math.round(r.likeOverlap * 100) + "% of films either liked"} />
          </>
        ) : null}
      </dl>

      {r.lowConfidence ? (
        <p className="mt-3 mb-0 text-xs text-ink-3">
          Small sample ({plural(r.ratedShared, "shared rating", "shared ratings")}) — the range is wide, so treat the
          number loosely. Rating more of the films you&apos;ve both seen is what narrows it.
        </p>
      ) : null}
      {r.yourCount === 0 ? (
        <p className="mt-3 mb-0 text-xs text-ink-3">
          Your own film list came back empty. If you just signed in, reload the page and try again.
        </p>
      ) : null}

      <div className="mt-[18px] flex items-center justify-between gap-2.5 border-t border-border pt-2.5 text-xs text-ink-4">
        <span>Film lists read {T.ago(ts, Date.now())}</span>
        <Button type="button" variant="link" size="xs" onClick={() => void run(true)}>
          Refresh
        </Button>
      </div>
      <p className="mt-3 mb-0 text-xs text-ink-3">
        Each part is scored from 0 to 100%, with 50% marking no relationship (the tick on each meter) and 100% meaning
        you match completely. The weighted blend is the match. If a part can&apos;t be measured, the remaining weights
        share out between the rest. The grey band on the bar is an approximate 95% range: how far the number could move
        from sampling alone. Likes are compared over every film you&apos;ve both watched; closeness and pattern only
        over the films you&apos;ve both rated.
      </p>
    </>
  );

  if (!sections) return <div>{left}</div>;
  return (
    <div className="tm-view-cols">
      <div className="tm-view-two">
        <div className="min-w-0">{left}</div>
        <div className="min-w-0">{sections}</div>
      </div>
    </div>
  );
}
