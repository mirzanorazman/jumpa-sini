"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Back, MealIcon, Share } from "@/components/icons";
import { LocationSheet, type LocationInput } from "@/components/location-sheet";
import { MapStage, MapsProvider, type StagePin } from "@/components/map-stage";
import { PlaceDetailSheet } from "@/components/place-detail-sheet";
import { PlaceRail, type ScrollRequest } from "@/components/place-rail";
import { PersonPin, PlacePin } from "@/components/pins";
import { MidpointRing, RouteLines, SearchAnimation } from "@/components/routes";
import { StaticMapBackdrop } from "@/components/static-map";
import { ThemeToggle } from "@/components/theme";
import { Button, ConfirmSheet, ErrorText, Pill, Sheet } from "@/components/ui";
import { nearestArea } from "@/lib/areas";
import { api, whatsappUrl } from "@/lib/client";
import { pickWinner } from "@/lib/fairness";
import { centroid } from "@/lib/geo";
import { formatMealTime, mealLabel } from "@/lib/meals";
import { inviteText } from "@/lib/share-text";
import { personColor, remainingDelay, resolveSelected, type Projector } from "@/lib/stage";
import type { LatLng, Person } from "@/lib/types";
import { toggleVote } from "@/lib/votes";
import { PeoplePanel, notInResults } from "./people-panel";
import { SearchCard } from "./search-card";
import { EditPlanSheet } from "./edit-plan-sheet";
import { LockedCard } from "./locked-card";
import { SharePlanCard, ShareSheet } from "./share-ui";
import { usePlan, type View } from "./use-plan";

export type Phase = "gathering" | "searching" | "results" | "locked";

const KM_PER_DEG = 111.32;
const STEP_2_MS = 1200;
const FADE_MS = 300;

