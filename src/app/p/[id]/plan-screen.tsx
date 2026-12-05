"use client";

import { APIProvider } from "@vis.gl/react-google-maps";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LocationSheet, type LocationInput } from "@/components/location-sheet";
import { PlaceCard } from "@/components/place-card";
import { PlanMap } from "@/components/plan-map";
import { Button, Card, ErrorText } from "@/components/ui";
import { BROWSER_KEY, api, whatsappUrl } from "@/lib/client";
import { pickWinner } from "@/lib/fairness";
import { MEALS, cuisineLabel, formatMealTime } from "@/lib/meals";
import type { PlanView } from "@/lib/types";

type View = PlanView & { rev: number; voterNames: Record<string, string> };

const MAX_SEARCHES = 5;
const POLL_MS = 5000;

function usePlan(id: string) {
  const [plan, setPlan] = useState<View | null>(null);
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
        setPlan(d);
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

  return { plan, error, reload: () => load(true) };
}

export function PlanScreen() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const isNew = useSearchParams().get("new") === "1";
  const { plan, error, reload } = usePlan(id);
  const [sheet, setSheet] = useState<null | "self" | "other">(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  async function act(label: string, fn: () => Promise<unknown>) {
    setBusy(label);
    setActionError("");
    try {
      await fn();
      await reload();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (!plan) {
    return (
      <main className="flex flex-col gap-4 pt-10 text-center">
        {error ? (
          <>
            <p className="text-danger">{error}</p>
            <Link href="/" className="text-accent underline">
              Back to plans
            </Link>
          </>
        ) : (
          <p className="text-muted">Loading plan…</p>
        )}
      </main>
    );
  }

  const meal = MEALS.find((m) => m.key === plan.meal)!;
  const when = formatMealTime(plan.mealAt);
  const planUrl = typeof window !== "undefined" ? `${window.location.origin}/p/${plan.id}` : "";
  const myId = plan.you.deviceId;
  const me = plan.people.find((p) => p.id === myId);
  const isOpen = plan.status === "open";
  const winnerId = plan.lockedPlaceId;
  const winner = plan.shortlist.find((p) => p.placeId === winnerId) ?? null;
  const leaderId = pickWinner(
    plan.shortlist.map((p) => p.placeId),
    plan.votes,
  );
  const leader = plan.shortlist.find((p) => p.placeId === leaderId);
  const searchesLeft = MAX_SEARCHES - plan.searchCount;
  const canAddOthers = plan.you.isCreator && isOpen;
  // People who joined (or moved) after the last search have no drive times yet.
  const notSearched = plan.shortlist.length
    ? plan.people.filter((p) => !(p.id in (plan.shortlist[0]?.travel ?? {})))
    : [];

  const inviteText = [
    `📍 Where should we eat?`,
    `*${meal.label} · ${when}*`,
    `${plan.kind === "cafe" ? "Cafe" : "Restaurant"}${plan.cuisine !== "any" ? ` · ${cuisineLabel(plan.cuisine)}` : ""}`,
    ``,
    `Add where you're coming from and vote:`,
    planUrl,
  ].join("\n");

  const winnerText = winner
    ? [
        `✅ *${meal.label} · ${when}*`,
        `🍽️ *${winner.name}*${winner.rating != null ? ` ★${winner.rating.toFixed(1)} (${winner.reviews.toLocaleString()})` : ""}`,
        winner.area ? `📍 ${winner.area}` : "",
        winner.mapsUrl,
        ``,
        `Plan: ${planUrl}`,
      ]
        .filter((l, i, a) => l !== "" || a[i - 1] !== "")
        .join("\n")
    : "";

  async function addPerson(v: LocationInput, self: boolean) {
    await api(`/api/plans/${plan!.id}/people`, {
      method: "POST",
      json: { self, name: v.name, label: v.label, lat: v.loc.lat, lng: v.loc.lng },
    });
    await reload();
  }

  const body = (
    <main className="flex flex-col gap-5">
      <header className="flex items-start gap-2">
        <Link href="/" className="-ml-2 min-h-10 px-2 py-1 text-2xl" aria-label="Back">
          ‹
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold leading-tight">
            {meal.emoji} {meal.label} · {when}
          </h1>
          <p className="text-sm text-muted">
            {plan.kind === "cafe" ? "Cafe" : "Restaurant"}
            {plan.cuisine !== "any" ? ` · ${cuisineLabel(plan.cuisine)}` : ""}
            {plan.kind === "restaurant" && (plan.includeNonHalal ? " · incl. non-halal" : " · halal-leaning")} · by{" "}
            {plan.createdByName}
          </p>
          {isOpen && (
            <p className="mt-1 text-xs text-muted">Voting closes {formatMealTime(plan.deadline)}</p>
          )}
        </div>
      </header>

      {winner && (
        <Card className="border-accent bg-win">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Locked in</p>
          <h2 className="mt-1 text-xl font-bold">{winner.name}</h2>
          <p className="text-sm text-muted">{winner.area}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a
              href={whatsappUrl(winnerText)}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-12 items-center justify-center rounded-2xl bg-[#25D366] font-semibold text-white"
            >
              Share to WhatsApp
            </a>
            <a
              href={winner.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-12 items-center justify-center rounded-2xl border border-line bg-card font-medium"
            >
              Directions ↗
            </a>
          </div>
        </Card>
      )}
      {!isOpen && !winner && <Card className="text-muted">Voting closed without any places found.</Card>}

      {isOpen && (
        <a
          href={whatsappUrl(inviteText)}
          target="_blank"
          rel="noreferrer"
          className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl font-semibold ${
            isNew ? "bg-[#25D366] text-white" : "border border-line bg-card"
          }`}
        >
          {isNew ? "Share this plan to the group chat" : "Share plan link to WhatsApp"}
        </a>
      )}

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            Who&apos;s coming ({plan.people.length})
          </h2>
        </div>
        {plan.people.length === 0 && <p className="text-sm text-muted">Nobody yet. Add yourself first.</p>}
        <ul className="flex flex-col gap-1.5">
          {plan.people.map((p) => {
            const canRemove = isOpen && (p.id === myId || p.addedBy === myId || plan.you.isCreator);
            return (
              <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <span className="font-medium">{p.id === myId ? `${p.name} (you)` : p.name}</span>
                  {p.label && <span className="block truncate text-xs text-muted">from {p.label}</span>}
                </div>
                {canRemove && (
                  <button
                    className="min-h-10 px-2 text-sm text-muted"
                    aria-label={`Remove ${p.name}`}
                    onClick={() =>
                      confirm(`Remove ${p.name}?`) &&
                      act("remove", () => api(`/api/plans/${plan.id}/people/${p.id}`, { method: "DELETE" }))
                    }
                  >
                    ✕
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {isOpen && (
          <div className={`grid gap-2 ${canAddOthers ? "grid-cols-2" : "grid-cols-1"}`}>
            <Button variant={me ? "secondary" : "primary"} onClick={() => setSheet("self")}>
              {me ? "Move my spot" : "Add me"}
            </Button>
            {canAddOthers && (
              <Button variant="secondary" onClick={() => setSheet("other")}>
                + Add someone
              </Button>
            )}
          </div>
        )}
      </section>

      {BROWSER_KEY && (plan.people.length > 0 || plan.shortlist.length > 0) && (
        <PlanMap people={plan.people} places={plan.shortlist} winnerId={winnerId} myId={myId} />
      )}

      {isOpen && (
        <section className="flex flex-col gap-1">
          <Button
            onClick={() => act("search", () => api(`/api/plans/${plan.id}/search`, { method: "POST" }))}
            disabled={busy !== null || plan.people.length === 0 || searchesLeft <= 0}
            className="min-h-14 text-lg"
          >
            {busy === "search"
              ? "Finding fair spots…"
              : plan.shortlist.length
                ? `Search again (${searchesLeft} left)`
                : "Find places"}
          </Button>
          {notSearched.length > 0 && searchesLeft > 0 && (
            <p className="rounded-2xl bg-warn/15 px-3 py-2 text-center text-sm text-warn">
              {notSearched.map((p) => (p.id === myId ? "You" : p.name)).join(", ")}{" "}
              {notSearched.length === 1 && notSearched[0].id !== myId ? "isn't" : "aren't"} in the results yet. Search
              again to include them.
            </p>
          )}
          {plan.shortlist.length > 0 && (
            <p className="text-center text-xs text-muted">
              Votes on places that drop off a new search are cleared.
            </p>
          )}
        </section>
      )}

      <ErrorText>{actionError}</ErrorText>
      {plan.searchNote && <p className="text-sm text-warn">{plan.searchNote}</p>}

      {plan.shortlist.length > 0 && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
              {winner ? "Shortlist" : "Fairest spots"}
            </h2>
            <p className="text-xs text-muted">
              Ranked by the longest drive anyone has (highlighted)
              {plan.shortlist[0]?.estimated ? ", estimated." : ", with traffic at meal time."}
            </p>
          </div>
          {plan.shortlist.map((p, i) => (
            <PlaceCard
              key={p.placeId}
              place={p}
              rank={i + 1}
              people={plan.people}
              myId={myId}
              voters={plan.votes[p.placeId] ?? []}
              voterNames={plan.voterNames}
              mealAt={plan.mealAt}
              canVote={isOpen}
              winner={p.placeId === winnerId}
              onVote={(on) => act("vote", () => api(`/api/plans/${plan.id}/vote`, { method: "POST", json: { placeId: p.placeId, on } }))}
            />
          ))}
        </section>
      )}

      {isOpen && plan.you.isCreator && plan.shortlist.length > 0 && (
        <Card className="flex flex-col gap-2">
          <p className="text-sm">
            Leading: <span className="font-semibold">{leader?.name}</span>{" "}
            <span className="text-muted">({plan.votes[leaderId ?? ""]?.length ?? 0} 👍)</span>
          </p>
          <Button
            onClick={() =>
              confirm(`Lock in ${leader?.name}? Voting will close.`) &&
              act("lock", () => api(`/api/plans/${plan.id}/lock`, { method: "POST" }))
            }
            disabled={busy !== null}
          >
            {busy === "lock" ? "Locking…" : "Lock it in"}
          </Button>
        </Card>
      )}
      {isOpen && !plan.you.isCreator && plan.shortlist.length > 0 && (
        <p className="text-center text-xs text-muted">
          {plan.createdByName} locks it in, or it auto-locks at {formatMealTime(plan.deadline)}.
        </p>
      )}

      {plan.you.isCreator && (
        <button
          className="min-h-10 self-center text-sm text-danger"
          onClick={async () => {
            if (!confirm("Delete this plan for everyone?")) return;
            try {
              await api(`/api/plans/${plan.id}`, { method: "DELETE" });
              router.replace("/");
            } catch (e) {
              setActionError((e as Error).message);
            }
          }}
        >
          Delete plan
        </button>
      )}

      <LocationSheet
        open={sheet !== null}
        forOther={sheet === "other"}
        onClose={() => setSheet(null)}
        onSubmit={(v) => addPerson(v, sheet !== "other")}
      />
    </main>
  );

  return BROWSER_KEY ? (
    <APIProvider apiKey={BROWSER_KEY} region="MY" language="en">
      {body}
    </APIProvider>
  ) : (
    body
  );
}
