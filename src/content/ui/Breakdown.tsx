import T from "@/lib/core";
import { cn } from "@/lib/utils";
import { scoreColor } from "../score";

/** The three score components with their weights, values and a meter (tick at 50% = no relationship). */
export function Breakdown({ r }: { r: any }) {
  const round2 = (v: number) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(2);
  const items = [
    {
      key: "closeness" as const,
      name: "Rating closeness",
      detail:
        r.avgGap != null
          ? "How near your stars are: average gap " + T.stars(Math.round(r.avgGap * 10) / 10) + " out of a possible 4.5★."
          : "No shared ratings, so there is no gap to measure.",
    },
    {
      key: "pattern" as const,
      name: "Rating pattern",
      detail:
        r.r != null
          ? "Whether your ratings rise and fall together (Pearson r = " + round2(r.r) + ")."
          : "One of you gave every shared film the same rating, so there is no pattern to measure.",
    },
    {
      key: "likes" as const,
      name: "Like agreement",
      detail:
        r.likePhi != null
          ? "Whether you heart the same films more often than chance (φ = " + round2(r.likePhi) + ")."
          : "One of you liked almost everything or almost nothing, so likes say nothing either way.",
    },
  ];
  const total = items.reduce((s, it) => s + (r[it.key] != null ? r.weights[it.key] : 0), 0) || 1;

  return (
    <section aria-label="How the match is built" className="mb-0">
      <h3 className="mt-0 mb-1.5 text-[10px] font-bold tracking-[1.2px] text-ink-3 uppercase">
        How the {r.match}% is built
      </h3>
      {items.map((it, i) => {
        const v = r[it.key];
        const pct = v == null ? 0 : Math.round(Math.min(1, Math.max(0, v)) * 100);
        return (
          <div key={it.key} className={cn("py-2", i === 0 ? "pt-0.5" : "border-t border-border")}>
            <div className="flex items-baseline justify-between gap-2.5">
              <span className="font-semibold text-ink">
                {it.name}
                {v != null ? (
                  <span className="ml-1.5 text-[11px] font-medium text-ink-4">
                    {Math.round((r.weights[it.key] / total) * 100)}% weight
                  </span>
                ) : null}
              </span>
              <span className={cn("font-bold whitespace-nowrap", v == null && "text-[11.5px] font-medium text-ink-4")}>
                {v == null ? "not counted" : pct + "%"}
              </span>
            </div>
            {v != null ? (
              <div
                aria-hidden="true"
                className="relative mt-1.5 h-1 overflow-hidden rounded-sm bg-[var(--tm-raise-2)] after:absolute after:inset-y-0 after:left-1/2 after:w-px after:bg-[rgba(230,237,243,.35)] after:content-['']"
              >
                <i className="block h-full rounded-sm" style={{ width: pct + "%", background: scoreColor(pct) }} />
              </div>
            ) : null}
            <p className="mt-[5px] mb-0 text-[11.5px] text-ink-3">{it.detail}</p>
          </div>
        );
      })}
    </section>
  );
}
