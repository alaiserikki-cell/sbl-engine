export const CHANNELS_PROMPT = `Given the CONTENT BRIEF, audience and objective, rank 3-5 channels from: linkedin, email,
short_video, x, carousel, community. For each return {channel, why (one line tied to where
this audience is active and to the objective), format, hookAngle, cta, bestTime, rank}.
For a B2B sales audience LinkedIn is usually first; justify it, don't assume it. For community,
name the type of community and the rule to respect (value first, no link-dumping).
Return JSON only: {"channels": [ ... ]} with rank 1 = best.`;
