"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import type { PlanView } from "@/lib/types";
import type { WhatsAppGroup } from "@/lib/whatsapp-group";

export type View = PlanView & { rev: number; voterNames: Record<string, string>; whatsappGroup: WhatsAppGroup | null };

const POLL_MS = 5000;

/** Loads a plan and polls it every 5 s while the tab is visible (v1 behaviour). `setPlan` is for optimistic updates. */
export function usePlan(id: string) {
  const [plan, setPlanState] = useState<View | null>(null);
  const [error, setError] = useState("");
  const planRef = useRef<View | null>(null);

  const load = useCallback(
    async (full = false) => {
      const cur = planRef.current;
      // Past the deadline but still open → ask for the full view so the server auto-locks.
      const overdue = cur && cur.status === "open" && Date.now() > new Date(cur.deadline).getTime();
      const q = cur && !full && !overdue ? `?rev=${cur.rev}` : "";
      try {
        const d = await api<View | { unchanged: true }>(`/api/plans/${id}${q}`);
        if ("unchanged" in d) return;
        planRef.current = d;
        setPlanState(d);
        setError("");
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [id],
  );

  useEffect(() => {
    load(true);
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (!timer) timer = setInterval(() => load(), POLL_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVis = () => {
      if (document.visibilityState === "visible") {
        load();
        start();
      } else stop();
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  const setPlan = useCallback((v: View) => {
    planRef.current = v;
    setPlanState(v);
  }, []);

  return { plan, error, reload: () => load(true), setPlan };
}
