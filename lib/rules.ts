import type { ChannelAgg } from "./metrics";
import { CHANNEL_LABEL, type ChannelPlan } from "./types";

export type PickedMove = { rule: string; template: string; facts: string[] };

const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
const L = (c: ChannelAgg) => CHANNEL_LABEL[c.channel];

/** recommendNext, step 1: rules pick up to 3 moves from the metrics. the model only writes them up. */
export function pickMoves(rows: ChannelAgg[], plan: ChannelPlan[]): PickedMove[] {
  if (!rows.length) return [];
  const moves: PickedMove[] = [];
  const byLpi = [...rows].sort((a, b) => b.lpi - a.lpi);
  const top = byLpi[0];
  const fmt = plan.find((p) => p.channel === top.channel)?.format ?? "post";

  moves.push({
    rule: "Highest leads per impression",
    template: `Double down: repost on ${L(top)} as a ${fmt} next week.`,
    facts: [`${L(top)} leads: ${top.leads} (simulated)`, `${L(top)} impressions: ${top.impressions} (simulated)`],
  });

  const clicked = rows.filter((r) => r.clicks > 0);
  if (clicked.length) {
    const hiCtr = [...clicked].sort((a, b) => b.ctr - a.ctr)[0];
    const leadsRank = [...rows].sort((a, b) => b.leads - a.leads).findIndex((r) => r.channel === hiCtr.channel);
    if (leadsRank >= Math.floor(rows.length / 2)) {
      moves.push({
        rule: "High CTR, low leads",
        template: `Fix the landing step for ${L(hiCtr)}: the content gets clicks but doesn't convert.`,
        facts: [`${L(hiCtr)} CTR: ${pct(hiCtr.ctr)} (tracked clicks: ${hiCtr.clicks})`, `${L(hiCtr)} leads: ${hiCtr.leads} (simulated)`],
      });
    }
  }

  const kw = rows.find((r) => r.kwLeads > 0);
  if (kw) {
    moves.push({
      rule: "Comment keyword leads",
      template: "Turn the top comments into an FAQ post.",
      facts: [`LinkedIn comment-keyword leads: ${kw.kwLeads} (simulated)`, `LinkedIn comments: ${kw.comments} (simulated)`],
    });
  }

  if (rows.length >= 3) {
    const keys = ["impressions", "clicks", "comments", "leads"] as const;
    const last = rows.find((r) => keys.every((k) => rows.every((o) => r[k] <= o[k])) && r.channel !== top.channel);
    if (last) {
      moves.push({
        rule: "Last on every metric",
        template: `Pause ${L(last)}; move effort to ${L(top)}.`,
        facts: keys.map((k) => `${L(last)} ${k}: ${last[k]}${k === "clicks" ? " (tracked)" : " (simulated)"}`),
      });
    }
  }

  // Fill to 3 with a test on the weakest channel.
  const weakest = byLpi[byLpi.length - 1];
  if (moves.length < 3 && weakest.channel !== top.channel && !moves.some((m) => m.template.includes(L(weakest)))) {
    moves.push({
      rule: "Lowest leads per impression",
      template: `Test a new hook on ${L(weakest)} before spending more effort there.`,
      facts: [`${L(weakest)} leads: ${weakest.leads} (simulated)`, `${L(weakest)} impressions: ${weakest.impressions} (simulated)`],
    });
  }
  return moves.slice(0, 3);
}
