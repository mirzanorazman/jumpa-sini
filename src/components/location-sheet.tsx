"use client";

import { AdvancedMarker, ColorScheme, Map, Pin } from "@vis.gl/react-google-maps";
import { useEffect, useRef, useState } from "react";
import { AREAS } from "@/lib/areas";
import { BROWSER_KEY, MAP_ID } from "@/lib/client";
import { OUTSIDE_SERVICE_AREA, SERVICE_BOUNDS, inServiceArea } from "@/lib/service-area";
import type { LatLng } from "@/lib/types";
import { Check, Locate, MapPin } from "./icons";
import { PlaceSearch } from "./place-search";
import { useTheme } from "./theme";
import { Button, Chip, ErrorText, Sheet } from "./ui";

const ROWS = 3;
const PER_ROW = Math.ceil(AREAS.length / ROWS);
const AREA_ROWS = Array.from({ length: ROWS }, (_, i) => AREAS.slice(i * PER_ROW, (i + 1) * PER_ROW));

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
  /** Names added since the sheet opened ("Add someone" stays open for the next person). */
  const [added, setAdded] = useState<string[]>([]);
  const [showMap, setShowMap] = useState(false);
  /** Bumped to remount the place search, clearing its text. */
  const [searchKey, setSearchKey] = useState(0);
  const nameRef = useRef<HTMLInputElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    if (showMap) mapRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [showMap]);

  function clearPick() {
    setName("");
    setLoc(null);
    setLabel("");
    setError("");
    setSearchKey((k) => k + 1);
  }

  function close() {
    clearPick();
    setAdded([]);
    setShowMap(false);
    onClose();
  }

  async function submit() {
    if (!loc) return setError("Pick a location first.");
    if (forOther && !name.trim()) return setError("Enter their name.");
    setBusy(true);
    try {
      await onSubmit({ name: forOther ? name.trim() : undefined, loc, label });
      if (!forOther) return close();
      setAdded((a) => [...a, name.trim()]);
      clearPick();
      nameRef.current?.focus();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={forOther ? "Add someone" : "Where are you coming from?"}
      footer={
        <div className="flex flex-col gap-2.5">
          {loc && (
            <p className="flex items-start gap-2 text-[13px] leading-snug text-ink">
              <Check size={16} className="mt-px shrink-0 text-hot" />
              <span className="min-w-0">
                <span className="font-bold">{label}</span>
                <span className="text-muted"> · saved to ~500 m, deleted when the plan expires</span>
              </span>
            </p>
          )}
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-2">
            {added.length > 0 && (
              <Button variant="secondary" size="lg" onClick={close}>
                Done
              </Button>
            )}
            <Button size="lg" onClick={submit} disabled={busy || !loc} className="flex-1">
              {busy ? "Saving…" : !loc ? "Pick a spot above" : forOther ? "Add to plan" : "Use this location"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {added.length > 0 && (
          <p role="status" className="flex items-start gap-2.5 rounded-[18px] bg-chip px-4 py-3 text-sm text-chip-ink">
            <Check size={18} className="mt-0.5 shrink-0" />
            <span>
              <span className="font-bold">Added {added.join(", ")}.</span>
              <span className="block text-xs opacity-80">Add another, or tap Done.</span>
            </span>
          </p>
        )}
        {forOther && (
          <input
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Their name"
            maxLength={24}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="next"
            className="min-h-12 rounded-2xl border-[1.5px] border-line bg-card px-4 text-base font-medium text-ink outline-none focus:border-brand-teh"
          />
        )}

        {!forOther && (
          <Button variant="secondary" onClick={gps} disabled={locating}>
            <Locate size={18} className="text-hot" />
            {locating ? "Locating…" : "Use my GPS"}
          </Button>
        )}

        {BROWSER_KEY && <PlaceSearch key={searchKey} onPick={pick} />}

        <div>
          <p className="mb-2 text-[13px] font-bold text-muted">Or pick an area</p>
          {/* Three free-flowing rows that scroll sideways together, bleeding to the sheet edge so the cut-off chip hints at more. */}
          <div className="no-scrollbar -mx-4 overflow-x-auto overscroll-x-contain px-4">
            <div className="flex w-max flex-col gap-1.5">
              {AREA_ROWS.map((row, i) => (
                <div key={i} className="flex gap-1.5">
                  {row.map((a) => (
                    <Chip key={a.name} active={label === a.name} onClick={() => pick(a.loc, a.name)}>
                      {a.name}
                    </Chip>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {BROWSER_KEY && !showMap && (
          <Button variant="secondary" onClick={() => setShowMap(true)}>
            <MapPin size={18} className="text-hot" />
            Drop a pin on the map
          </Button>
        )}

        {BROWSER_KEY && showMap && (
          <div ref={mapRef}>
            <p className="mb-2 text-[13px] font-bold text-muted">Tap the map to drop a pin</p>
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
      </div>
    </Sheet>
  );
}
