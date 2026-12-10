import { NextResponse } from "next/server";
import { store } from "@/lib/clickStore";

/** Register short codes -> UTM URLs. Idempotent; the client re-registers whenever it opens Track. */
export async function POST(req: Request) {
  const { links } = (await req.json()) as { links: { code: string; url: string }[] };
  for (const l of links ?? []) {
    if (/^[a-z0-9-]{3,40}$/i.test(l.code) && /^https?:\/\//.test(l.url)) store.links.set(l.code, l.url);
  }
  return NextResponse.json({ ok: true, registered: links?.length ?? 0 });
}

/** Click counts for the given codes. */
export async function GET(req: Request) {
  const codes = new URL(req.url).searchParams.get("codes")?.split(",") ?? [];
  const clicks = Object.fromEntries(codes.map((c) => [c, store.clicks.get(c) ?? 0]));
  return NextResponse.json({ clicks });
}
