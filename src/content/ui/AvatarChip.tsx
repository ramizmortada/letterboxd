import { useEffect, useState } from "react";

/** A small round avatar + @username. Falls back to the member's initial until/unless an avatar is known. */
export function AvatarChip({ url, username, label }: { url: string; username: string; label: string }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [url]);
  const initial = (username || "?").charAt(0).toUpperCase();
  const show = !!url && !broken;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span
        aria-hidden="true"
        className="inline-flex size-6 flex-none items-center justify-center overflow-hidden rounded-full bg-[var(--tm-raise-2)] text-[11px] leading-none font-bold text-ink-2 select-none"
      >
        {show ? (
          <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="block size-full object-cover" />
        ) : (
          initial
        )}
      </span>
      <span className="font-bold [overflow-wrap:anywhere]">{label}</span>
    </span>
  );
}
