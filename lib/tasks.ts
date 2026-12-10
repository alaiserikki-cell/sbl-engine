import "server-only";
import { callJSON, isMock } from "./claude";
import { codeChecks } from "./checks";
import * as mock from "./mock";
import { ASSET_SCHEMAS, BriefSchema, ChannelPlanSchema, EvalSchema, NextMovesSchema } from "./schemas";
import type { CampaignInput, Channel, ChannelPlan, ContentBrief, NextMove } from "./types";
import { brandPreamble } from "@/prompts/preamble";
import { ANALYZE } from "@/prompts/analyze";
import { CHANNELS_PROMPT } from "@/prompts/channels";
import { LINKEDIN } from "@/prompts/linkedin";
import { EMAIL } from "@/prompts/email";
import { SHORT_VIDEO } from "@/prompts/short_video";
import { X_THREAD } from "@/prompts/x";
import { CAROUSEL } from "@/prompts/carousel";
import { COMMUNITY } from "@/prompts/community";
import { evaluatePrompt } from "@/prompts/evaluate";
import { NEXT_MOVES } from "@/prompts/next_moves";

const CHANNEL_PROMPTS: Record<Channel, string> = {
  linkedin: LINKEDIN,
  email: EMAIL,
  short_video: SHORT_VIDEO,
  x: X_THREAD,
  carousel: CAROUSEL,
  community: COMMUNITY,
};

const briefBlock = (b: ContentBrief) => `CONTENT BRIEF:\n${JSON.stringify(b, null, 2)}`;
/** Stable, cacheable prefix: BRAND_PREAMBLE first, then the brief. */
const stablePrefix = (i: CampaignInput, b: ContentBrief) => `${brandPreamble(i)}\n\n${briefBlock(b)}`;

export async function analyze(input: CampaignInput): Promise<ContentBrief> {
  if (isMock()) return mock.analyze(input);
  return callJSON({
    system:
      "You are a careful content analyst. You extract only what the source says. Return valid JSON only.",
    task: `${ANALYZE}\n\nContent type: ${input.contentType}\n\nORIGINAL CONTENT:\n<<<\n${input.content}\n>>>`,
    schema: BriefSchema,
  });
}

export async function pickChannels(input: CampaignInput, brief: ContentBrief): Promise<ChannelPlan[]> {
  if (isMock()) return mock.pickChannels(input);
  const out = await callJSON({
    system: stablePrefix(input, brief),
    task: `${CHANNELS_PROMPT}\n\nAudience: ${input.audience}\nObjective: ${input.objective}`,
    schema: ChannelPlanSchema,
  });
  const seen = new Set<Channel>();
  return out.channels
    .filter((c) => (seen.has(c.channel) ? false : (seen.add(c.channel), true)))
    .sort((a, b) => a.rank - b.rank)
    .map((c, i) => ({ ...c, rank: i + 1, included: true }));
}

export async function generateAsset(
  input: CampaignInput,
  brief: ContentBrief,
  plan: ChannelPlan,
  feedback: string[] = [],
  version = 1,
): Promise<unknown> {
  if (isMock()) return mock.generateAsset(input, brief, plan.channel, version);
  const fb = feedback.length
    ? `\n\nAn editor rejected the previous draft. Fix every point:\n- ${feedback.join("\n- ")}`
    : "";
  return callJSON({
    system: stablePrefix(input, brief),
    task: `${CHANNEL_PROMPTS[plan.channel]}\n\nCHANNEL PLAN: format=${plan.format}; hook angle=${plan.hookAngle}; cta=${plan.cta}. If the plan's CTA conflicts with the format rules above, follow the format rules.${fb}`,
    schema: ASSET_SCHEMAS[plan.channel],
  });
}

export async function evaluate(
  input: CampaignInput,
  brief: ContentBrief,
  channel: Channel,
  content: unknown,
  version = 1,
): Promise<{ score: number; reasons: string[]; factIssues: string[] }> {
  const code = codeChecks(channel, content, input, brief);
  const ai = isMock()
    ? mock.evaluate(version)
    : await callJSON({
        system: stablePrefix(input, brief),
        task: `${evaluatePrompt(input.brandName, channel)}\n\nORIGINAL CONTENT:\n<<<\n${input.content}\n>>>\n\nASSET (${channel}):\n${JSON.stringify(content, null, 2)}`,
        schema: EvalSchema,
        effort: "low",
      });
  const factIssues = [...ai.factIssues, ...code.factIssues];
  let score = Math.min(ai.score, code.cap);
  if (factIssues.length) score = Math.min(score, 5);
  return {
    score: Math.round(score * 10) / 10,
    reasons: [...ai.reasons, ...code.reasons],
    factIssues,
  };
}

export type { PickedMove } from "./rules";
import type { PickedMove } from "./rules";

export async function writeNextMoves(
  input: CampaignInput,
  picked: PickedMove[],
  metricsTable: string,
): Promise<NextMove[]> {
  if (isMock()) return mock.nextMoves(picked);
  const out = await callJSON({
    system: `You are the growth analyst for ${input.brandName}. Return valid JSON only.`,
    task: `${NEXT_MOVES}\n\nMETRICS TABLE:\n${metricsTable}\n\nPICKED MOVES:\n${picked
      .map((p, i) => `${i + 1}. rule="${p.rule}" action template="${p.template}" facts: ${p.facts.join("; ")}`)
      .join("\n")}`,
    schema: NextMovesSchema,
    effort: "low",
  });
  return out.moves.slice(0, picked.length);
}
