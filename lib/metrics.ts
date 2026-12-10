import { CHANNEL_LABEL, type Asset, type Campaign, type Channel, type MetricRow } from "./types";
import { hashSeed, rng } from "./util";

const RANGES: Record<Channel, { imp: [number, number]; com: [number, number]; leads: [number, number] }> = {
  linkedin: { imp: [1800, 4200], com: [12, 40], leads: [4, 14] },
  email: { imp: [900, 1600], com: [0, 4], leads: [3, 9] },
  short_video: { imp: [2500, 7000], com: [5, 25], leads: [1, 5] },
  x: { imp: [600, 2000], com: [2, 12], leads: [0, 3] },
  carousel: { imp: [1500, 3500], com: [6, 20], leads: [2, 7] },
  community: { imp: [300, 900], com: [8, 30], leads: [1, 5] },
};

const between = (r: () => number, [lo, hi]: [number, number]) => Math.round(lo + r() * (hi - lo));

/** simulateMetrics: seeded per asset so numbers are stable. Clicks come from /r and are tracked. */
export function simulateMetrics(assets: Asset[], trackedClicks: Record<string, number>): MetricRow[] {
  return assets
    .filter((a) => a.status === "approved")
    .map((a) => {
      const r = rng(hashSeed(a.id));
      const R = RANGES[a.channel];
      return {
        assetId: a.id,
        channel: a.channel,
        impressions: between(r, R.imp),
        comments: between(r, R.com),
        leads: between(r, R.leads),
        clicks: trackedClicks[a.id] ?? 0,
        origin: { clicks: "tracked", rest: "simulated" },
      };
    });
}

/** Simulated share of LinkedIn leads that came from the comment keyword. */
export const keywordLeads = (row: MetricRow) => (row.channel === "linkedin" ? Math.round(row.leads * 0.6) : 0);

export type ChannelAgg = { channel: Channel; impressions: number; clicks: number; comments: number; leads: number; ctr: number; lpi: number; kwLeads: number };

export function byChannel(rows: MetricRow[]): ChannelAgg[] {
  const m = new Map<Channel, ChannelAgg>();
  for (const r of rows) {
    const a = m.get(r.channel) ?? { channel: r.channel, impressions: 0, clicks: 0, comments: 0, leads: 0, ctr: 0, lpi: 0, kwLeads: 0 };
    a.impressions += r.impressions;
    a.clicks += r.clicks;
    a.comments += r.comments;
    a.leads += r.leads;
    a.kwLeads += keywordLeads(r);
    m.set(r.channel, a);
  }
  return [...m.values()].map((a) => ({ ...a, ctr: a.impressions ? a.clicks / a.impressions : 0, lpi: a.impressions ? a.leads / a.impressions : 0 }));
}

export function metricsTable(rows: ChannelAgg[]): string {
  return [
    "Channel | Impressions (simulated) | Clicks (tracked) | CTR | Comments (simulated) | Leads (simulated) | Comment-keyword leads (simulated)",
    ...rows.map(
      (r) =>
        `${CHANNEL_LABEL[r.channel]} | ${r.impressions} | ${r.clicks} | ${(r.ctr * 100).toFixed(2)}% | ${r.comments} | ${r.leads} | ${r.kwLeads}`,
    ),
  ].join("\n");
}

export const metricsFingerprint = (c: Campaign) => JSON.stringify(c.metrics.map((m) => [m.assetId, m.clicks]));
