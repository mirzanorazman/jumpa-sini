"use client";

import {
  APIProvider,
  AdvancedMarker,
  AdvancedMarkerAnchorPoint,
  ColorScheme,
  Map,
  useMap,
} from "@vis.gl/react-google-maps";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BROWSER_KEY, MAP_ID } from "@/lib/client";
import { fitProjector, type Projector } from "@/lib/stage";
import type { LatLng } from "@/lib/types";
import { StaticMapBackdrop } from "./static-map";
import { useTheme } from "./theme";

export type StagePin = {
  id: string;
  loc: LatLng;
  node: ReactNode;
  /** "center" puts the node's centre on the point; "bottom" its bottom-centre (teardrop tips). */
  anchor: "center" | "bottom";
  label?: string;
  z?: number;
  onClick?: () => void;
};

type StageProps = {
  pins: StagePin[];
  /** Drawn into one full-size SVG above the map, in container pixels. */
  overlay?: (project: Projector) => ReactNode;
  interactive: boolean;
  /** Pixels hidden by the bottom UI, so fitting keeps points above it. */
  padBottom: number;
  /** Pixels hidden by the top UI (top bar by default; more when a headline sits over the map). */
  padTop?: number;
  /** Hero gradient (multiply) over a light map: the locked-in moment. */
  hero?: boolean;
  /** Kicap 80% over the map: the search moment. */
  darkOverlay?: boolean;
  /** Fade the dark overlay and the drawn overlay out (300 ms) as the search hands over to results. */
  fadingOut?: boolean;
  fitTo: LatLng[];
  /** Pan (never zoom) so this point sits in the visible part of the map, above the bottom UI. */
  focus?: LatLng | null;
};

const KL = { lat: 3.1, lng: 101.65 };
const STAGE_ID = "stage";
const PAD = { top: 110, x: 70 };

/** Full-bleed map layer behind a page. Google map when a browser key exists, otherwise the static map with projected pins. */
export function MapStage(props: StageProps) {
  return (
    <div className="fixed inset-0 z-0 overflow-hidden">
      {BROWSER_KEY ? <GoogleStage {...props} /> : <StaticStage {...props} />}
      {props.darkOverlay && (
        <div className={`pointer-events-none absolute inset-0 bg-[#1C0D07]/80 ${props.fadingOut ? "js-fade-out" : "js-fade-in"}`} />
      )}
    </div>
  );
}

/** Wrap a plan page so the stage map and any other Google map (location picker) share one loader. */
export function MapsProvider({ children }: { children: ReactNode }) {
  return BROWSER_KEY ? (
    <APIProvider apiKey={BROWSER_KEY} region="MY" language="en">
      {children}
    </APIProvider>
  ) : (
    <>{children}</>
  );
}

function GoogleStage({ pins, overlay, interactive, padBottom, padTop = PAD.top, hero, darkOverlay, fadingOut, fitTo, focus }: StageProps) {
  const { resolved } = useTheme();
  const scheme = hero || resolved === "light" ? ColorScheme.LIGHT : ColorScheme.DARK;
  return (
    <>
      <Map
        id={STAGE_ID}
        key={scheme}
        mapId={MAP_ID}
        colorScheme={scheme}
        defaultCenter={KL}
        defaultZoom={10}
        disableDefaultUI
        clickableIcons={false}
        gestureHandling={interactive ? "greedy" : "none"}
        keyboardShortcuts={interactive}
        className="absolute inset-0"
      >
        <FitBounds points={fitTo} padBottom={padBottom} padTop={padTop} />
        <KeepInView point={focus ?? null} padBottom={padBottom} padTop={padTop} />
        {!hero &&
          pins.map((p) => (
          <AdvancedMarker
            key={p.id}
            position={p.loc}
            title={p.label}
            zIndex={p.z}
            onClick={p.onClick}
            anchorPoint={p.anchor === "center" ? AdvancedMarkerAnchorPoint.CENTER : AdvancedMarkerAnchorPoint.BOTTOM_CENTER}
          >
            {p.node}
          </AdvancedMarker>
        ))}
      </Map>
      {/* The hero tint multiplies over the map tiles only; pins then draw in the overlay layer above it, untinted. */}
      {hero && <div className="pointer-events-none absolute inset-0 bg-hero-gradient mix-blend-multiply" />}
      {(overlay || hero) && (
        <GoogleOverlay overlay={overlay} pins={hero ? pins : []} above={!!darkOverlay} fadingOut={!!fadingOut} />
      )}
    </>
  );
}

