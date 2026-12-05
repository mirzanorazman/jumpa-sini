import { NextResponse } from "next/server";
import { z } from "zod";
import { type IdCtx, authed, body, plans } from "@/lib/api";
import { cleanName } from "@/lib/auth";

const Add = z.object({
  self: z.boolean(),
  name: z.string().optional(),
  label: z.string().max(120).default(""),
  // Coarse sanity bounds; Plans.addPerson enforces the real Selangor / KL outline.
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const POST = authed<IdCtx>(async (req, s, { params }) => {
  const { id } = await params;
  const d = await body(req, Add);
  const name = d.self ? undefined : (cleanName(d.name) ?? undefined);
  const person = await plans().addPerson(id, s, {
    self: d.self,
    name,
    label: d.label,
    loc: { lat: d.lat, lng: d.lng },
  });
  return NextResponse.json(person);
});
