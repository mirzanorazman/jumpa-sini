import { NextResponse } from "next/server";
import { type IdCtx, authed, plans } from "@/lib/api";
import { routeMatrix, textSearch } from "@/lib/google";
import { mockRouteMatrix, mockTextSearch } from "@/lib/google-mock";

const useMock = process.env.GOOGLE_MOCK === "1" && !process.env.VERCEL;

export const POST = authed<IdCtx>(async (_req, _s, { params }) => {
  const deps = useMock ? { textSearch: mockTextSearch, routeMatrix: mockRouteMatrix } : { textSearch, routeMatrix };
  const plan = await plans().search((await params).id, deps);
  return NextResponse.json({ count: plan.shortlist.length, note: plan.searchNote });
});
