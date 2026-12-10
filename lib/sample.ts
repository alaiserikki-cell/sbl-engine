import type { CampaignInput } from "./types";

export const SAMPLE_INPUT: CampaignInput = {
  content: `Title: Why signal-based outbound beats list-based outbound
Most outbound still starts with a purchased list filtered by job title and company size. The
problem: a title tells you who someone is, not whether they need you now. Signal-based outbound
starts from events instead: a new funding round, a fresh VP of Sales, a competitor's customer
complaining in public, a hiring spree for SDRs. Each signal is a reason to reach out this week.
Three habits make it work. First, pick two or three signals that genuinely predict need for your
product and ignore the rest. Second, write the first message about the signal, not about you.
Third, let speed win: the team that reaches out within days of the signal gets the conversation.`,
  contentType: "Blog article",
  brandName: "SBL.so",
  brandDescription: "an AI SDR for LinkedIn outreach",
  voice: "",
  bannedWords: "",
  audience: "founders and sales leaders at B2B SaaS companies with 10–200 people",
  objective: "inbound leads",
  canonicalUrl: "https://sbl.so/blog",
  campaignName: "signal-outbound",
};

export const EMPTY_INPUT: CampaignInput = {
  content: "",
  contentType: "Blog article",
  brandName: "SBL.so",
  brandDescription: "an AI SDR for LinkedIn outreach",
  voice: "",
  bannedWords: "",
  audience: "",
  objective: "inbound leads",
  canonicalUrl: "",
  campaignName: "",
};
