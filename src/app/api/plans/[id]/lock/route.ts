import { NextResponse } from "next/server";
import { type IdCtx, authed, plans } from "@/lib/api";

export const POST = authed<IdCtx>(async (_req, s, { params }) => {
  const plan = await plans().lock((await params).id, s);
  return NextResponse.json({ lockedPlaceId: plan.lockedPlaceId });
});
