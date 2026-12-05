import { NextResponse } from "next/server";
import { type IdCtx, authed, plans } from "@/lib/api";
import { tryConsume } from "@/lib/budget";
import { photoUri } from "@/lib/google";
import { hit } from "@/lib/ratelimit";
import { getStore } from "@/lib/store";

/**
 * Expanded-card photo. Redirects to Google's short-lived image URL; counted against the photo budget.
 * Only photos on this plan's shortlist, so made-up names can't burn the budget.
 */
export const GET = authed<IdCtx>(async (req, s, { params }) => {
  const { id } = await params;
  const name = new URL(req.url).searchParams.get("name") ?? "";
  if (!/^places\/[\w-]+\/photos\/[\w-]+$/.test(name)) {
    return NextResponse.json({ error: "Bad photo name" }, { status: 400 });
  }
  if (!(await plans().hasPhoto(id, name))) {
    return NextResponse.json({ error: "That photo isn't on this plan" }, { status: 404 });
  }
  const store = getStore();
  const cacheKey = `cache:photo:${name}`;
  let uri = await store.get<string>(cacheKey);
  if (!uri) {
    if (!(await hit(store, "photo", s.deviceId))) {
      return NextResponse.json({ error: "Too many photos this hour" }, { status: 429 });
    }
    if (!(await tryConsume(store, "photos", 1))) {
      return NextResponse.json({ error: "Photo limit reached for today" }, { status: 429 });
    }
    uri = await photoUri(name);
    await store.set(cacheKey, uri, 6 * 3600);
  }
  return NextResponse.redirect(uri, { headers: { "Cache-Control": "private, max-age=3600" } });
});
