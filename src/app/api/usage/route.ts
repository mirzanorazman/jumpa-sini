import { NextResponse } from "next/server";
import { authed } from "@/lib/api";
import { usage } from "@/lib/budget";
import { getStore } from "@/lib/store";

/** How much of this month's free Google allowance the group has used. */
export const GET = authed(async () => NextResponse.json(await usage(getStore())));
