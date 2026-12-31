import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { run, useTm } from "../store";
import { diagnosticsText } from "../score";

export function ErrorView() {
  const state = useTm();
  const [copied, setCopied] = useState<"idle" | "ok" | "fail">("idle");
  useEffect(() => { setCopied("idle"); }, [state.diag, state.error]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(diagnosticsText(state.diag));
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
  }

  return (
    <>
      <p className="m-0 text-soft">{state.error}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={() => void run(true)}>
          Try again
        </Button>
        {state.diag ? (
          <Button type="button" variant="secondary" size="sm" onClick={() => void copy()}>
            {copied === "ok" ? "Copied ✓" : copied === "fail" ? "Select the text below" : "Copy details"}
          </Button>
        ) : null}
      </div>
      {state.diag ? (
        <details className="mt-3 text-[11.5px] text-ink-3">
          <summary className="cursor-pointer">Details (for debugging)</summary>
          <pre className="mt-2 max-h-[180px] overflow-auto rounded-lg border border-border bg-[var(--tm-input)] px-2.5 py-[9px] font-mono text-[10.5px] leading-[1.4] whitespace-pre-wrap text-ink-3 [overflow-wrap:anywhere] select-text">
            {diagnosticsText(state.diag)}
          </pre>
        </details>
      ) : null}
    </>
  );
}
