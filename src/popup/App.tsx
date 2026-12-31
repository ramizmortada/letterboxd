import { useCallback, useEffect, useState } from "react";
import { Database, Info, LayoutGrid, Trash2 } from "lucide-react";
import T from "@/lib/core";
import A from "@/lib/api";
import { cn } from "@/lib/utils";
import { getChrome, storageGet, storageSet } from "@/lib/chrome";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

const LAYOUT_KEY = "tm:layout";

interface CachedEntry {
  user: string;
  ts: number;
}

interface Note {
  text: string;
  error?: boolean;
}

function NoteLine({ id, note, className }: { id?: string; note: Note | null; className?: string }) {
  if (!note) return null;
  return (
    <p
      id={id}
      role="status"
      aria-live="polite"
      className={cn("text-xs leading-[1.45]", note.error ? "text-destructive" : "text-ink-3", className)}
    >
      {note.text}
    </p>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <span className="mt-[1px] flex size-5 shrink-0 items-center justify-center rounded-md border border-[var(--tm-line-text)] bg-[var(--tm-raise-1)] text-[11px] leading-none font-medium text-ink-2 shadow-[var(--tm-key-shadow)]">
        {n}
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}

export default function App() {
  const [entries, setEntries] = useState<CachedEntry[] | null>(null);
  const [cacheError, setCacheError] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [feedback, setFeedback] = useState<Note | null>(null);

  const [layoutOn, setLayoutOn] = useState(true);
  const [layoutDisabled, setLayoutDisabled] = useState(false);
  const [layoutNote, setLayoutNote] = useState<Note | null>(null);

  const refresh = useCallback(async () => {
    try {
      setEntries(await A.cachedProfiles());
      setCacheError(false);
    } catch {
      setEntries([]);
      setCacheError(true);
    }
  }, []);

  // The layout setting lives in storage under tm:layout (default on). The content script watches
  // the same key, so open profile tabs switch layout as soon as the switch changes.
  useEffect(() => {
    void refresh();
    if (!getChrome()?.storage?.local) {
      setLayoutDisabled(true);
      setLayoutNote({ text: "Layout setting is unavailable here.", error: true });
      return;
    }
    storageGet({ [LAYOUT_KEY]: true })
      .then((res) => setLayoutOn(!(res && res[LAYOUT_KEY] === false)))
      .catch(() => {
        setLayoutDisabled(true);
        setLayoutNote({ text: "Layout setting is unavailable here.", error: true });
      });
  }, [refresh]);

  async function toggleLayout(on: boolean) {
    setLayoutOn(on);
    try {
      await storageSet({ [LAYOUT_KEY]: on });
      setLayoutNote({
        text: on ? "Saved. Open profile tabs switch over now." : "Saved. Open profile tabs use Letterboxd's layout again.",
      });
    } catch {
      setLayoutNote({ text: "Could not save the setting.", error: true });
    }
  }

  async function clearCache() {
    setClearing(true);
    setFeedback(null);
    try {
      const removed = await A.clearCache();
      setFeedback({ text: "Cleared " + removed + " cached " + (removed === 1 ? "list" : "lists") + "." });
    } catch {
      setFeedback({ text: "Could not clear the cache.", error: true });
    }
    await refresh();
    setClearing(false);
  }

  const count = entries ? entries.length : 0;
  const help = cacheError
    ? "Could not read the local cache."
    : entries && entries.length === 0
      ? "Nothing cached yet. Open a member's profile and open the Match tab to compare; both film lists are then kept here."
      : "Film lists stored in this browser. Each one is re-read from Letterboxd at most once a day.";
  const now = Date.now();

  return (
    <div className="flex flex-col gap-3 p-4">
      <header className="px-1 pt-1 pb-0.5">
        <p className="text-xs font-medium text-ink-3">Taste Match for Letterboxd</p>
        <h1 className="mt-1 text-[19px] leading-tight font-semibold tracking-[-0.015em] text-ink">How alike are your ratings?</h1>
      </header>

      <Card className="gap-0 rounded-xl border-border bg-card py-0 shadow-none">
        <CardHeader className="px-4 pt-3.5 pb-2">
          <CardTitle className="flex items-center gap-2 text-[13px] font-semibold text-ink">
            <Info className="size-3.5 text-ink-3" aria-hidden="true" />
            How it works
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <ol className="flex flex-col gap-2.5 text-[13px] leading-[1.5] text-ink-2">
            <Step n={1}>Sign in to Letterboxd as usual and open any member's profile.</Step>
            <Step n={2}>
              The extension adds <strong className="font-medium text-ink">Match</strong>,{" "}
              <strong className="font-medium text-ink">Both rated</strong> and{" "}
              <strong className="font-medium text-ink">Both watched</strong> to the profile header, on a row of their own under
              the bio. Until you compare, Match reads <strong className="font-medium text-ink">Click to compare</strong>.
            </Step>
            <Step n={3}>
              Click any of the three stats, or the <strong className="font-medium text-ink">Match</strong> tab beside{" "}
              <strong className="font-medium text-ink">Profile</strong>: the match page opens, reads both film lists from
              Letterboxd in your own session and compares them there. The browser&apos;s Back button returns you to the profile.
              If both lists are already cached, the score appears straight away.
            </Step>
          </ol>
          <p className="mt-3 text-xs leading-[1.5] text-ink-3">
            Film lists are cached in this browser for 24 hours. Nothing is sent anywhere except letterboxd.com.
          </p>
        </CardContent>
      </Card>

      <Card className="gap-0 rounded-xl border-border bg-card py-0 shadow-none">
        <CardContent className="px-4 py-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <label htmlFor="layout-toggle" className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <LayoutGrid className="size-3.5 text-ink-3" aria-hidden="true" />
                Three-column profile layout
              </label>
              <p className="mt-1.5 text-xs leading-[1.5] text-ink-3" id="layout-help">
                On windows 1000px or wider, any profile (yours included): bio and details on the left, favourites, recent activity
                and reviews in the middle, recent lists and activity on the right. Off keeps Letterboxd's own layout.
              </p>
            </div>
            <Switch
              id="layout-toggle"
              checked={layoutOn}
              disabled={layoutDisabled}
              onCheckedChange={(on) => void toggleLayout(on)}
              aria-describedby="layout-help"
              className="mt-0.5 data-[state=checked]:bg-[var(--tm-primary)] data-[state=unchecked]:bg-[var(--tm-raise-2)] data-[state=unchecked]:border-[var(--tm-line-text)] data-[state=checked]:border-white/50 shadow-[var(--tm-key-shadow)]"
            />
          </div>
          <NoteLine id="layout-note" note={layoutNote} className="mt-2.5 pl-5" />
        </CardContent>
      </Card>

      <Card className="gap-0 rounded-xl border-border bg-card py-0 shadow-none">
        <CardHeader className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-1.5">
          <CardTitle className="flex items-center gap-2 text-[13px] font-semibold text-ink">
            <Database className="size-3.5 text-ink-3" aria-hidden="true" />
            Cached film lists
          </CardTitle>
          <Badge variant="default" className="tabular-nums">
            {entries === null ? "–" : count}
          </Badge>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <p className="text-xs leading-[1.5] text-ink-3">{help}</p>

          {entries === null ? (
            <Skeleton className="mt-3 h-9 rounded-lg bg-[var(--tm-raise-1)]" />
          ) : entries.length > 0 ? (
            <ul className="mt-3 overflow-hidden rounded-lg border border-border bg-[var(--tm-input)]">
              {entries.map((entry, i) => (
                <li
                  key={entry.user}
                  className={cn(
                    "flex items-center justify-between gap-3 px-3 py-2 text-[13px] leading-5",
                    i > 0 && "border-t border-border"
                  )}
                >
                  <span className="truncate font-medium text-ink">@{entry.user}</span>
                  <span className="shrink-0 text-xs text-ink-3 tabular-nums">{T.ago(entry.ts, now)}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button variant="secondary" size="sm" onClick={() => void clearCache()} disabled={clearing || count === 0}>
              <Trash2 aria-hidden="true" />
              {clearing ? "Clearing…" : "Clear cached film lists"}
            </Button>
            <NoteLine note={feedback} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
