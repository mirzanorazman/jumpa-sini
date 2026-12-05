import { Suspense } from "react";
import { PlanScreen } from "./plan-screen";

export default function PlanPage() {
  return (
    <Suspense fallback={<p className="pt-10 text-center text-muted">Loading plan…</p>}>
      <PlanScreen />
    </Suspense>
  );
}
