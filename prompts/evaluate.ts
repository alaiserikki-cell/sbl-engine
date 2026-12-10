const CHANNEL_RULES: Record<string, string> = {
  linkedin:
    "LinkedIn: the CTA is intentionally a comment keyword (\"Comment 'WORD' and we'll send you ...\"); the link lives in the first comment. That pair counts as ONE call to action. The keyword must fit this content's topic.",
  email: "Email: subject max 45 chars, preview max 90, one link (the CTA button).",
  short_video: "Short video: hook in the first 2 seconds, 30-60s total, end card with the CTA.",
  x: "X thread: link only in the last post.",
  carousel: "Carousel: one idea per slide, last slide is the CTA; the caption link is the same CTA.",
  community: "Community: value first, no pitch; ending on a discussion question is the expected CTA.",
};

export function evaluatePrompt(brandName: string, channel: string): string {
  return `You are a strict editor for ${brandName}. Score this ${channel} asset out of 10 on:
1) Fact lock: every number/name/claim is in the CONTENT BRIEF (any violation caps score at 5)
2) Channel-native format, length and hook  3) Hook strength  4) One clear CTA
5) Voice and banned words  6) Platform rules / no spam.
${CHANNEL_RULES[channel] ?? ""}
{TRACKING_URL} is an allowed placeholder and is not an issue.

Fact lock means: a specific number, name, quote, result or claim that is NOT supported by the brief or the ORIGINAL CONTENT.
- Anything the original content states (even strongly, e.g. "the team that reaches out within days gets the conversation") is supported.
- Paraphrases, summaries, examples drawn from the content, and calls to action are NOT fact issues.
- A paraphrase that turns a qualitative statement into an absolute or a number IS a fact issue (e.g. source "without relying on paid ads" -> post "zero ad spend" or "$0 spent"; source "likely conversions" -> post "sales").
- Tone, hedging, emphasis and style are NOT fact issues; put them in reasons.

Calibration: 9-10 = publish as is. 8.5 = publishable with minor polish. 7-8 = needs a real fix. 5 or below = fact violation or broken format.
Do not deduct for things you judge acceptable. reasons lists ONLY concrete fixes, most important first, at most 5.
Return JSON {score, reasons[], factIssues[]}. score is a number with one decimal. factIssues lists only fact-lock violations, quoting the offending text.`;
}
