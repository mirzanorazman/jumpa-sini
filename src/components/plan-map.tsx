"use client";

import { AdvancedMarker, Map, useMap } from "@vis.gl/react-google-maps";
import { useEffect } from "react";
import { MAP_ID } from "@/lib/client";
import type { Person, ShortlistPlace } from "@/lib/types";

function FitBounds({ points }: { points: { lat: number; lng: number }[] }) {
  const map = useMap();
  const key = points.map((p) => `${p.lat},${p.lng}`).join("|");
  useEffect(() => {
    if (!map || points.length === 0) return;
    const b = new google.maps.LatLngBounds();
    points.forEach((p) => b.extend(p));
    if (points.length === 1) {
      map.setCenter(points[0]);
      map.setZoom(13);
    } else map.fitBounds(b, 40);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
}

export function PlanMap({
  people,
  places,
  winnerId,
  myId,
}: {
  people: Person[];
  places: ShortlistPlace[];
  winnerId: string | null;
  myId: string;
}) {
  const shown = winnerId ? places.filter((p) => p.placeId === winnerId) : places;
  return (
    <div className="h-64 overflow-hidden rounded-3xl border border-line">
      <Map
        mapId={MAP_ID}
        defaultCenter={{ lat: 3.1, lng: 101.65 }}
        defaultZoom={10}
        gestureHandling="cooperative"
        disableDefaultUI
        clickableIcons={false}
      >
        <FitBounds points={[...people.map((p) => p.loc), ...shown.map((p) => p.loc)]} />
        {people.map((p) => (
          <AdvancedMarker key={p.id} position={p.loc} title={p.name}>
            <div className="rounded-full border-2 border-white bg-stone-800 px-2 py-0.5 text-xs font-semibold text-white shadow">
              {p.id === myId ? "You" : p.name}
            </div>
          </AdvancedMarker>
        ))}
        {shown.map((p) => {
          const i = places.findIndex((x) => x.placeId === p.placeId);
          return (
            <AdvancedMarker key={p.placeId} position={p.loc} title={p.name}>
              <div className="flex size-7 items-center justify-center rounded-full border-2 border-white bg-teal-700 text-xs font-bold text-white shadow">
                {winnerId ? "★" : i + 1}
              </div>
            </AdvancedMarker>
          );
        })}
      </Map>
    </div>
  );
}
