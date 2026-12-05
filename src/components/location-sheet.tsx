"use client";

import { AdvancedMarker, ColorScheme, Map, Pin } from "@vis.gl/react-google-maps";
import { useState } from "react";
import { AREAS } from "@/lib/areas";
import { BROWSER_KEY, MAP_ID } from "@/lib/client";
import { OUTSIDE_SERVICE_AREA, SERVICE_BOUNDS, inServiceArea } from "@/lib/service-area";
import type { LatLng } from "@/lib/types";
import { Check, Locate } from "./icons";
import { PlaceSearch } from "./place-search";
import { useTheme } from "./theme";
import { Button, Chip, ErrorText, Sheet } from "./ui";

export type LocationInput = { name?: string; loc: LatLng; label: string };

export function LocationSheet({
  open,
  onClose,
  forOther,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  forOther: boolean;
  onSubmit: (v: LocationInput) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [loc, setLoc] = useState<LatLng | null>(null);
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const { resolved } = useTheme();
  const scheme = resolved === "dark" ? ColorScheme.DARK : ColorScheme.LIGHT;

  function pick(l: LatLng, lbl: string) {
    if (!inServiceArea(l)) {
      setLoc(null);
      setLabel("");
      return setError(OUTSIDE_SERVICE_AREA);
    }
    setLoc(l);
    setLabel(lbl);
    setError("");
  }

  function gps() {
    if (!navigator.geolocation) return setError("GPS isn't available on this device.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        pick({ lat: pos.coords.latitude, lng: pos.coords.longitude }, "Near my location");
      },
      (err) => {
        setLocating(false);
        setError(err.code === err.PERMISSION_DENIED ? "Location permission denied." : "Couldn't get your location.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  }

  async function submit() {
    if (!loc) return setError("Pick a location first.");
    if (forOther && !name.trim()) return setError("Enter their name.");
    setBusy(true);
    try {
      await onSubmit({ name: forOther ? name.trim() : undefined, loc, label });
      setName("");
      setLoc(null);
      setLabel("");
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={forOther ? "Add someone" : "Where are you coming from?"}>
      <div className="flex flex-col gap-4">
        {forOther && (
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Their name"
            maxLength={24}
            className="min-h-12 rounded-2xl border-[1.5px] border-line bg-card px-4 text-base font-medium text-ink outline-none focus:border-brand-teh"
          />
        )}

        {!forOther && (
          <Button variant="secondary" onClick={gps} disabled={locating}>
            <Locate size={18} className="text-hot" />
            {locating ? "Locating…" : "Use my GPS"}
          </Button>
        )}

        {BROWSER_KEY && <PlaceSearch onPick={pick} />}

        <div>
          <p className="mb-2 text-[13px] font-bold text-muted">Or pick an area</p>
          <div className="flex flex-wrap gap-1.5">
            {AREAS.map((a) => (
              <Chip key={a.name} active={label === a.name} onClick={() => pick(a.loc, a.name)}>
                {a.name}
              </Chip>
            ))}
          </div>
        </div>

        {BROWSER_KEY && (
          <div>
            <p className="mb-2 text-[13px] font-bold text-muted">Or tap the map to drop a pin</p>
            <div className="h-56 overflow-hidden rounded-[20px] border border-line">
              <Map
                key={scheme}
                mapId={MAP_ID}
                colorScheme={scheme}
                defaultCenter={{ lat: 3.1, lng: 101.65 }}
                defaultZoom={10}
                restriction={{ latLngBounds: SERVICE_BOUNDS, strictBounds: false }}
                gestureHandling="greedy"
                disableDefaultUI
                clickableIcons={false}
                onClick={(ev) => {
                  const ll = ev.detail.latLng;
                  if (ll) pick(ll, "Dropped pin");
                }}
              >
                {loc && (
                  <AdvancedMarker position={loc}>
                    <Pin background="#D2410F" borderColor="#fff" glyphColor="#fff" />
                  </AdvancedMarker>
                )}
              </Map>
            </div>
          </div>
        )}

        {loc && (
          <p className="flex items-start gap-2.5 rounded-[18px] bg-chip px-4 py-3 text-sm text-chip-ink">
            <Check size={18} className="mt-0.5 shrink-0" />
            <span>
              <span className="font-bold">{label}</span>
              <span className="block text-xs opacity-80">Saved to ~500 m only. Deleted when the plan expires.</span>
            </span>
          </p>
        )}

        <ErrorText>{error}</ErrorText>
        <Button size="lg" onClick={submit} disabled={busy || !loc} className="w-full">
          {busy ? "Saving…" : forOther ? "Add to plan" : "Use this location"}
        </Button>
      </div>
    </Sheet>
  );
}
