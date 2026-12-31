import { useTm } from "../store";

/** While the film lists are being read: what is happening right now, and the wait hint. */
export function BusyView() {
  const { progress } = useTm();
  let text = "Reading film lists…";
  if (progress) {
    text =
      "Reading @" + progress.user + "'s films" +
      (progress.maxPage > 1 ? " — page " + progress.page + " of " + progress.maxPage : "") +
      "…";
  }
  return (
    <>
      <p role="status" className="m-0 text-ink-2">
        {text}
      </p>
      <p className="mt-2 mb-0 text-xs text-ink-3">
        First time takes a few seconds per person; after that the lists are cached for a day.
      </p>
    </>
  );
}
