import { NextResponse } from "next/server";
import { type IdCtx, authed, plans } from "@/lib/api";

/** Poll cheaply: `?rev=N` returns {unchanged:true} when nothing changed (1 Redis read). */
export const GET = authed<IdCtx>(async (req, s, { params }) => {
  const { id } = await params;
  const p = plans();
  const since = new URL(req.url).searchParams.get("rev");
  if (since !== null && Number(since) === (await p.rev(id))) {
    return NextResponse.json({ unchanged: true });
  }
  return NextResponse.json(await p.view(id, s));
});

export const DELETE = authed<IdCtx>(async (_req, s, { params }) => {
  await plans().remove((await params).id, s);
  return NextResponse.json({ ok: true });
});
