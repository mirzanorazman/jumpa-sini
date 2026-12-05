import { connection } from "next/server";
import { Suspense } from "react";
import { planDefaults } from "@/lib/meals";
import { NewPlanForm } from "./new-plan-form";

async function Form() {
  await connection(); // defaults depend on the current time
  return <NewPlanForm defaults={planDefaults(new Date())} />;
}

export default function NewPlanPage() {
  return (
    <Suspense fallback={<p className="pt-10 text-center text-muted">Loading…</p>}>
      <Form />
    </Suspense>
  );
}
