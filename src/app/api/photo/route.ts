import { NextResponse } from "next/server";
import { authed } from "@/lib/api";
import { tryConsume } from "@/lib/budget";
import { photoUri } from "@/lib/google";
import { getStore } from "@/lib/store";

/** Expanded-card photo. Redirects to Google's short-lived image URL; counted against the photo budget. */
export const GET = authed(async (req) => {
  const name = new URL(req.url).searchParams.get("name") ?? "";
  if (!/^places\/[\w-]+\/photos\/[\w-]+$/.test(name)) {
    return NextResponse.json({ error: "Bad photo name" }, { status: 400 });
  }
  const store = getStore();
  const cacheKey = `cache:photo:${name}`;
  let uri = await store.get<string>(cacheKey);
  if (!uri) {
    if (!(await tryConsume(store, "photos", 1))) {
      return NextResponse.json({ error: "Photo limit reached for today" }, { status: 429 });
    }
    uri = await photoUri(name);
    await store.set(cacheKey, uri, 6 * 3600);
  }
  return NextResponse.redirect(uri, { headers: { "Cache-Control": "private, max-age=3600" } });
});
