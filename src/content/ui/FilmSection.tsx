import T from "@/lib/core";
import { cn } from "@/lib/utils";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { setSectionOpen, useTm } from "../store";
import { plural } from "../score";

export type SectionKind = "same" | "clash" | "loved" | "liked" | "onesided";

/** The rating part of a film row: "Both 4★" for same ratings, otherwise "You 4★ · Them 1★". */
function RatingLine({ kind, f }: { kind: SectionKind; f: any }) {
  if (kind === "same") {
    return (
      <span className="text-xs whitespace-nowrap text-ink-3">
        Both <b className="font-semibold text-ink">{T.stars(f.your)}</b>
      </span>
    );
  }
  const yours = T.stars(f.your);
  const theirs = T.stars(f.their);
  let body: React.ReactNode;
  if (yours && theirs) {
    body = (
      <>
        You <b>{yours}</b> · Them <b>{theirs}</b>
      </>
    );
  } else if (yours || theirs) {
    // liked films are not always rated
    body = (
      <>
        Only {yours ? "you" : "they"} rated it <b>{yours || theirs}</b>
      </>
    );
  } else {
    body = "Neither rated it";
  }
  return <span className="text-xs whitespace-nowrap text-ink-3 [&_b]:font-semibold [&_b]:text-ink">{body}</span>;
}

/**
 * One collapsible film list. kind decides the right-hand labels:
 *   same      "Both 4★"
 *   clash     "+2★ apart" badge + you/them ratings
 *   loved     you/them ratings (both were 4★ or more)
 *   liked     you/them ratings (both pressed the heart)
 *   onesided  "Only you liked it" / "Only they liked it" badge + you/them ratings
 * Long lists start collapsed; short ones open. A manual open/close is remembered across redraws.
 */
export function FilmSection({
  secKey,
  title,
  items,
  kind,
  emptyText,
}: {
  secKey: string;
  title: string;
  items: any[];
  kind: SectionKind;
  emptyText: string;
}) {
  const state = useTm();
  const open = secKey in state.secOpen ? state.secOpen[secKey] : items.length <= 10;

  return (
    <Accordion
      type="single"
      collapsible
      value={open ? "sec" : ""}
      onValueChange={(v) => setSectionOpen(secKey, v === "sec")}
      className="mt-4 rounded-t-md border-t border-border first:mt-0"
    >
      <AccordionItem value="sec" className="border-b-0">
        <AccordionTrigger className="items-baseline pt-[13px] pb-0">
          <span className="flex flex-1 items-baseline justify-between gap-2.5">
            <span>{title}</span>
            <span className="text-[11.5px] font-medium whitespace-nowrap text-ink-3">
              {plural(items.length, "film", "films")}
            </span>
          </span>
        </AccordionTrigger>
        <AccordionContent className="pb-0">
          {!items.length ? (
            <p className="mt-2 mb-0 text-xs text-ink-3">{emptyText}</p>
          ) : (
            <ul className="mt-[9px] mb-0 list-none p-0">
              {items.map((f, i) => {
                const url = T.filmUrl(f.slug);
                const name = f.title || "a film";
                return (
                  <li
                    key={(f.slug || name) + "-" + i}
                    className={cn(
                      "flex items-baseline justify-between gap-3 py-[7px]",
                      i > 0 && "border-t border-border"
                    )}
                  >
                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-0 text-ink no-underline [overflow-wrap:anywhere] hover:underline hover:underline-offset-2"
                      >
                        {name}
                      </a>
                    ) : (
                      <span className="min-w-0 text-ink [overflow-wrap:anywhere]">{name}</span>
                    )}
                    <span className="flex flex-none flex-col items-end gap-0.5">
                      {kind === "clash" ? (
                        <span className="text-[11px] font-bold whitespace-nowrap text-soft">+{T.stars(f.gap)} apart</span>
                      ) : kind === "onesided" ? (
                        <span className="text-[11px] font-bold whitespace-nowrap text-soft">
                          {f.likedBy === "you" ? "Only you liked it" : "Only they liked it"}
                        </span>
                      ) : null}
                      <RatingLine kind={kind} f={f} />
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
