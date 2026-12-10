export const ANALYZE = `Read the ORIGINAL CONTENT. Extract a CONTENT BRIEF as JSON: {title, summary (2 sentences),
keyPoints (5-8, one line each), quotes [{text, speaker}], stats [{value, claim, source}]
(only numbers that appear in the content, with the exact sentence as source), doNotClaim
(claims a writer might be tempted to make that the content does NOT support), primaryCta}.
Do not add facts from outside the content. If the content has no quotes or no numbers, return empty arrays.
Key points keep the content's own claims and wording strength: if the content asserts something, the key point asserts it too.
doNotClaim lists only claims that go BEYOND the content (invented numbers, results, customers, guarantees the content does not make).
A doNotClaim item must never contradict or forbid something the content itself says.
primaryCta: one short action for a reader of this content (e.g. "Read the full article"), never "none".
Return JSON only, no prose and no code fences.`;
