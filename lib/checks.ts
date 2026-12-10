import type { CampaignInput, Channel, ContentBrief } from "./types";

const HYPE = ["revolutionary", "game-changing", "game changing", "unlock", "seamless", "skyrocket"];
const CAPS_OK = new Set(["SDR", "SDRS", "B2B", "SAAS", "CEO", "CRM", "URL", "ROI", "TRACKING_URL", "CTA", "FAQ", "GTM"]);

/** All human-readable strings in an asset, excluding numeric scene timings. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function collectText(v: any, key = ""): string[] {
  if (typeof v === "string") return [v];
  if (typeof v === "number") return key === "seconds" ? [] : [String(v)];
  if (Array.isArray(v)) return v.flatMap((x) => collectText(x, key));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => collectText(x, k));
  return [];
}

function numbersIn(s: string): string[] {
  return (s.replace(/(\d),(\d{3})\b/g, "$1$2").match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", "."));
}

export type CodeCheck = { reasons: string[]; factIssues: string[]; cap: number };

/** Deterministic guardrails that run alongside the model's evaluate pass. */
export function codeChecks(
  channel: Channel,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  content: any,
  input: CampaignInput,
  brief: ContentBrief,
): CodeCheck {
  const reasons: string[] = [];
  const factIssues: string[] = [];
  let cap = 10;
  const all = collectText(content).join("\n");
  const lower = all.toLowerCase();

  const banned = [
    ...HYPE,
    ...input.bannedWords
      .split(/[,\n]/)
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean),
  ];
  const hits = banned.filter((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i").test(lower));
  if (hits.length) {
    reasons.push(`Banned word(s) used: ${hits.join(", ")}.`);
    cap = Math.min(cap, 7);
  }

  const emoji = all.match(/\p{Extended_Pictographic}/gu) ?? [];
  if (emoji.length > 1) {
    reasons.push(`Uses ${emoji.length} emoji; max is one.`);
    cap = Math.min(cap, 8);
  }

  const shouting = (all.match(/\b[A-Z]{4,}\b/g) ?? []).filter(
    (w) => !CAPS_OK.has(w) && !(channel === "linkedin" && w === content?.keyword),
  );
  if (shouting.length) {
    reasons.push(`All-caps words: ${[...new Set(shouting)].join(", ")}.`);
    cap = Math.min(cap, 8);
  }

  // Fact lock: every number in the asset must appear in the source content or the brief.
  const known = new Set([
    ...numbersIn(input.content),
    ...numbersIn(JSON.stringify(brief)),
    ...numbersIn(input.audience),
    ...numbersIn(input.brandName),
    ...numbersIn(input.canonicalUrl),
  ]);
  const invented = [...new Set(numbersIn(all))].filter((n) => !known.has(n));
  // Small list/ordinal numbers (1-9) are allowed (e.g. "3 habits" stems from the content; "1/" in threads).
  const realInvented = invented.filter((n) => Number(n) >= 10 || n.includes("."));
  if (realInvented.length) {
    factIssues.push(`Number(s) not in the source: ${realInvented.join(", ")}.`);
    cap = Math.min(cap, 5);
  }

  if (channel === "linkedin") {
    if (/https?:\/\/|\{TRACKING_URL\}|www\./i.test(content.body ?? "")) {
      reasons.push("LinkedIn body contains a link; move it to the first comment.");
      cap = Math.min(cap, 6);
    }
    const hookWords = String(content.hook ?? "").trim().split(/\s+/).length;
    if (hookWords >= 12) reasons.push(`Hook is ${hookWords} words; keep it under 12.`);
    const words = String(content.body ?? "").trim().split(/\s+/).length;
    if (words < 90 || words > 185) reasons.push(`Body is ${words} words; target 100-170.`);
  }
  if (channel === "email") {
    if (String(content.subject ?? "").length > 45) reasons.push("Subject line is over 45 characters.");
    if (String(content.preview ?? "").length > 90) reasons.push("Preview text is over 90 characters.");
    if (/https?:\/\//i.test(content.body ?? "")) reasons.push("Email body contains a second link; keep one link (the CTA).");
  }
  if (channel === "x" && Array.isArray(content.posts)) {
    const early = content.posts.slice(0, -1).some((p: string) => /https?:\/\/|\{TRACKING_URL\}/i.test(p));
    if (early) reasons.push("Link appears before the last post of the thread.");
    const long = content.posts.filter((p: string) => p.length > 280).length;
    if (long) reasons.push(`${long} post(s) exceed 280 characters.`);
  }
  if (channel === "short_video" && Array.isArray(content.scenes)) {
    const total = content.scenes.reduce((a: number, s: { seconds: number }) => a + (Number(s.seconds) || 0), 0);
    if (total < 30 || total > 60) reasons.push(`Script runs ${total}s; target 30-60s.`);
  }
  return { reasons, factIssues, cap };
}
