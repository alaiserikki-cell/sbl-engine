import { NextResponse } from "next/server";
import { store } from "@/lib/clickStore";

export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const url = store.links.get(code);
  if (!url) return new NextResponse("Unknown or expired tracking link.", { status: 404 });
  store.clicks.set(code, (store.clicks.get(code) ?? 0) + 1);
  return NextResponse.redirect(url, 302);
}
