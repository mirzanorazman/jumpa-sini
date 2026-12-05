"use client";

import { Close, Locate, Plus, Route, Trash } from "@/components/icons";
import { Button, ErrorText } from "@/components/ui";
import { cuisineLabel, formatMealTime } from "@/lib/meals";
import { personColor } from "@/lib/stage";
import type { Person } from "@/lib/types";
import type { View } from "./use-plan";

export const MAX_SEARCHES = 5;

/** People who joined (or moved) after the last search have no drive times yet. */
export function notInResults(plan: View): Person[] {
  if (!plan.shortlist.length) return [];
  const travel = plan.shortlist[0]?.travel ?? {};
  return plan.people.filter((p) => !(p.id in travel));
}

/** "Restaurant · Malay · halal-leaning" */
export function placeSummary(plan: Pick<View, "kind" | "cuisine" | "includeNonHalal">) {
  return [
    plan.kind === "cafe" ? "Cafe" : "Restaurant",
    plan.cuisine !== "any" ? cuisineLabel(plan.cuisine) : "",
    plan.kind === "restaurant" ? (plan.includeNonHalal ? "incl. non-halal" : "halal-leaning") : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function planMeta(plan: View) {
  return `${placeSummary(plan)} · by ${plan.createdByName}`;
}

function addedByName(plan: View, person: Person, myId: string) {
  if (person.addedBy === person.id) return null;
  if (person.addedBy === myId) return "you";
  if (person.addedBy === plan.createdBy) return plan.createdByName;
  return plan.people.find((p) => p.id === person.addedBy)?.name ?? "someone";
}

/** The gathering sheet body: who's coming, add/move, search. Reused in the "People & search" sheet. */
export function PeoplePanel({
  plan,
  myId,
  busy,
  error,
  onAddSelf,
  onAddOther,
  onRemove,
  onSearch,
  onDelete,
  onEditPlan,
  showTitle,
}: {
  plan: View;
  myId: string;
  busy: string | null;
  error: string;
  onAddSelf: () => void;
  onAddOther: () => void;
  onRemove: (person: Person) => void;
  onSearch: () => void;
  onDelete?: () => void;
  /** Creator only, while open. */
  onEditPlan?: () => void;
  showTitle: boolean;
}) {
  const isOpen = plan.status === "open";
  const me = plan.people.find((p) => p.id === myId);
  const canAddOthers = plan.you.isCreator && isOpen;
  const searchesLeft = MAX_SEARCHES - plan.searchCount;
  const missing = notInResults(plan);
  const canEdit = plan.you.isCreator && isOpen && onEditPlan;

  return (
    <div className="flex flex-col gap-3.5">
      {showTitle && (
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-tight">
            Siapa ikut? · {plan.people.length}
          </h2>
          <p className="text-[13px] text-muted">{canEdit ? `by ${plan.createdByName}` : planMeta(plan)}</p>
        </div>
      )}
      {canEdit && (
        <button
          type="button"
          onClick={onEditPlan}
          className="flex min-h-14 items-center gap-3 rounded-[16px] border border-line bg-card px-3.5 py-2 text-left active:scale-[0.98]"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[11px] font-bold tracking-wide text-muted uppercase">Where &amp; craving</span>
            <span className="truncate text-[14px] font-bold">{placeSummary(plan)}</span>
          </span>
          <span className="shrink-0 text-[14px] font-bold text-hot">Change</span>
        </button>
      )}
      {isOpen && (
        <span className="self-start rounded-full bg-chip px-3 py-1 text-[12px] font-bold text-chip-ink">
          Voting closes {formatMealTime(plan.deadline)}
        </span>
      )}

      {plan.people.length === 0 && <p className="text-sm text-muted">Nobody yet. Add yourself first.</p>}
      <ul className="grid grid-cols-2 gap-2">
        {plan.people.map((p, i) => {
          const canRemove = isOpen && (p.id === myId || p.addedBy === myId || plan.you.isCreator);
          const by = addedByName(plan, p, myId);
          const inner = (
            <>
              <span className="mt-1 size-2.5 shrink-0 rounded-full" style={{ background: personColor(i) }} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px] font-bold">
                  {p.name}
                  {p.id === myId && <span className="font-semibold text-muted"> (you)</span>}
                </span>
                {p.label && <span className="truncate text-[12px] text-muted">{p.label}</span>}
                {by && <span className="truncate text-[11px] text-muted">added by {by}</span>}
              </span>
              {canRemove && <Close size={14} className="mt-0.5 shrink-0 text-muted" />}
            </>
          );
          const cls = "flex min-h-14 w-full items-start gap-2 rounded-[16px] border border-line bg-card px-3 py-2 text-left";
          return (
            <li key={p.id}>
              {canRemove ? (
                <button type="button" aria-label={`Remove ${p.name}`} onClick={() => onRemove(p)} className={`${cls} active:scale-[0.98]`}>
                  {inner}
                </button>
              ) : (
                <div className={cls}>{inner}</div>
              )}
            </li>
          );
        })}
      </ul>

      {isOpen && (
        <div className={`grid gap-2 ${canAddOthers ? "grid-cols-2" : "grid-cols-1"}`}>
          <Button variant={me ? "secondary" : "inverse"} onClick={onAddSelf}>
            <Locate size={18} />
            {me ? "Move my spot" : "Add me"}
          </Button>
          {canAddOthers && (
            <Button variant="secondary" onClick={onAddOther}>
              <Plus size={18} />
              Add someone
            </Button>
          )}
        </div>
      )}

      {isOpen && (
        <Button
          size="lg"
          onClick={onSearch}
          disabled={busy !== null || plan.people.length === 0 || searchesLeft <= 0}
          className="w-full"
        >
          <Route size={20} />
          {plan.shortlist.length ? `Search again (${searchesLeft} left)` : "Find fair spots"}
        </Button>
      )}
      {isOpen && missing.length > 0 && searchesLeft > 0 && (
        <p className="rounded-2xl bg-warn-soft px-3 py-2 text-center text-[13px] font-semibold text-warn">
          {missing.map((p) => (p.id === myId ? "You" : p.name)).join(", ")}{" "}
          {missing.length === 1 && missing[0].id !== myId ? "isn't" : "aren't"} in the results yet. Search again to
          include them.
        </p>
      )}
      {isOpen && plan.shortlist.length > 0 && (
        <p className="text-center text-[12px] text-muted">Votes on places that drop off a new search are cleared.</p>
      )}
      {plan.searchNote && <p className="text-[13px] font-semibold text-warn">{plan.searchNote}</p>}
      <ErrorText>{error}</ErrorText>

      {plan.you.isCreator && onDelete && (
        <Button variant="danger" onClick={onDelete} className="self-center">
          <Trash size={16} />
          Delete plan
        </Button>
      )}
    </div>
  );
}
