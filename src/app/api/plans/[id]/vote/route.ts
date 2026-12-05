import { NextResponse } from "next/server";
import { z } from "zod";
import { type IdCtx, authed, body, plans } from "@/lib/api";

const Vote = z.object({ placeId: z.string().min(1).max(300), on: z.boolean() });

export const POST = authed<IdCtx>(async (req, s, { params }) => {
  const { placeId, on } = await body(req, Vote);
  await plans().vote((await params).id, s, placeId, on);
  return NextResponse.json({ ok: true });
});
