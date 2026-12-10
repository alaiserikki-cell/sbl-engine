import { NextResponse } from "next/server";
import { LlmError, isMock, modelName } from "@/lib/llm";
import { analyze, evaluate, generateAsset, pickChannels, writeNextMoves } from "@/lib/tasks";

export const maxDuration = 120;

export async function GET() {
  return NextResponse.json({ mock: isMock(), model: isMock() ? null : modelName() });
}

export async function POST(req: Request) {
  const body = await req.json();
  try {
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
  } catch (e) {
    const msg = e instanceof LlmError ? e.message : "Unexpected server error.";
    // Log only the error type: SDK messages can echo request headers (the API key).
    if (!(e instanceof LlmError)) console.error("[llm route]", (e as Error)?.name ?? "Error");
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
