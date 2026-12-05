"use client";

import { useMapsLibrary } from "@vis.gl/react-google-maps";
import { useEffect, useRef } from "react";
import { SERVICE_BOUNDS } from "@/lib/service-area";
import type { LatLng } from "@/lib/types";

/** Google Place Autocomplete (new web component), limited to Selangor / KL. */
export function PlaceSearch({ onPick }: { onPick: (loc: LatLng, label: string) => void }) {
  const places = useMapsLibrary("places");
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef(onPick);
  useEffect(() => {
    cb.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!places || !host.current) return;
    const el = new places.PlaceAutocompleteElement({
      includedRegionCodes: ["my"],
      locationRestriction: SERVICE_BOUNDS,
    });
    el.setAttribute("placeholder", "Search a place or area");
    const onSelect = async (ev: Event) => {
      const pred = (ev as unknown as { placePrediction: google.maps.places.PlacePrediction }).placePrediction;
      const place = pred.toPlace();
      await place.fetchFields({ fields: ["displayName", "location"] });
      if (place.location) {
        cb.current({ lat: place.location.lat(), lng: place.location.lng() }, place.displayName ?? "Picked place");
      }
    };
    el.addEventListener("gmp-select", onSelect);
    const container = host.current;
    container.appendChild(el);
    return () => {
      el.removeEventListener("gmp-select", onSelect);
      el.remove();
    };
  }, [places]);

  return <div ref={host} className="min-h-12" />;
}
