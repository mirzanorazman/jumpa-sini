"use client";

import type { ShortlistPlace } from "@/lib/types";
import { ExternalLink, Star } from "./icons";
import { Sheet, buttonClass } from "./ui";

/** Photo and Google Maps link for one place. The photo only loads while the sheet is open (Sheet renders nothing when closed). */
export function PlaceDetailSheet({
  planId,
  place,
  open,
  onClose,
}: {
  planId: string;
  place: ShortlistPlace | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!place) return null;
  return (
    <Sheet open={open} onClose={onClose} title={place.name}>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5 text-[14px] text-muted">
          <p className="flex items-center gap-1">
            {place.rating != null && (
              <>
                <Star size={14} className="text-brand-teh" />
                <span className="font-bold text-ink">{place.rating.toFixed(1)}</span>
                <span>({place.reviews.toLocaleString()})</span>
              </>
            )}
            {place.priceLevel != null && place.priceLevel > 0 && <span>· {"$".repeat(place.priceLevel)}</span>}
          </p>
          {place.area && <p>{place.area}</p>}
        </div>
        {place.photo && (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/plans/${planId}/photo?name=${encodeURIComponent(place.photo.name)}`}
              alt={place.name}
              className="aspect-[4/3] w-full rounded-[20px] bg-line object-cover"
            />
            {place.photo.author && (
              <figcaption className="mt-1.5 text-[11px] text-muted">
                Photo:{" "}
                {place.photo.authorUri ? (
                  <a href={place.photo.authorUri} target="_blank" rel="noreferrer" className="underline">
                    {place.photo.author}
                  </a>
                ) : (
                  place.photo.author
                )}{" "}
                · Google Maps
              </figcaption>
            )}
          </figure>
        )}
        <a href={place.mapsUrl} target="_blank" rel="noreferrer" className={buttonClass("secondary", "md", "w-full")}>
          Open in Google Maps
          <ExternalLink size={16} />
        </a>
      </div>
    </Sheet>
  );
}
