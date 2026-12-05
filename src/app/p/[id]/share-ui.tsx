"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Chat, Check, ChevronRight, Close, Share } from "@/components/icons";
import { Sheet, buttonClass } from "@/components/ui";
import { copyText, whatsappUrl } from "@/lib/client";
import { planShareTitle, type WhatsAppGroup } from "@/lib/whatsapp-group";

export type CopyStatus = "idle" | "copied" | "failed";

/** Copies text inside a click handler and exposes transient feedback for ~4 s. */
export function useCopyFeedback(ms = 4000) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const trigger = useCallback(
    (text: string) => {
      if (timer.current) clearTimeout(timer.current);
      void copyText(text).then((ok) => {
        setStatus(ok ? "copied" : "failed");
        timer.current = setTimeout(() => setStatus("idle"), ms);
      });
    },
    [ms],
  );

  return { status, trigger };
}

/** Gathering-stage share card: copies & opens the default group when configured, keeping "another chat" open. */
export function SharePlanCard({
  group,
  text,
  onDismiss,
}: {
  group: WhatsAppGroup | null;
  text: string;
  onDismiss: () => void;
}) {
  const { status, trigger } = useCopyFeedback();

  if (!group) {
    return (
      <div className="flex items-center gap-1 rounded-[20px] bg-brand-gradient text-santan shadow-brand">
        <a href={whatsappUrl(text)} target="_blank" rel="noreferrer" className="flex min-h-14 flex-1 items-center gap-3 py-2 pl-4">
          <Chat size={22} className="shrink-0" />
          <span className="flex min-w-0 flex-col">
            <span className="text-[16px] font-extrabold">{planShareTitle(null)}</span>
            <span className="text-[12px] font-semibold opacity-90">Everyone adds where they&apos;re coming from</span>
          </span>
        </a>
        <button type="button" aria-label="Dismiss" onClick={onDismiss} className="flex size-11 shrink-0 items-center justify-center">
          <Close size={18} />
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[20px] bg-brand-gradient text-santan shadow-brand">
      <div className="flex items-center gap-1">
        <a
          href={group.url}
          target="_blank"
          rel="noreferrer"
          onClick={() => trigger(text)}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5 pl-4"
        >
          {status === "copied" ? <Check size={22} className="shrink-0" /> : <Chat size={22} className="shrink-0" />}
          <span className="flex min-w-0 flex-col">
            <span className="text-[16px] leading-snug font-extrabold">{planShareTitle(group)}</span>
            <span className="text-[12px] font-semibold opacity-90">
              {status === "copied"
                ? `Invite copied — paste in ${group.name ?? "WhatsApp"}`
                : status === "failed"
                  ? "Could not copy — try another chat below"
                  : "Copies invite & opens WhatsApp — just paste"}
            </span>
          </span>
        </a>
        <button type="button" aria-label="Dismiss" onClick={onDismiss} className="flex size-11 shrink-0 items-center justify-center">
          <Close size={18} />
        </button>
      </div>
      <a
        href={whatsappUrl(text)}
        target="_blank"
        rel="noreferrer"
        className="flex min-h-11 items-center justify-between border-t border-santan/20 px-4 text-[13px] font-bold text-santan/95 transition hover:bg-santan/10 active:bg-santan/15"
      >
        <span>Or share to another chat</span>
        <ChevronRight size={16} className="shrink-0 opacity-90" />
      </a>
    </div>
  );
}

/** Share sheet opened from the top-right header share icon when a default WhatsApp group is configured. */
export function ShareSheet({
  open,
  onClose,
  group,
  text,
}: {
  open: boolean;
  onClose: () => void;
  group: WhatsAppGroup;
  text: string;
}) {
  const { status, trigger } = useCopyFeedback();

  return (
    <Sheet open={open} onClose={onClose} title="Share plan">
      <div className="flex flex-col gap-2.5">
        <a
          href={group.url}
          target="_blank"
          rel="noreferrer"
          onClick={() => trigger(text)}
          className={buttonClass("brand", "lg", "w-full justify-start px-4 py-3 text-left")}
        >
          {status === "copied" ? <Check size={20} className="shrink-0" /> : <Chat size={20} className="shrink-0" />}
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[16px] leading-snug font-extrabold">{planShareTitle(group)}</span>
            <span className="text-[12px] font-semibold opacity-90">
              {status === "copied"
                ? `Invite copied — paste in ${group.name ?? "WhatsApp"}`
                : status === "failed"
                  ? "Could not copy — try another chat below"
                  : "Copies invite & opens WhatsApp — just paste"}
            </span>
          </span>
        </a>
        <a
          href={whatsappUrl(text)}
          target="_blank"
          rel="noreferrer"
          onClick={onClose}
          className={buttonClass("secondary", "md", "w-full justify-between px-4")}
        >
          <span className="inline-flex items-center gap-2">
            <Share size={18} className="shrink-0" />
            <span>Share to another chat</span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-muted" />
        </a>
      </div>
    </Sheet>
  );
}
