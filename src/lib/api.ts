import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "./auth";
import { GoogleError } from "./google";
import { PlanError, Plans } from "./plans";
import { RateLimitError } from "./ratelimit";
import { SearchBudgetError } from "./search";
import type { Session } from "./session";
import { getStore } from "./store";

export const plans = () => new Plans(getStore());

/** Wrap an authed route handler: session check + consistent JSON errors. */
export function authed<C>(fn: (req: Request, s: Session, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    const s = await requireSession();
    if (s instanceof NextResponse) return s;
    try {
      return await fn(req, s, ctx);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export function errorResponse(e: unknown) {
  if (e instanceof PlanError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof RateLimitError) return NextResponse.json({ error: e.message }, { status: 429 });
  if (e instanceof SearchBudgetError) return NextResponse.json({ error: e.message }, { status: 429 });
  if (e instanceof z.ZodError) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  if (e instanceof GoogleError) {
    console.error(e);
    return NextResponse.json({ error: "Google Maps request failed. Check the API key setup." }, { status: 502 });
  }
  console.error(e);
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}

export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  return schema.parse(await req.json().catch(() => ({})));
}

export type IdCtx = { params: Promise<{ id: string }> };
