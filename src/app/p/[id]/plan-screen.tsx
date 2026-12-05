"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Back, Chat, Close, MealIcon, Share } from "@/components/icons";
import { LocationSheet, type LocationInput } from "@/components/location-sheet";
import { MapStage, MapsProvider, type StagePin } from "@/components/map-stage";
import { PersonPin } from "@/components/pins";
import { MidpointRing, SearchAnimation } from "@/components/routes";
import { StaticMapBackdrop } from "@/components/static-map";
import { ConfirmSheet, Pill } from "@/components/ui";
import { api, whatsappUrl } from "@/lib/client";
import { centroid } from "@/lib/geo";
import { formatMealTime, mealLabel } from "@/lib/meals";
import { inviteText } from "@/lib/share-text";
import { nearestArea } from "@/lib/areas";
import { personColor, remainingDelay, type Projector } from "@/lib/stage";
import type { LatLng, Person } from "@/lib/types";
import { PeoplePanel } from "./people-panel";
import { SearchCard } from "./search-card";
import { usePlan, type View } from "./use-plan";

export type Phase = "gathering" | "searching" | "results" | "locked";

const KM_PER_DEG = 111.32;
const STEP_2_MS = 1200;
const FADE_MS = 300;

type SearchState = { step: 1 | 2 | 3; done: boolean; leaving: boolean };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tracks an element's height, for keeping map content above the bottom sheet. */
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

/** Pixel radius of ~3 km around a point at the current projection. */
function ringRadius(project: Projector, c: LatLng) {
  const at = project(c);
  const edge = project({
    lat: c.lat,
    lng: c.lng + 3 / (KM_PER_DEG * Math.cos((c.lat * Math.PI) / 180)),
  });
  return { at, r: Math.abs(edge.x - at.x) };
}

export function PlanScreen() {
  const { id } = useParams<{ id: string }>();
  const { plan, error, reload } = usePlan(id);
  return (
    <MapsProvider>
      {plan ? (
        <PlanBody plan={plan} reload={reload} />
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

function PlanBody({ plan, reload }: { plan: View; reload: () => Promise<void> }) {
  const router = useRouter();
  const isNew = useSearchParams().get("new") === "1";
  const [sheet, setSheet] = useState<null | "self" | "other">(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [removing, setRemoving] = useState<Person | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [shareCardOpen, setShareCardOpen] = useState(isNew);
  const [search, setSearch] = useState<SearchState | null>(null);
  const [sheetH, sheetRef] = useHeight();

  const myId = plan.you.deviceId;
  const isOpen = plan.status === "open";
  const searching = search !== null;
  const phase: Phase = searching
    ? "searching"
    : plan.status === "locked"
      ? "locked"
      : plan.shortlist.length
        ? "results"
        : "gathering";
  const planUrl = typeof window !== "undefined" ? `${window.location.origin}/p/${plan.id}` : "";
  const title = `${mealLabel(plan.meal)} · ${formatMealTime(plan.mealAt)}`;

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
      json: {
        self,
        name: v.name,
        label: v.label,
        lat: v.loc.lat,
        lng: v.loc.lng,
      },
    });
    await reload();
  }

  /** Runs the search behind the path-finding animation: at least 1.6 s on screen, then a 300 ms fade to results. */
  async function runSearch() {
    const startedAt = Date.now();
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

  async function confirmRemove() {
    const p = removing;
    if (!p) return;
    await act("remove", () => api(`/api/plans/${plan.id}/people/${p.id}`, { method: "DELETE" }));
    setRemoving(null);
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

  const pins: StagePin[] = plan.people.map((p, i) => ({
    id: `person-${p.id}`,
    loc: p.loc,
    anchor: "center",
    z: 2,
    label: p.id === myId ? "You" : p.name,
    node: <PersonPin name={p.name} label={p.label} color={personColor(i)} you={p.id === myId} />,
  }));
  const peopleLocs = plan.people.map((p) => p.loc);
  const mid = peopleLocs.length ? centroid(peopleLocs) : null;
  const overlay = !mid
    ? undefined
    : searching
      ? (project: Projector) => (
          <SearchAnimation
            people={plan.people.map((p, i) => ({
              id: p.id,
              at: project(p.loc),
              color: personColor(i),
            }))}
            center={project(mid)}
            seed={plan.id}
          />
        )
      : (project: Projector) => {
          const { at, r } = ringRadius(project, mid);
          return <MidpointRing at={at} r={r} />;
        };

  return (
    <div data-phase={phase}>
      <MapStage
        pins={pins}
        overlay={overlay}
        interactive={!searching}
        darkOverlay={searching}
        fadingOut={search?.leaving}
        padBottom={sheetH}
        fitTo={peopleLocs}
      />

      <header className="fixed inset-x-0 top-0 z-20 mx-auto flex w-full max-w-md items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),16px)]">
        {!searching && (
          <Link
            href="/"
            aria-label="Back to plans"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-pill text-ink shadow-pill"
          >
            <Back size={20} />
          </Link>
        )}
        <Pill className="min-w-0 flex-1">
          <MealIcon meal={plan.meal} size={20} className="shrink-0 text-hot" />
          <span className="truncate text-[15px] font-bold">{title}</span>
        </Pill>
        {isOpen && !searching && (
          <a
            href={whatsappUrl(inviteText(plan, planUrl))}
            target="_blank"
            rel="noreferrer"
            aria-label="Share plan to WhatsApp"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-inverse text-inverse-ink shadow-pill"
          >
            <Share size={20} />
          </a>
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
      {!searching && (
        <section
          ref={sheetRef}
          className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-h-[60dvh] w-full max-w-md flex-col gap-3.5 overflow-y-auto overscroll-contain rounded-t-[30px] bg-sheet px-4 pt-2.5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_-12px_40px_rgba(90,25,5,0.18)]"
        >
          <div className="mx-auto h-[5px] w-10 shrink-0 rounded-full bg-line" />
          {isOpen && shareCardOpen && (
            <div className="flex items-center gap-1 rounded-[20px] bg-brand-gradient text-santan shadow-brand">
              <a
                href={whatsappUrl(inviteText(plan, planUrl))}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-14 flex-1 items-center gap-3 py-2 pl-4"
              >
                <Chat size={22} />
                <span className="flex flex-col">
                  <span className="text-[16px] font-extrabold">Share this plan to the group chat</span>
                  <span className="text-[12px] font-semibold opacity-90">Everyone adds where they&apos;re coming from</span>
                </span>
              </a>
              <button
                type="button"
                aria-label="Dismiss"
                onClick={() => setShareCardOpen(false)}
                className="flex size-11 shrink-0 items-center justify-center"
              >
                <Close size={18} />
              </button>
            </div>
          )}
          <PeoplePanel
            plan={plan}
            myId={myId}
            busy={busy}
            error={actionError}
            showTitle
            onAddSelf={() => setSheet("self")}
            onAddOther={() => setSheet("other")}
            onRemove={setRemoving}
            onSearch={runSearch}
            onDelete={() => setDeleting(true)}
          />
        </section>
      )}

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
