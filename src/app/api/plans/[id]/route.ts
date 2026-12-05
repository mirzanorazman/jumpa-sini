import { NextResponse } from "next/server";
import { z } from "zod";
import { type IdCtx, authed, body, plans } from "@/lib/api";
import { CUISINES } from "@/lib/meals";
import { whatsappGroupFromEnv } from "@/lib/whatsapp-group";

/** Poll cheaply: `?rev=N` returns {unchanged:true} when nothing changed (1 Redis read). */
export const GET = authed<IdCtx>(async (req, s, { params }) => {
  const { id } = await params;
  const p = plans();
  const since = new URL(req.url).searchParams.get("rev");
  if (since !== null && Number(since) === (await p.rev(id))) {
    return NextResponse.json({ unchanged: true });
  }
  const view = await p.view(id, s);
  return NextResponse.json({ ...view, whatsappGroup: whatsappGroupFromEnv() });
});

const Edit = z.object({
  kind: z.enum(["restaurant", "cafe"]),
  cuisine: z.enum(CUISINES.map((c) => c.key) as [string, ...string[]]),
  includeNonHalal: z.boolean().default(false),
});

/** Creator changes Where / Craving; clears the shortlist and votes. */
export const PATCH = authed<IdCtx>(async (req, s, { params }) => {
  const plan = await plans().editPlan((await params).id, s, await body(req, Edit));
  return NextResponse.json({ kind: plan.kind, cuisine: plan.cuisine, includeNonHalal: plan.includeNonHalal });
});

export const DELETE = authed<IdCtx>(async (_req, s, { params }) => {
  await plans().remove((await params).id, s);
  return NextResponse.json({ ok: true });
});
