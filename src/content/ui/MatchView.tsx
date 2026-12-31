import { useTm } from "../store";
import { AvatarChip } from "./AvatarChip";
import { BusyView } from "./BusyView";
import { ErrorView } from "./ErrorView";
import { ResultView } from "./ResultView";

/** The Match tab page: a heading (viewer × member), a thin progress bar while films are read,
 *  then the result (or a plain message when there is nothing to compare). */
export function MatchView() {
  const state = useTm();
  const { viewer, profile, result } = state;
  if (!state.tab) return null;
  const pair = viewer && profile && viewer !== profile ? { viewer, profile } : null;

  return (
    <div className="font-sans text-[13px] leading-[1.45] text-ink">
      <header className="mb-6">
        <span className="block text-[10px] font-bold tracking-[1.3px] text-ink-3 uppercase">Taste Match</span>
        {pair ? (
          <h2 className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xl leading-tight font-bold tracking-[-0.01em] [overflow-wrap:anywhere]">
            <AvatarChip url={state.avatars.viewer} username={pair.viewer} label={"@" + pair.viewer} />
            <span aria-hidden="true" className="font-bold text-ink-4">
              ×
            </span>
            <AvatarChip url={state.avatars.profile} username={pair.profile} label={"@" + pair.profile} />
          </h2>
        ) : (
          <h2 className="mt-1.5 text-xl leading-tight font-bold tracking-[-0.01em] [overflow-wrap:anywhere]">
            Compare taste with @{profile}
          </h2>
        )}
      </header>

      {state.busy ? (
        <div className="max-w-[560px]">
          <div className="tm-progress" aria-hidden="true">
            <i />
          </div>
          <div className="mt-4">
            <BusyView />
          </div>
        </div>
      ) : !viewer ? (
        <p className="m-0 max-w-[560px] text-ink-3">
          Taste Match couldn&apos;t tell which Letterboxd account is signed in. Make sure you&apos;re signed in to
          Letterboxd, reload the page, then try again.
        </p>
      ) : viewer === profile ? (
        <p className="m-0 max-w-[560px] text-ink-3">
          This is your own profile. Open another member&apos;s page to see how your taste compares.
        </p>
      ) : state.error ? (
        <ErrorView />
      ) : !result ? (
        <p className="m-0 text-ink-3">No comparison yet.</p>
      ) : (
        <ResultView r={result} ts={state.resultTs} />
      )}
    </div>
  );
}
