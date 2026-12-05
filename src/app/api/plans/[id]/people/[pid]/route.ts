import { NextResponse } from "next/server";
import { authed, plans } from "@/lib/api";

type Ctx = { params: Promise<{ id: string; pid: string }> };

export const DELETE = authed<Ctx>(async (_req, s, { params }) => {
  const { id, pid } = await params;
  await plans().removePerson(id, s, pid);
  return NextResponse.json({ ok: true });
});
