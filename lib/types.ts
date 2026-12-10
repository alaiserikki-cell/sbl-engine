export const CHANNELS = ["linkedin", "email", "short_video", "x", "carousel", "community"] as const;
export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABEL: Record<Channel, string> = {
  linkedin: "LinkedIn",
  email: "Email",
  short_video: "Short video",
  x: "X thread",
  carousel: "Carousel",
  community: "Community",
};

export type CampaignInput = {
  content: string;
  contentType: string;
  brandName: string;
  brandDescription: string;
  voice: string;
  bannedWords: string;
  audience: string;
  objective: string;
  canonicalUrl: string;
  campaignName: string;
};

export type ContentBrief = {
  title: string;
  summary: string;
  keyPoints: string[];
  quotes: { text: string; speaker?: string }[];
  stats: { value: string; claim: string; source: string }[];
  doNotClaim: string[];
  primaryCta: string;
};

export type ChannelPlan = {
  channel: Channel;
  why: string;
  format: string;
  hookAngle: string;
  cta: string;
  bestTime: string;
  rank: number;
  included: boolean;
};

export type AssetStatus = "draft" | "approved" | "rejected" | "needs_human";

export type Asset = {
  id: string;
  channel: Channel;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  content: any;
  version: number;
  score?: number;
  reasons?: string[];
  factIssues?: string[];
  retries: number;
  status: AssetStatus;
  trackingUrl?: string;
  scheduledAt?: string;
  /** UI-only extras */
  scoreHistory?: number[];
  error?: string;
  busy?: string;
};

export type TrackingLink = { code: string; assetId: string; channel: Channel; url: string; leadSource: string };

export type MetricRow = {
  assetId: string;
  channel: Channel;
  impressions: number;
  clicks: number;
  comments: number;
  leads: number;
  origin: { clicks: "tracked" | "simulated"; rest: "simulated" };
};

export type NextMove = { rule: string; action: string; why: string; metricsUsed: string[] };

export type Campaign = {
  id: string;
  name: string;
  input: CampaignInput;
  brief?: ContentBrief;
  plan: ChannelPlan[];
  assets: Asset[];
  links: TrackingLink[];
  metrics: MetricRow[];
  nextMoves: NextMove[];
};
