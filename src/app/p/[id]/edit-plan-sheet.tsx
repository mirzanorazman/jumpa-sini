"use client";

import { useState } from "react";
import { PlaceOptions, type PlaceSettings } from "@/components/place-options";
import { Button, ErrorText, Sheet } from "@/components/ui";
import { api } from "@/lib/client";
import { MAX_SEARCHES } from "./people-panel";
import type { View } from "./use-plan";

const same = (a: PlaceSettings, b: PlaceSettings) =>
  a.kind === b.kind && a.cuisine === b.cuisine && (a.kind === "cafe" || a.includeNonHalal === b.includeNonHalal);

/** Creator changes Where / Craving. Mount it only while open so it starts from the plan's current values. */
export function EditPlanSheet({ plan, onClose, onSaved }: { plan: View; onClose: () => void; onSaved: () => Promise<void> }) {
  const current: PlaceSettings = { kind: plan.kind, cuisine: plan.cuisine, includeNonHalal: plan.includeNonHalal };
  const [value, setValue] = useState<PlaceSettings>(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const hasResults = plan.shortlist.length > 0;
  const searchesLeft = MAX_SEARCHES - plan.searchCount;
  const stuck = hasResults && searchesLeft <= 0;
  const unchanged = same(value, current);

  async function save() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/plans/${plan.id}`, {
        method: "PATCH",
        json: { ...value, includeNonHalal: value.kind === "restaurant" && value.includeNonHalal },
      });
      await onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Sheet open onClose={onClose} title="Where & craving">
      <div className="flex flex-col gap-4">
        <PlaceOptions value={value} onChange={setValue} />
        {hasResults && (
          <p className={`rounded-2xl px-3 py-2 text-[13px] font-semibold ${stuck ? "bg-danger/10 text-danger" : "bg-warn-soft text-warn"}`}>
            {stuck
              ? "No searches left on this plan, so it can't be changed now."
              : `Saving clears the ${plan.shortlist.length} places found and their votes. Then search again (${searchesLeft} left).`}
          </p>
        )}
        <ErrorText>{error}</ErrorText>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy || unchanged || stuck}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
