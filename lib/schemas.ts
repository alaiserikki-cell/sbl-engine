import { z } from "zod";
import { CHANNELS, type Channel } from "./types";

const str = z.string().min(1);

export const BriefSchema = z.object({
  title: str,
  summary: str,
  keyPoints: z.array(str).min(1),
  quotes: z.array(z.object({ text: str, speaker: z.string().nullish().transform((v) => v ?? undefined) })),
  stats: z.array(z.object({ value: str, claim: str, source: str })),
  doNotClaim: z.array(str),
  primaryCta: str,
});

export const ChannelPlanSchema = z.object({
  channels: z
    .array(
      z.object({
        channel: z.enum(CHANNELS),
        why: str,
        format: str,
        hookAngle: str,
        cta: str,
        bestTime: str,
        rank: z.number().int(),
      }),
    )
    .min(3)
    .max(5),
});

export const LinkedInSchema = z.object({
  hook: str,
  body: str,
  cta: str,
  keyword: str.transform((k) => k.replace(/[^A-Za-z]/g, "").toUpperCase()),
  hashtags: z.array(str).min(1).max(5),
  firstComment: str,
});

export const EmailSchema = z.object({
  subject: str,
  preview: str,
  body: str,
  ctaLabel: str,
  ctaUrl: str,
  signoff: str,
});

export const ShortVideoSchema = z.object({
  logline: str,
  scenes: z
    .array(z.object({ seconds: z.coerce.number(), onScreenText: z.string(), voiceover: z.string(), visual: str }))
    .min(3),
  caption: str,
  cta: str,
});

export const XSchema = z.object({ posts: z.array(str).min(5).max(7) });

export const CarouselSchema = z.object({
  slides: z.array(z.object({ title: str, body: z.string() })).min(6).max(8),
  caption: str,
});

export const CommunitySchema = z.object({
  communityType: str,
  title: str,
  body: str,
  takeaways: z.array(str).length(3),
  question: str,
  link: z.string().nullish(),
});

export const ASSET_SCHEMAS: Record<Channel, z.ZodTypeAny> = {
  linkedin: LinkedInSchema,
  email: EmailSchema,
  short_video: ShortVideoSchema,
  x: XSchema,
  carousel: CarouselSchema,
  community: CommunitySchema,
};

export const EvalSchema = z.object({
  score: z.coerce.number().min(0).max(10),
  reasons: z.array(z.string()),
  factIssues: z.array(z.string()),
});

export const NextMovesSchema = z.object({
  moves: z.array(
    z.object({ rule: str, action: str, why: str, metricsUsed: z.array(z.string()) }),
  ),
});