function FitBounds({ points, padBottom, padTop }: { points: LatLng[]; padBottom: number; padTop: number }) {
  const map = useMap();
  const key = `${points.map((p) => `${p.lat},${p.lng}`).join("|")}#${Math.round(padBottom / 40)}#${Math.round(padTop / 40)}`;
  useEffect(() => {
    if (!map || points.length === 0) return;
    if (points.length === 1) {
      map.setCenter(points[0]);
      map.setZoom(13);
      map.panBy(0, Math.round(padBottom / 2 - padTop / 2));
      return;
    }
    const b = new google.maps.LatLngBounds();
    points.forEach((p) => b.extend(p));
    map.fitBounds(b, { top: padTop, bottom: padBottom + 24, left: PAD.x, right: PAD.x });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
}

function KeepInView({ point, padBottom, padTop }: { point: LatLng | null; padBottom: number; padTop: number }) {
  const map = useMap();
  const key = point ? `${point.lat},${point.lng}` : "";
  useEffect(() => {
    if (!map || !point) return;
    const b = map.getBounds();
    const h = map.getDiv().clientHeight;
    if (!b || !h) return;
    const ne = b.getNorthEast();
    const sw = b.getSouthWest();
    const span = ne.lat() - sw.lat();
    const south = sw.lat() + (span * padBottom) / h;
    const north = ne.lat() - (span * padTop) / h;
    if (point.lat >= south && point.lat <= north && b.contains(point)) return;
    map.panTo(point);
    map.panBy(0, Math.round(padBottom / 2 - padTop / 2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
}

/** Projects with the live map's projection; hidden while the map moves, redrawn on idle. */
function GoogleOverlay({
  overlay,
  pins,
  above,
  fadingOut,
}: {
  overlay?: (p: Projector) => ReactNode;
  pins: StagePin[];
  above: boolean;
  fadingOut: boolean;
}) {
  const map = useMap(STAGE_ID);
  const [proj, setProj] = useState<{ fn: Projector } | null>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (!map) return;
    const ov = new google.maps.OverlayView();
    let captured = false;
    ov.onAdd = () => {};
    ov.onRemove = () => {};
    // The map may already be idle when this mounts, so also capture on the first draw (projection ready).
    ov.draw = () => {
      if (!captured) capture();
    };
    const capture = () => {
      const p = ov.getProjection();
      if (!p) return;
      captured = true;
      setProj({
        fn: (ll) => {
          const pt = p.fromLatLngToContainerPixel(new google.maps.LatLng(ll.lat, ll.lng));
          return pt ? { x: pt.x, y: pt.y } : { x: 0, y: 0 };
        },
      });
      setMoving(false);
    };
    const hide = () => setMoving(true);
    ov.setMap(map);
    const ls = [map.addListener("idle", capture), map.addListener("dragstart", hide), map.addListener("zoom_changed", hide)];
    return () => {
      ls.forEach((l) => l.remove());
      ov.setMap(null);
    };
  }, [map]);

  if (!proj) return null;
  return (
    <div
      className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${above ? "z-[1]" : ""} ${fadingOut ? "js-fade-out" : ""}`}
      style={{ opacity: moving ? 0 : 1 }}
    >
      {overlay && (
        <svg aria-hidden="true" className="absolute inset-0 h-full w-full">
          {overlay(proj.fn)}
        </svg>
      )}
      {pins.length > 0 && <PinLayer pins={pins} project={proj.fn} />}
    </div>
  );
}

/** Pins positioned in container pixels (static map, or above the hero tint on a Google map). */
function PinLayer({ pins, project }: { pins: StagePin[]; project: Projector }) {
  return (
    <>
      {pins.map((p) => {
        const pt = project(p.loc);
        const style = {
          left: pt.x,
          top: pt.y,
          zIndex: p.z,
          transform: p.anchor === "center" ? "translate(-50%, -50%)" : "translate(-50%, -100%)",
        };
        return p.onClick ? (
          <button
            key={p.id}
            type="button"
            aria-label={p.label}
            onClick={p.onClick}
            className="pointer-events-auto absolute"
            style={style}
          >
            {p.node}
          </button>
        ) : (
          <div key={p.id} className="absolute" style={style}>
            {p.node}
          </div>
        );
      })}
    </>
  );
}

function StaticStage({ pins, overlay, padBottom, padTop = PAD.top, hero, darkOverlay, fadingOut, fitTo }: StageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ width: e.contentRect.width, height: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const project = size
    ? fitProjector(fitTo, { ...size, padTop: padTop + 30, padBottom: padBottom + 50, padX: PAD.x })
    : null;

  return (
    <div ref={ref} className="absolute inset-0">
      <StaticMapBackdrop className="absolute inset-0" hero={hero} />
      {project && (
        <>
          {overlay && (
            <svg
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 h-full w-full ${darkOverlay ? "z-[1]" : ""} ${fadingOut ? "js-fade-out" : ""}`}
            >
              {overlay(project)}
            </svg>
          )}
          {!darkOverlay && <PinLayer pins={pins} project={project} />}
        </>
      )}
    </div>
  );
}
