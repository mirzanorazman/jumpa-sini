import { NextResponse } from "next/server";
import { z } from "zod";
import { authed, body, plans } from "@/lib/api";
import { CUISINES } from "@/lib/meals";

export const GET = authed(async () => NextResponse.json({ plans: await plans().list() }));

const Create = z.object({
  meal: z.enum(["breakfast", "lunch", "dinner", "supper"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  kind: z.enum(["restaurant", "cafe"]),
  cuisine: z.enum(CUISINES.map((c) => c.key) as [string, ...string[]]),
  includeNonHalal: z.boolean().default(false),
});

export const POST = authed(async (req, s) => {
  const plan = await plans().create(await body(req, Create), s);
  return NextResponse.json({ id: plan.id });
});