type SearchState = { step: 1 | 2 | 3; done: boolean; leaving: boolean };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tracks an element's height, for keeping map content above the bottom UI. */
function useHeight(): [number, (el: HTMLElement | null) => void] {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [h, setH] = useState(0);
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setH(Math.round(e.borderBoxSize?.[0]?.blockSize ?? e.contentRect.height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [h, setEl];
}

/** true until `iso` passes; flips once by itself while the page stays open. */
function useBefore(iso: string): boolean {
  const at = new Date(iso).getTime();
  const [before, setBefore] = useState(() => Date.now() < at);
  useEffect(() => {
    const left = at - Date.now();
    if (left <= 0) return; // the initial state already says false
    // setTimeout overflows past ~24.8 days; a plan's deadline is never that far out.
    const t = setTimeout(() => setBefore(false), Math.min(left, 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [at]);
  return before;
}

/** Pixel radius of ~3 km around a point at the current projection. */
function ringRadius(project: Projector, c: LatLng) {
  const at = project(c);
  const edge = project({ lat: c.lat, lng: c.lng + 3 / (KM_PER_DEG * Math.cos((c.lat * Math.PI) / 180)) });
  return { at, r: Math.abs(edge.x - at.x) };
}

export function PlanScreen() {
  const { id } = useParams<{ id: string }>();
  const { plan, error, reload, setPlan } = usePlan(id);
  return (
    <MapsProvider>
      {plan ? (
        <PlanBody plan={plan} reload={reload} setPlan={setPlan} />
      ) : (
        <>
          <StaticMapBackdrop dim />
          <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-3 px-6">
            {error ? (
              <div className="flex w-full flex-col items-center gap-3 rounded-[24px] bg-sheet p-5 text-center">
                <p className="font-semibold text-danger">{error}</p>
                <Link href="/" className="font-bold text-hot underline underline-offset-4">
                  Back to plans
                </Link>
              </div>
            ) : (
              <Pill className="font-semibold">Loading plan…</Pill>
            )}
          </main>
        </>
      )}
    </MapsProvider>
  );
}

function PlanBody({ plan, reload, setPlan }: { plan: View; reload: () => Promise<void>; setPlan: (v: View) => void }) {
  const router = useRouter();
  const isNew = useSearchParams().get("new") === "1";
  const [sheet, setSheet] = useState<null | "self" | "other">(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [removing, setRemoving] = useState<Person | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [locking, setLocking] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [shareCardOpen, setShareCardOpen] = useState(isNew);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [search, setSearch] = useState<SearchState | null>(null);
  const [selectedRaw, setSelectedRaw] = useState<string | null>(null);
  const [scrollReq, setScrollReq] = useState<ScrollRequest>(null);
  const [drawNonce, setDrawNonce] = useState(0);
  const [seenCount, setSeenCount] = useState(plan.shortlist.length);
  const [shortlistOpen, setShortlistOpen] = useState(false);
  const [dropDone, setDropDone] = useState(false);
  const [bottomH, bottomRef] = useHeight();
  const [headlineH, headlineRef] = useHeight();

  // Someone else's search filled the shortlist while we watched: replay the route draw-in once.
  if (seenCount !== plan.shortlist.length) {
    setSeenCount(plan.shortlist.length);
    if (seenCount === 0) setDrawNonce((n) => n + 1);
  }

  const myId = plan.you.deviceId;
  const isOpen = plan.status === "open";
  const searching = search !== null;
  const phase: Phase = searching ? "searching" : plan.status === "locked" ? "locked" : plan.shortlist.length ? "results" : "gathering";
  const showResults = phase === "results";
  const locked = phase === "locked";
  const winner = plan.shortlist.find((p) => p.placeId === plan.lockedPlaceId) ?? null;
  const planUrl = typeof window !== "undefined" ? `${window.location.origin}/p/${plan.id}` : "";
  const title = `${mealLabel(plan.meal)} · ${formatMealTime(plan.mealAt)}`;
  const selectedId = resolveSelected(plan.shortlist, selectedRaw);
  const selected = plan.shortlist.find((p) => p.placeId === selectedId) ?? null;
  const leaderId = pickWinner(
    plan.shortlist.map((p) => p.placeId),
    plan.votes,
  );
  const leader = plan.shortlist.find((p) => p.placeId === leaderId) ?? null;
  const leaderVotes = plan.votes[leaderId ?? ""]?.length ?? 0;
  const missing = notInResults(plan);
  const beforeDeadline = useBefore(plan.deadline);
  const canUnlock = locked && plan.you.isCreator && beforeDeadline;

  async function act(label: string, fn: () => Promise<unknown>) {
    setBusy(label);
    setActionError("");
    try {
      await fn();
      await reload();
      return true;
    } catch (e) {
      setActionError((e as Error).message);
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function addPerson(v: LocationInput, self: boolean) {
    await api(`/api/plans/${plan.id}/people`, {
      method: "POST",
      json: { self, name: v.name, label: v.label, lat: v.loc.lat, lng: v.loc.lng },
    });
    await reload();
  }

  /** Runs the search behind the path-finding animation: at least 1.6 s on screen, then a 300 ms fade to results. */
  async function runSearch() {
    const startedAt = Date.now();
    setPeopleOpen(false);
    setActionError("");
    setBusy("search");
    setSearch({ step: 2, done: false, leaving: false });
    const tick = setTimeout(() => setSearch((s) => s && { ...s, step: 3 }), STEP_2_MS);
    try {
      await api(`/api/plans/${plan.id}/search`, { method: "POST" });
      clearTimeout(tick);
      setSearch((s) => s && { ...s, step: 3, done: true });
      await sleep(remainingDelay(startedAt, Date.now()));
      await reload();
      setSelectedRaw(null);
      setSearch((s) => s && { ...s, leaving: true });
      await sleep(FADE_MS);
    } catch (e) {
      clearTimeout(tick);
      setActionError((e as Error).message);
    } finally {
      setSearch(null);
      setBusy(null);
    }
  }

  /** Optimistic: flip the vote now, roll back if the server says no. */
  async function vote(placeId: string, on: boolean) {
    const prev = plan;
    setActionError("");
    setPlan({ ...plan, votes: toggleVote(plan.votes, placeId, myId, on) });
    try {
      await api(`/api/plans/${plan.id}/vote`, { method: "POST", json: { placeId, on } });
      await reload();
    } catch (e) {
      setPlan(prev);
      setActionError((e as Error).message);
    }
  }

  function selectFromMap(id: string) {
    setSelectedRaw(id);
    setScrollReq((r) => ({ id, n: (r?.n ?? 0) + 1 }));
  }

  async function confirmRemove() {
    const p = removing;
    if (!p) return;
    await act("remove", () => api(`/api/plans/${plan.id}/people/${p.id}`, { method: "DELETE" }));
    setRemoving(null);
  }

  async function confirmLock() {
    await act("lock", () => api(`/api/plans/${plan.id}/lock`, { method: "POST" }));
    setLocking(false);
  }

  async function confirmUnlock() {
    await act("unlock", () => api(`/api/plans/${plan.id}/unlock`, { method: "POST" }));
    setUnlocking(false);
  }

  async function confirmDelete() {
    setBusy("delete");
    setActionError("");
    try {
      await api(`/api/plans/${plan.id}`, { method: "DELETE" });
      router.replace("/");
    } catch (e) {
      setActionError((e as Error).message);
      setBusy(null);
      setDeleting(false);
    }
  }

  // ---- Map content ----
  const personPins: StagePin[] = plan.people.map((p, i) => ({
    id: `person-${p.id}`,
    loc: p.loc,
    anchor: "center",
    z: 2,
    label: p.id === myId ? "You" : p.name,
    node: <PersonPin name={p.name} label={p.label} color={personColor(i)} you={p.id === myId} />,
  }));
  const placePins: StagePin[] = showResults
    ? plan.shortlist.map((p, i) => ({
        id: `place-${p.placeId}`,
        loc: p.loc,
        anchor: "bottom",
        z: p.placeId === selectedId ? 4 : 3,
        label: `${i + 1}. ${p.name}`,
        onClick: () => selectFromMap(p.placeId),
        node: <PlacePin rank={i + 1} selected={p.placeId === selectedId} />,
      }))
    : [];
  if (locked && winner) {
    placePins.push({
      id: `place-${winner.placeId}`,
      loc: winner.loc,
      anchor: "bottom",
      z: 4,
      label: winner.name,
      // The drop plays once per page load: once it ends, the class goes and polls can't replay it.
      node: (
        <div className={dropDone ? "" : "js-drop"} onAnimationEnd={() => setDropDone(true)}>
          <PlacePin rank={1} selected={false} winner />
        </div>
      ),
    });
  }
  const peopleLocs = plan.people.map((p) => p.loc);
  const mid = peopleLocs.length ? centroid(peopleLocs) : null;
  const fitTo = showResults
    ? [...peopleLocs, ...plan.shortlist.map((p) => p.loc)]
    : locked && winner
      ? [...peopleLocs, winner.loc]
      : peopleLocs;

  let overlay: ((project: Projector) => ReactNode) | undefined;
  if (searching && mid) {
    overlay = (project) => (
      <SearchAnimation
        people={plan.people.map((p, i) => ({ id: p.id, at: project(p.loc), color: personColor(i) }))}
        center={project(mid)}
        seed={plan.id}
      />
    );
  } else if (locked && winner) {
    overlay = (project) => (
      <RouteLines
        drawKey={`locked-${winner.placeId}`}
        stagger={100}
        duration={1100}
        routes={plan.people.map((p, i) => ({ from: project(p.loc), to: project(winner.loc), color: personColor(i) }))}
      />
    );
  } else if (showResults && selected) {
    overlay = (project) => (
      <RouteLines
        drawKey={`${selected.placeId}-${drawNonce}`}
        routes={plan.people.map((p, i) => ({ from: project(p.loc), to: project(selected.loc), color: personColor(i) }))}
      />
    );
  } else if (mid) {
    overlay = (project) => {
      const { at, r } = ringRadius(project, mid);
      return <MidpointRing at={at} r={r} dot={plan.people.length > 1} />;
    };
  }

  const peopleButton = (showResults || locked) && !searching && (
    <button
      type="button"
      onClick={() => setPeopleOpen(true)}
      aria-label={`People & search, ${plan.people.length} people`}
      className="flex h-11 shrink-0 items-center gap-1 rounded-full bg-pill pr-3 pl-2 shadow-pill"
    >
      <span className="flex">
        {plan.people.slice(0, 3).map((p, i) => (
          <span
            key={p.id}
            className="-ml-1 size-5 rounded-full border-2 border-pill first:ml-0"
            style={{ background: personColor(i) }}
          />
        ))}
      </span>
      <span className="text-[13px] font-bold">{plan.people.length}</span>
    </button>
  );

  // Actions from the People & search sheet close it first, so only one dialog is ever open.
  const panelProps = {
    plan,
    myId,
    busy,
    error: actionError,
    onAddSelf: () => (setPeopleOpen(false), setSheet("self")),
    onAddOther: () => (setPeopleOpen(false), setSheet("other")),
    onRemove: (p: Person) => (setPeopleOpen(false), setRemoving(p)),
    onSearch: runSearch,
    onDelete: () => (setPeopleOpen(false), setDeleting(true)),
    onEditPlan: () => (setPeopleOpen(false), setEditing(true)),
  };

  return (
    <div data-phase={phase}>
      <MapStage
        pins={[...personPins, ...placePins]}
        overlay={overlay}
        interactive={!searching}
        darkOverlay={searching}
        hero={locked}
        fadingOut={search?.leaving}
        padBottom={bottomH}
        padTop={locked && winner ? 72 + headlineH + 40 : undefined}
        fitTo={fitTo}
        focus={showResults ? selected?.loc : null}
      />

      <header className="fixed inset-x-0 top-0 z-20 mx-auto flex w-full max-w-md items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),16px)]">
        {!searching && (
          <Link href="/" aria-label="Back to plans" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-pill text-ink shadow-pill">
            <Back size={20} />
          </Link>
        )}
        <Pill className="min-w-0 flex-1">
          <MealIcon meal={plan.meal} size={20} className="shrink-0 text-hot" />
          <span className="truncate text-[15px] font-bold">{title}</span>
        </Pill>
        {peopleButton}
        {isOpen && !searching && (
          plan.whatsappGroup ? (
            <button
              type="button"
              onClick={() => setShareSheetOpen(true)}
              aria-label="Share plan"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-inverse text-inverse-ink shadow-pill"
            >
              <Share size={20} />
            </button>
          ) : (
            <a
              href={whatsappUrl(inviteText(plan, planUrl))}
              target="_blank"
              rel="noreferrer"
              aria-label="Share plan to WhatsApp"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-inverse text-inverse-ink shadow-pill"
            >
              <Share size={20} />
            </a>
          )
        )}
      </header>

      {search && (
        <SearchCard
          people={plan.people.length}
          kind={plan.kind}
          mealAt={plan.mealAt}
          midLabel={mid ? nearestArea(mid) : "KL"}
          step={search.step}
          done={search.done}
          leaving={search.leaving}
        />
      )}

      {locked && (
        <>
          {winner && (
            <div
              ref={headlineRef}
              className="pointer-events-none fixed inset-x-0 top-[calc(max(env(safe-area-inset-top),16px)+64px)] z-10 mx-auto w-full max-w-md px-5 text-santan">
              <p className="text-[12px] font-extrabold tracking-[0.14em] uppercase opacity-95">Dah lock! Jumpa sini</p>
              <h1 className="mt-1 font-display text-[40px] leading-[0.95] font-extrabold tracking-[-0.03em] [text-shadow:0_2px_16px_rgba(90,25,5,0.35)]">
                {winner.name}
              </h1>
            </div>
          )}
          <section ref={bottomRef} className="js-fade-in fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-md px-3 pb-[max(env(safe-area-inset-bottom),12px)]">
            <LockedCard
              plan={plan}
              winner={winner}
              myId={myId}
              planUrl={planUrl}
              onShowShortlist={
                plan.shortlist.length
                  ? () => {
                      if (winner) setScrollReq((r) => ({ id: winner.placeId, n: (r?.n ?? 0) + 1 }));
                      setShortlistOpen(true);
                    }
                  : undefined
              }
              onUnlock={canUnlock ? () => setUnlocking(true) : undefined}
            />
            {actionError && (
              <div className="mt-2 rounded-2xl bg-sheet px-3 py-2">
                <ErrorText>{actionError}</ErrorText>
              </div>
            )}
          </section>
        </>
      )}

      {!searching && !showResults && !locked && (
        <section
          ref={bottomRef}
          className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-h-[60dvh] w-full max-w-md flex-col gap-3.5 overflow-y-auto overscroll-contain rounded-t-[30px] bg-sheet px-4 pt-2.5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_-12px_40px_rgba(90,25,5,0.18)]"
        >
          <div className="mx-auto h-[5px] w-10 shrink-0 rounded-full bg-line" />
          {isOpen && shareCardOpen && (
            <SharePlanCard
              group={plan.whatsappGroup}
              text={inviteText(plan, planUrl)}
              onDismiss={() => setShareCardOpen(false)}
            />
          )}
          <PeoplePanel {...panelProps} showTitle />
        </section>
      )}

      {!searching && showResults && (
        <section ref={bottomRef} className="js-fade-in fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-md">
          <div className="pointer-events-none h-10 bg-gradient-to-b from-transparent to-bg" />
          <div className="flex flex-col gap-2.5 bg-bg pb-[max(env(safe-area-inset-bottom),14px)]">
            <div className="flex items-end justify-between gap-2 px-4">
              <div className="min-w-0">
                <h2 className="font-display text-[24px] leading-tight font-extrabold tracking-tight">
                  {plan.shortlist.length} fair spots
                </h2>
                <p className="text-[12px] text-muted">
                  Ranked by longest drive · {plan.shortlist[0]?.estimated ? "estimated" : "traffic at meal time"}
                </p>
              </div>
            </div>
            {isOpen && missing.length > 0 && (
              <button
                type="button"
                onClick={() => setPeopleOpen(true)}
                className="mx-4 rounded-2xl bg-warn-soft px-3 py-2 text-left text-[12px] font-semibold text-warn"
              >
                {missing.map((p) => (p.id === myId ? "You" : p.name)).join(", ")}{" "}
                {missing.length === 1 && missing[0].id !== myId ? "isn't" : "aren't"} in the results yet. Search again to include
                them.
              </button>
            )}
            {actionError && (
              <div className="px-4">
                <ErrorText>{actionError}</ErrorText>
              </div>
            )}
            <PlaceRail
              shortlist={plan.shortlist}
              people={plan.people}
              myId={myId}
              votes={plan.votes}
              voterNames={plan.voterNames}
              mealAt={plan.mealAt}
              canVote={isOpen}
              selectedId={selectedId}
              winnerId={plan.lockedPlaceId}
              onSelect={setSelectedRaw}
              onVote={vote}
              onOpen={setDetailId}
              scrollTo={scrollReq}
            />
            {isOpen && plan.you.isCreator && leader && (
              <div className="mx-4 flex items-center gap-3 rounded-[22px] bg-kicap p-3 pl-4 text-santan">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[11px] font-extrabold tracking-[0.12em] text-brand-kuih uppercase">Leading</span>
                  <span className="truncate text-[15px] font-bold">
                    {leader.name} · {leaderVotes} {leaderVotes === 1 ? "vote" : "votes"}
                  </span>
                </div>
                <Button onClick={() => setLocking(true)} disabled={busy !== null} className="shrink-0">
                  Lock it in
                </Button>
              </div>
            )}
            {isOpen && !plan.you.isCreator && (
              <p className="px-4 text-center text-[12px] text-muted">
                {plan.createdByName} locks it in, or it auto-locks at {formatMealTime(plan.deadline)}.
              </p>
            )}
          </div>
        </section>
      )}

      <Sheet open={peopleOpen} onClose={() => setPeopleOpen(false)} title="People & search" headerExtra={<ThemeToggle />}>
        <PeoplePanel {...panelProps} showTitle={false} />
      </Sheet>
      {plan.whatsappGroup && (
        <ShareSheet
          open={shareSheetOpen}
          onClose={() => setShareSheetOpen(false)}
          group={plan.whatsappGroup}
          text={inviteText(plan, planUrl)}
        />
      )}
      <Sheet open={shortlistOpen} onClose={() => setShortlistOpen(false)} title="Shortlist">
        <div className="-mx-4">
          <PlaceRail
            shortlist={plan.shortlist}
            people={plan.people}
            myId={myId}
            votes={plan.votes}
            voterNames={plan.voterNames}
            mealAt={plan.mealAt}
            canVote={false}
            selectedId={selectedId}
            winnerId={plan.lockedPlaceId}
            onSelect={setSelectedRaw}
            onVote={() => {}}
            onOpen={(id) => (setShortlistOpen(false), setDetailId(id))}
            scrollTo={scrollReq}
          />
        </div>
      </Sheet>
      {editing && <EditPlanSheet plan={plan} onClose={() => setEditing(false)} onSaved={reload} />}
      <PlaceDetailSheet
        planId={plan.id}
        place={plan.shortlist.find((p) => p.placeId === detailId) ?? null}
        open={detailId !== null}
        onClose={() => setDetailId(null)}
      />
      <LocationSheet
        open={sheet !== null}
        forOther={sheet === "other"}
        onClose={() => setSheet(null)}
        onSubmit={(v) => addPerson(v, sheet !== "other")}
      />
      <ConfirmSheet
        open={removing !== null}
        title={`Remove ${removing?.name ?? ""}?`}
        body={
          removing?.id === myId
            ? "You come off the map. You can add yourself again later."
            : "They come off the map. They can add themselves again from the plan link."
        }
        confirmLabel={busy === "remove" ? "Removing…" : "Remove"}
        danger
        busy={busy !== null}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />
      <ConfirmSheet
        open={locking}
        title={`Lock in ${leader?.name ?? ""}?`}
        body="Voting will close."
        confirmLabel={busy === "lock" ? "Locking…" : "Lock it in"}
        busy={busy !== null}
        onConfirm={confirmLock}
        onCancel={() => setLocking(false)}
      />
      <ConfirmSheet
        open={unlocking}
        title="Unlock this plan?"
        body="Voting opens again so people can be added and you can search again. Votes so far are kept. If you already shared the result, tell the group it may change."
        confirmLabel={busy === "unlock" ? "Unlocking…" : "Unlock"}
        busy={busy !== null}
        onConfirm={confirmUnlock}
        onCancel={() => setUnlocking(false)}
      />
      <ConfirmSheet
        open={deleting}
        title="Delete this plan for everyone?"
        body="The plan, its people and votes are removed. The link stops working."
        confirmLabel={busy === "delete" ? "Deleting…" : "Delete plan"}
        danger
        busy={busy !== null}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(false)}
      />
    </div>
  );
}
