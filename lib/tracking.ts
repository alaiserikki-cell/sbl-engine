import { CHANNEL_LABEL, type Asset, type Campaign, type Channel, type TrackingLink } from "./types";
import { slugify } from "./util";

const PLATFORM: Record<Channel, string> = {
  linkedin: "linkedin", email: "newsletter", short_video: "shorts", x: "x", carousel: "linkedin", community: "community",
};
const MEDIUM: Record<Channel, string> = {
  linkedin: "organic_social", email: "email", short_video: "video", x: "organic_social", carousel: "organic_social", community: "community",
};
const SOURCE_LABEL: Record<Channel, string> = {
  linkedin: "LinkedIn: first-comment link",
  email: "Newsletter: main link",
  short_video: "Short video: caption link",
  x: "X thread: last-post link",
  carousel: "Carousel: caption link",
  community: "Community post: link",
};

export function utmUrl(c: Campaign, a: Asset): string {
  const base = c.input.canonicalUrl || "https://sbl.so";
  const u = new URL(base);
  u.searchParams.set("utm_source", PLATFORM[a.channel]);
  u.searchParams.set("utm_medium", MEDIUM[a.channel]);
  u.searchParams.set("utm_campaign", slugify(c.input.campaignName || c.name));
  u.searchParams.set("utm_content", `${a.channel}-${a.id}`);
  return u.toString();
}

/** buildTracking: UTM URL + /r/{code} short link for one approved asset. */
export function buildTracking(c: Campaign, a: Asset, origin: string): { link: TrackingLink; shortUrl: string } {
  const code = `${a.channel.replace("_", "").slice(0, 5)}-${a.id}`;
  const link: TrackingLink = { code, assetId: a.id, channel: a.channel, url: utmUrl(c, a), leadSource: `${a.channel}-${a.id}` };
  return { link, shortUrl: `${origin}/r/${code}` };
}

export type LeadSourceRow = { key: string; label: string; channel: Channel; assetId: string; kind: "link" | "comment-keyword" };

/** Lead-source map: utm_content -> readable label, plus the LinkedIn comment keyword as its own source. */
export function leadSourceMap(c: Campaign): LeadSourceRow[] {
  const rows: LeadSourceRow[] = [];
  for (const l of c.links) {
    const a = c.assets.find((x) => x.id === l.assetId);
    if (!a || a.status !== "approved") continue;
    rows.push({ key: l.leadSource, label: SOURCE_LABEL[l.channel], channel: l.channel, assetId: l.assetId, kind: "link" });
    if (a.channel === "linkedin" && a.content?.keyword) {
      rows.push({
        key: `linkedin-comment-${a.content.keyword}`,
        label: `LinkedIn: comment keyword "${a.content.keyword}"`,
        channel: "linkedin",
        assetId: a.id,
        kind: "comment-keyword",
      });
    }
  }
  return rows;
}

export const channelLabel = (ch: Channel) => CHANNEL_LABEL[ch];
