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

/** /r/{code} (rewritten here): count the click and redirect. Otherwise: click counts for ?codes=. */
export async function GET(req: Request) {
  const { pathname, searchParams: params } = new URL(req.url);
  // A rewrite may hand us the original /r/{code} URL, or /api/links?r={code}.
  const code = pathname.match(/^\/r\/([^/]+)$/)?.[1] ?? params.get("r");
  if (code !== null) {
    const url = store.links.get(code);
    if (!url) return new NextResponse("Unknown or expired tracking link.", { status: 404 });
    store.clicks.set(code, (store.clicks.get(code) ?? 0) + 1);
    return NextResponse.redirect(url, 302);
  }
  const codes = params.get("codes")?.split(",") ?? [];
  const clicks = Object.fromEntries(codes.map((c) => [c, store.clicks.get(c) ?? 0]));
  return NextResponse.json({ clicks });
}
