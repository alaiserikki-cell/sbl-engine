import { NextResponse } from "next/server";
import { activeProvider, ClaudeError, KeyRejectedError, mockReason } from "@/lib/claude";
import { analyze, evaluate, generateAsset, pickChannels, writeNextMoves } from "@/lib/tasks";

export const maxDuration = 120;

export async function GET() {
  const reason = mockReason();
  return NextResponse.json({ mock: reason !== null, reason, provider: activeProvider() });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function run(body: any) {
    switch (body.task) {
      case "analyze":
        return NextResponse.json({ brief: await analyze(body.input) });
      case "channels":
        return NextResponse.json({ plan: await pickChannels(body.input, body.brief) });
      case "generate":
        return NextResponse.json({
          content: await generateAsset(body.input, body.brief, body.plan, body.feedback ?? [], body.version ?? 1),
        });
      case "evaluate":
        return NextResponse.json(await evaluate(body.input, body.brief, body.channel, body.content, body.version ?? 1));
      case "next_moves":
        return NextResponse.json({ moves: await writeNextMoves(body.input, body.picked, body.metricsTable) });
      default:
        return NextResponse.json({ error: "Unknown task" }, { status: 400 });
    }
}

export async function POST(req: Request) {
  const body = await req.json();
  try {
    try {
      return await run(body);
    } catch (e) {
      // Key rejected: serve this request from the labelled mock instead of failing the demo.
      if (e instanceof KeyRejectedError) return await run(body);
      throw e;
    }
  } catch (e) {
    const msg = e instanceof ClaudeError ? e.message : "Unexpected server error.";
    // Log only the error type: SDK messages can echo request details.
    if (!(e instanceof ClaudeError)) console.error("[claude route]", (e as Error)?.name ?? "Error");
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
