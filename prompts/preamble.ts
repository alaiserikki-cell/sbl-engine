import type { CampaignInput } from "@/lib/types";

const DEFAULT_VOICE =
  "confident, direct, practical, benefit-led; plain words; short sentences";

/** BRAND_PREAMBLE: prepended (with the brief) to every generation prompt so prompt caching can reuse it. */
export function brandPreamble(i: CampaignInput): string {
  const extraBanned = i.bannedWords.trim() ? `\nAlso banned for this brand: ${i.bannedWords.trim()}.` : "";
  return `You write for ${i.brandName}: ${i.brandDescription}.
Audience: ${i.audience}. Campaign objective: ${i.objective || "inbound leads"}.
Use ONLY the facts in the CONTENT BRIEF for numbers, names, quotes and claims.
Never invent, round or reword a statistic. If a number is not in the brief, do not use it.
Respect the brief's "do not claim" list.
Voice: ${i.voice.trim() || DEFAULT_VOICE}.
Banned: hype words (revolutionary, game-changing, unlock, seamless, skyrocket), fake urgency,
engagement bait, misleading claims, more than one emoji, all-caps shouting.${extraBanned}
Every asset carries one concrete takeaway from the brief and exactly one call to action.
Output must be ready to publish with no placeholders except {TRACKING_URL}.
Return valid JSON only, matching the schema given.
Before answering, check every number and name against the brief and fix any mismatch.`;
}
