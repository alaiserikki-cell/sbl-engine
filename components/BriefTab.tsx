"use client";
import type { Campaign, ChannelPlan, ContentBrief } from "@/lib/types";
import { CHANNEL_LABEL, CHANNELS, type Channel } from "@/lib/types";

const DEFAULT_PLAN: Record<Channel, Omit<ChannelPlan, "channel" | "rank" | "included">> = {
  linkedin: { why: "Added by you.", format: "Text post + comment keyword", hookAngle: "Lead with the core contrast", cta: "Comment keyword", bestTime: "Tue-Thu 9:00" },
  email: { why: "Added by you.", format: "Newsletter issue", hookAngle: "One idea, one link", cta: "Read the article", bestTime: "Tue 10:00" },
  short_video: { why: "Added by you.", format: "9:16 script, 30-60s", hookAngle: "One idea in 2 seconds", cta: "Link in caption", bestTime: "Thu 18:00" },
  x: { why: "Added by you.", format: "5-7 post thread", hookAngle: "Sharp opening claim from the content", cta: "Link in last post", bestTime: "Wed 12:00" },
  carousel: { why: "Added by you.", format: "6-8 slide document", hookAngle: "One idea per slide", cta: "Link in caption", bestTime: "Tue 8:30" },
  community: { why: "Added by you.", format: "Value-first community post", hookAngle: "Practical takeaways + a question", cta: "Discussion question", bestTime: "Mon 11:00" },
};
import { Button, Card, Field, inputCls } from "./ui";

const lines = (a: string[]) => a.join("\n");
const unlines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export function BriefTab({ campaign, onBrief, onPlan, onGenerate, busy }: {
  campaign: Campaign; onBrief: (b: ContentBrief) => void; onPlan: (p: ChannelPlan[]) => void; onGenerate: () => void; busy: boolean;
}) {
  const b = campaign.brief!;
  const included = campaign.plan.filter((p) => p.included).length;
  const toggle = (ch: ChannelPlan) => onPlan(campaign.plan.map((p) => (p.channel === ch.channel ? { ...p, included: !p.included } : p)));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <h2 className="mb-1 font-semibold text-slate-900">Content brief (fact sheet)</h2>
        <p className="mb-3 text-xs text-slate-500">Every asset may use only these facts. Edit anything that is wrong.</p>
        <div className="space-y-3">
          <Field label="Title"><input className={inputCls} value={b.title} onChange={(e) => onBrief({ ...b, title: e.target.value })} /></Field>
          <Field label="Summary"><textarea className={`${inputCls} h-20`} value={b.summary} onChange={(e) => onBrief({ ...b, summary: e.target.value })} /></Field>
          <Field label="Key points (one per line)"><textarea className={`${inputCls} h-40`} value={lines(b.keyPoints)} onChange={(e) => onBrief({ ...b, keyPoints: unlines(e.target.value) })} /></Field>
          <Field label="Do not claim (one per line)"><textarea className={`${inputCls} h-24 border-red-200 bg-red-50/40`} value={lines(b.doNotClaim)} onChange={(e) => onBrief({ ...b, doNotClaim: unlines(e.target.value) })} /></Field>
          <Field label="Primary CTA"><input className={inputCls} value={b.primaryCta} onChange={(e) => onBrief({ ...b, primaryCta: e.target.value })} /></Field>
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Stats found in the content ({b.stats.length})</div>
            {b.stats.length === 0 ? <p className="text-xs text-slate-500">No numbers in the source, so assets must not use any.</p> : (
              <ul className="space-y-1 text-xs">
                {b.stats.map((s, i) => (
                  <li key={i} className="rounded bg-slate-50 p-1.5"><b>{s.value}</b> — {s.claim}<div className="text-slate-500">Source: “{s.source}”</div></li>
                ))}
              </ul>
            )}
          </div>
          {b.quotes.length > 0 && (
            <div>
              <div className="mb-1 text-sm font-medium text-slate-700">Quotes</div>
              <ul className="space-y-1 text-xs">{b.quotes.map((q, i) => <li key={i} className="rounded bg-slate-50 p-1.5">“{q.text}” {q.speaker && <span className="text-slate-500">— {q.speaker}</span>}</li>)}</ul>
            </div>
          )}
        </div>
      </Card>
      <div className="space-y-3">
        <Card>
          <h2 className="mb-1 font-semibold text-slate-900">Channels</h2>
          <p className="text-xs text-slate-500">Ranked by Gemini for this audience and objective. Turn off any you don&apos;t want.</p>
        </Card>
        {campaign.plan.map((p) => (
          <Card key={p.channel} className={p.included ? "" : "opacity-55"}>
            <div className="flex items-start gap-3">
              <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-bold text-white">{p.rank}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{CHANNEL_LABEL[p.channel]}</span>
                  <span className="text-xs text-slate-500">{p.format}</span>
                </div>
                <p className="mt-1 text-sm text-slate-700">{p.why}</p>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  <div><dt className="text-slate-400">Hook angle</dt><dd className="text-slate-700">{p.hookAngle}</dd></div>
                  <div><dt className="text-slate-400">CTA</dt><dd className="text-slate-700">{p.cta}</dd></div>
                  <div><dt className="text-slate-400">Best time</dt><dd className="text-slate-700">{p.bestTime}</dd></div>
                </dl>
              </div>
              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                <input type="checkbox" checked={p.included} onChange={() => toggle(p)} className="h-4 w-4 accent-slate-900" /> Include
              </label>
            </div>
          </Card>
        ))}
        {CHANNELS.some((ch) => !campaign.plan.some((p) => p.channel === ch)) && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            Not picked by Gemini:
            {CHANNELS.filter((ch) => !campaign.plan.some((p) => p.channel === ch)).map((ch) => (
              <Button key={ch} variant="ghost" onClick={() => onPlan([...campaign.plan, { channel: ch, ...DEFAULT_PLAN[ch], rank: campaign.plan.length + 1, included: true }])}>
                + {CHANNEL_LABEL[ch]}
              </Button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-3">
          <Button variant="primary" disabled={!included || busy} onClick={onGenerate}>
            {campaign.assets.length ? "Regenerate all assets" : `Confirm channels and write ${included} assets`}
          </Button>
          {campaign.assets.length > 0 && <span className="text-xs text-slate-500">Replaces current drafts and approvals.</span>}
        </div>
      </div>
    </div>
  );
}
