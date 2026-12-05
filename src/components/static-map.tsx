/** Decorative street map (not real KL streets). Only for screens with no Places content (Google terms). */
export function StaticMapBackdrop({ dim, hero, className = "fixed inset-0" }: { dim?: boolean; hero?: boolean; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none ${className}`}>
      <div className={`absolute inset-0 js-street-map ${hero ? "js-street-map-light" : ""}`} />
      {hero && <div className="absolute inset-0 bg-hero-gradient mix-blend-multiply" />}
      {dim && <div className="absolute inset-0 bg-kicap/50" />}
    </div>
  );
}
