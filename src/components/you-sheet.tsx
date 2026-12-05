"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { ThemePref } from "@/lib/theme";
import { useTheme } from "./theme";
import { Button, ErrorText, Sheet } from "./ui";

const MODES: { key: ThemePref; label: string }[] = [
  { key: "system", label: "System" },
  { key: "light", label: "Light" },
  { key: "dark", label: "Dark" },
];

export function YouSheet({
  open,
  onClose,
  name,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  onSaved: (name: string) => void;
}) {
  const { pref, setPref } = useTheme();
  const [draft, setDraft] = useState(name);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shownFor, setShownFor] = useState(open);
  // Reset the draft each time the sheet opens.
  if (open !== shownFor) {
    setShownFor(open);
    if (open) {
      setDraft(name);
      setError("");
    }
  }

  async function save() {
    const next = draft.trim();
    if (!next) return setError("Enter a name.");
    setBusy(true);
    setError("");
    try {
      const me = await api<{ name: string }>("/api/me", { method: "PATCH", json: { name: next } });
      onSaved(me.name);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="You">
      <div className="flex flex-col gap-5">
        <label className="flex flex-col gap-1.5 text-[13px] font-bold">
          Display name
          <div className="flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={24}
              autoComplete="nickname"
              className="min-h-12 min-w-0 flex-1 rounded-2xl border-[1.5px] border-line bg-card px-4 text-base font-medium text-ink outline-none focus:border-brand-teh"
            />
            <Button onClick={save} disabled={busy || draft.trim() === name}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </div>
        </label>
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold">Appearance</span>
          <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-1 rounded-[18px] bg-chip/60 p-1">
            {MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                role="radio"
                aria-checked={pref === m.key}
                onClick={() => setPref(m.key)}
                className={`min-h-11 rounded-[14px] text-[15px] ${
                  pref === m.key ? "bg-card font-bold text-ink shadow-[0_2px_8px_rgba(90,25,5,0.12)]" : "font-semibold text-muted"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
