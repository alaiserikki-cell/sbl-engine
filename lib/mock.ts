/**
 * Offline stand-ins for the model, used only when no API key is configured (MOCK MODE badge in the UI).
 * They build output from the input text only, so the fact lock still holds.
 */
import type { CampaignInput, Channel, ChannelPlan, ContentBrief, NextMove } from "./types";
import type { PickedMove } from "./rules";

function sentences(text: string): string[] {
  return text
    .replace(/^Title:.*$/m, "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
}

const clip = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…");

export function analyze(input: CampaignInput): ContentBrief {
  const title = input.content.match(/^Title:\s*(.+)$/m)?.[1]?.trim() ?? clip(sentences(input.content)[0] ?? "Untitled", 80);
  const s = sentences(input.content);
  return {
    title,
    summary: s.slice(0, 2).join(" "),
    keyPoints: s.slice(0, 7).map((x) => clip(x, 140)),
    quotes: [],
    stats: s
      .filter((x) => /\d/.test(x))
      .map((x) => ({ value: x.match(/\d[\d.,%]*/)![0], claim: clip(x, 100), source: x })),
    doNotClaim: [
      "Any reply-rate, conversion or revenue figure (the content gives none)",
      "Named customers, case studies or results",
      `That ${input.brandName} invented this approach`,
    ],
    primaryCta: `Read the full piece: ${title}`,
  };
}

export function pickChannels(input: CampaignInput): ChannelPlan[] {
  const a = input.audience;
  return [
    { channel: "linkedin", why: `${a} read and comment on LinkedIn daily; comments double as lead capture.`, format: "Text post + comment keyword", hookAngle: "Contrast: who they are vs. whether they need you now", cta: "Comment keyword", bestTime: "Tue-Thu 9:00", rank: 1, included: true },
    { channel: "email", why: "Newsletter readers already opted in, so one link converts to site visits.", format: "Newsletter issue", hookAngle: "The list problem in one line", cta: "Read the article", bestTime: "Tue 10:00", rank: 2, included: true },
    { channel: "short_video", why: "A 45-second explainer reaches busy founders on mobile between meetings.", format: "9:16 talking-head script", hookAngle: "One idea, said fast", cta: "Link in caption", bestTime: "Thu 18:00", rank: 3, included: true },
    { channel: "x", why: "Founders trade outbound tactics in threads; good for reach, weaker for leads.", format: "6-post thread", hookAngle: "Hot take on lists", cta: "Link in last post", bestTime: "Wed 12:00", rank: 4, included: false },
  ];
}

export function generateAsset(input: CampaignInput, b: ContentBrief, channel: Channel, version: number): unknown {
  const kp = b.keyPoints;
  const v = version > 1 ? " (tightened)" : "";
  switch (channel) {
    case "linkedin":
      return {
        hook: clip(b.title, 70),
        body: `${b.summary}\n\nHere is what the piece says${v}:\n\n${kp.slice(1, 5).map((k) => `→ ${k}`).join("\n")}\n\nPick the signals that predict need, lead with the signal, and move fast.`,
        cta: "Comment 'SIGNALS' and we'll send you the full article.",
        keyword: "SIGNALS",
        hashtags: ["#outbound", "#sales", "#B2BSaaS"],
        firstComment: `Full article: {TRACKING_URL} — the three habits, in detail.`,
      };
    case "email":
      return {
        subject: clip(b.title, 45),
        preview: clip(b.summary, 90),
        body: `${kp[0] ?? b.summary}\n\nThree takeaways:\n1. ${kp[1] ?? ""}\n2. ${kp[2] ?? ""}\n3. ${kp[3] ?? ""}\n\nWhy it matters: ${kp[4] ?? b.summary}`,
        ctaLabel: "Read the article",
        ctaUrl: "{TRACKING_URL}",
        signoff: `— The ${input.brandName} team`,
      };
    case "short_video":
      return {
        logline: clip(b.title, 90),
        scenes: [
          { seconds: 4, onScreenText: "A title isn't a reason", voiceover: clip(kp[0] ?? b.summary, 120), visual: "Founder to camera, tight crop" },
          { seconds: 8, onScreenText: "Start from signals", voiceover: clip(kp[1] ?? "", 140), visual: "B-roll: funding news, job posts" },
          { seconds: 8, onScreenText: "Pick 2-3 signals", voiceover: clip(kp[2] ?? "", 140), visual: "Text list builds on screen" },
          { seconds: 8, onScreenText: "Write about the signal", voiceover: clip(kp[3] ?? "", 140), visual: "Screen: a first message draft" },
          { seconds: 8, onScreenText: "Speed wins", voiceover: clip(kp[4] ?? "", 140), visual: "Calendar flipping to this week" },
          { seconds: 5, onScreenText: "Full article: link in caption", voiceover: "Read the full article, link in the caption.", visual: `End card with ${input.brandName} logo` },
        ],
        caption: `${clip(b.summary, 120)} Full article: {TRACKING_URL}`,
        cta: "Read the full article",
      };
    case "x":
      return { posts: [clip(b.title, 200), ...kp.slice(0, 4).map((k) => clip(k, 260)), `Full article: {TRACKING_URL}`] };
    case "carousel":
      return {
        slides: [{ title: clip(b.title, 50), body: "Swipe for the three habits." }, ...kp.slice(0, 6).map((k, i) => ({ title: `Point ${i + 1}`, body: clip(k, 160) })), { title: "Read the full article", body: "Link in the caption." }].slice(0, 8),
        caption: `${clip(b.summary, 150)} {TRACKING_URL}`,
      };
    case "community":
      return {
        communityType: "Founder/RevOps Slack community: value first, no link-dumping",
        title: `What signals do you actually act on?`,
        body: b.summary,
        takeaways: kp.slice(1, 4),
        question: "Which two signals have predicted need best for your team?",
        link: null,
      };
  }
}

export function evaluate(version: number) {
  // First draft scores just under the bar so the auto-retry path is visible in mock mode.
  return version === 1
    ? { score: 8.1, reasons: ["Hook is generic; lead with the contrast from the brief."], factIssues: [] }
    : { score: 9.0, reasons: [], factIssues: [] };
}

export function nextMoves(picked: PickedMove[]): NextMove[] {
  return picked.map((p) => ({ rule: p.rule, action: p.template, why: p.facts.join("; ") + ".", metricsUsed: p.facts }));
}
