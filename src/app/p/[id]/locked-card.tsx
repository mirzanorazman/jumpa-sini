"use client";

import { Chat, Check, ChevronRight, Send, Share, Star } from "@/components/icons";
import { buttonClass } from "@/components/ui";
import { whatsappUrl } from "@/lib/client";
import { formatMealTime } from "@/lib/meals";
import { fairnessLine } from "@/lib/search-copy";
import { winnerText } from "@/lib/share-text";
import { driveRows, maxTravel } from "@/lib/stage";
import type { ShortlistPlace } from "@/lib/types";
import { winnerShareLabel } from "@/lib/whatsapp-group";
import { useCopyFeedback } from "./share-ui";
import type { View } from "./use-plan";

/** Bottom card on a locked plan: when, votes/shortlist, place & directions, drive times, and share. */
export function LockedCard({
  plan,
  winner,
  myId,
  planUrl,
  onShowShortlist,
  onUnlock,
}: {
  plan: View;
  winner: ShortlistPlace | null;
  myId: string;
  planUrl: string;
  onShowShortlist?: () => void;
  /** Creator only, before the deadline. */
  onUnlock?: () => void;
}) {
  const { status, trigger } = useCopyFeedback();
  if (!winner) {
    return (
      <div className="rounded-[28px] bg-sheet p-5 text-center text-[15px] font-semibold text-muted shadow-[0_-12px_40px_rgba(90,25,5,0.25)]">
        Voting closed without any places found.
        {onUnlock && <UnlockButton onClick={onUnlock} />}
      </div>
    );
  }
  const votes = plan.votes[winner.placeId]?.length ?? 0;
  const rows = driveRows(winner, plan.people, myId, maxTravel([winner]));
  const fair = fairnessLine(winner, plan.people, plan.mealAt);
  const text = winnerText(plan, winner, planUrl);
  const group = plan.whatsappGroup;
  const hasMeta = winner.rating != null || (winner.priceLevel != null && winner.priceLevel > 0);
  const votesText = `${votes} of ${plan.people.length} ${plan.people.length === 1 ? "vote" : "votes"}`;

  return (
    <div className="flex flex-col gap-3 rounded-[28px] bg-sheet p-4 text-ink shadow-[0_-12px_40px_rgba(90,25,5,0.25)]">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-[15px] font-extrabold">{formatMealTime(plan.mealAt)}</p>
        {onShowShortlist ? (
          <button
            type="button"
            onClick={onShowShortlist}
            aria-label={`See full shortlist, ${votesText}`}
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-card px-3 text-[12px] font-bold text-muted transition hover:text-ink active:scale-95"
          >
            <span>{votesText}</span>
            <ChevronRight size={14} className="opacity-70" />
          </button>
        ) : (
          <span className="shrink-0 rounded-full bg-card px-3 py-1.5 text-[12px] font-bold text-muted">{votesText}</span>
        )}
      </div>

      <div className="flex items-center gap-3 rounded-[18px] bg-card p-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-[13px] text-muted">
          {hasMeta && (
            <p className="flex items-center gap-1">
              {winner.rating != null && (
                <>
                  <Star size={13} className="shrink-0 text-brand-teh" />
                  <span className="font-bold text-ink">{winner.rating.toFixed(1)}</span>
                  <span>({winner.reviews.toLocaleString()})</span>
                </>
              )}
              {winner.priceLevel != null && winner.priceLevel > 0 && <span>· {"$".repeat(winner.priceLevel)}</span>}
            </p>
          )}
          {winner.area && <p className="line-clamp-2 leading-snug text-ink/85">{winner.area}</p>}
        </div>
        <a
          href={winner.mapsUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="Open directions in Google Maps"
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[14px] bg-inverse px-3 text-[13px] font-bold text-inverse-ink transition active:scale-95"
        >
          <Send size={15} className="shrink-0" />
          <span>Directions</span>
        </a>
      </div>

      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        {rows.map((r) => (
          <li key={r.personId} className="flex items-center gap-2 text-[13px]">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
            <span className="min-w-0 flex-1 truncate font-semibold">{r.label}</span>
            <span className={r.longest ? "font-extrabold text-hot" : "font-semibold text-muted"}>{r.text}</span>
          </li>
        ))}
      </ul>
      {fair && <p className="text-[13px] font-bold text-ok">{fair}</p>}

      {group ? (
        <div className="flex items-stretch gap-2">
          <a
            href={group.url}
            target="_blank"
            rel="noreferrer"
            onClick={() => trigger(text)}
            className={buttonClass("brand", "md", "min-w-0 flex-1 px-4")}
          >
            {status === "copied" ? <Check size={18} className="shrink-0" /> : <Chat size={18} className="shrink-0" />}
            <span className="truncate">{status === "copied" ? "Copied! Paste" : winnerShareLabel(group)}</span>
          </a>
          <a
            href={whatsappUrl(text)}
            target="_blank"
            rel="noreferrer"
            aria-label="Share to another chat"
            title="Share to another chat"
            className={buttonClass("secondary", "md", "size-12 shrink-0 px-0")}
          >
            <Share size={18} />
          </a>
        </div>
      ) : (
        <a href={whatsappUrl(text)} target="_blank" rel="noreferrer" className={buttonClass("brand", "md", "w-full px-4")}>
          <Chat size={18} className="shrink-0" />
          <span>Share to group</span>
        </a>
      )}
      {group && status !== "idle" && (
        <p role="status" className={`text-center text-[12px] font-semibold ${status === "copied" ? "text-ok" : "text-danger"}`}>
          {status === "copied"
            ? `Message copied — paste in ${group.name ?? "WhatsApp"}`
            : "Could not copy — tap the share icon to pick a chat"}
        </p>
      )}
      {onUnlock && <UnlockButton onClick={onUnlock} />}
    </div>
  );
}

function UnlockButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-h-10 w-full text-[13px] font-bold text-muted underline-offset-4 hover:text-ink hover:underline">
      Unlock to change people
    </button>
  );
}
