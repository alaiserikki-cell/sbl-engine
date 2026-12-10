"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { callTask } from "@/lib/api";
import { byChannel, keywordLeads, metricsTable, simulateMetrics } from "@/lib/metrics";
import { pickMoves } from "@/lib/rules";
import { headline, scheduled } from "@/lib/schedule";
import { leadSourceMap } from "@/lib/tracking";
import type { Campaign, NextMove } from "@/lib/types";
import { CHANNEL_LABEL } from "@/lib/types";
import { CHANNEL_COLOR } from "./ScheduleTab";
import { Button, Card, SimBadge, Spinner, TrackedBadge } from "./ui";

export function TrackTab({ campaign, setCampaign }: { campaign: Campaign; setCampaign: (f: (c: Campaign | null) => Campaign | null) => void }) {
  const approved = useMemo(() => campaign.assets.filter((a) => a.status === "approved"), [campaign.assets]);
  const [clicks, setClicks] = useState<Record<string, number>>({});
  const [movesBusy, setMovesBusy] = useState(false);
  const [movesErr, setMovesErr] = useState<string | null>(null);
  const [lastPoll, setLastPoll] = useState<Date | null>(null);

  const linkByAsset = useMemo(() => Object.fromEntries(campaign.links.map((l) => [l.assetId, l])), [campaign.links]);

  const poll = useCallback(async () => {
    const codes = campaign.links.map((l) => l.code);
    if (!codes.length) return;
    let r: { clicks: Record<string, number> };
    try {
      const res = await fetch(`/r/_counts.${codes.join(",")}`, { cache: "no-store" });
      if (!res.ok) return;
      r = await res.json();
    } catch {
      return; // keep last known counts
    }
    const byAsset: Record<string, number> = {};
    for (const l of campaign.links) byAsset[l.assetId] = r.clicks[l.code] ?? 0;
    setClicks(byAsset);
    setLastPoll(new Date());
  }, [campaign.links]);

  // Register links with the server (idempotent), then poll click counts.
  useEffect(() => {
    let stop = false;
    fetch("/r/_register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ links: campaign.links }) })
      .then(() => { if (!stop) poll(); });
    const t = setInterval(() => { if (!stop) poll(); }, 4000);
    return () => { stop = true; clearInterval(t); };
  }, [campaign.links, poll]);

  const rows = useMemo(() => simulateMetrics(approved, clicks), [approved, clicks]);
  const agg = useMemo(() => byChannel(rows), [rows]);

  // Persist metrics on the campaign.
  useEffect(() => {
    setCampaign((c) => (c && JSON.stringify(c.metrics) !== JSON.stringify(rows) ? { ...c, metrics: rows } : c));
  }, [rows, setCampaign]);

  const computeMoves = useCallback(async () => {
    setMovesBusy(true);
    setMovesErr(null);
    try {
      const picked = pickMoves(agg, campaign.plan);
      const { moves } = await callTask<{ moves: NextMove[] }>("next_moves", { input: campaign.input, picked, metricsTable: metricsTable(agg) });
      setCampaign((c) => c && { ...c, nextMoves: moves });
    } catch (e) {
      setMovesErr((e as Error).message);
    } finally {
      setMovesBusy(false);
    }
  }, [agg, campaign.plan, campaign.input, setCampaign]);

  const autoRan = useRef(false);
  useEffect(() => {
    if (!autoRan.current && agg.length && !campaign.nextMoves.length) {
      autoRan.current = true;
      computeMoves();
    }
  }, [agg, campaign.nextMoves.length, computeMoves]);

  const totalClicks = rows.reduce((a, r) => a + r.clicks, 0);
  const sources = leadSourceMap(campaign);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <span><TrackedBadge /> clicks are real, counted by the /r short links ({totalClicks} so far).</span>
        <span><SimBadge /> impressions, comments and leads are simulated.</span>
        <span className="ml-auto">{lastPoll ? `Updated ${lastPoll.toLocaleTimeString()}` : "Loading…"} · refreshes every 4s</span>
        <Button variant="ghost" onClick={poll}>Refresh</Button>
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-900 text-left text-xs text-white">
            <tr>{["Asset", "Channel", "Tracking URL", "Lead source", "Impressions", "Clicks", "CTR", "Comments", "Leads"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const a = approved.find((x) => x.id === r.assetId)!;
              const l = linkByAsset[r.assetId];
              return (
                <tr key={r.assetId} className="border-t border-slate-100 align-top">
                  <td className="px-3 py-2"><div className="max-w-56 truncate font-medium text-slate-900" title={headline(a)}>{headline(a)}</div><div className="font-mono text-[10px] text-slate-400">{a.id}</div></td>
                  <td className="px-3 py-2">{CHANNEL_LABEL[r.channel]}</td>
                  <td className="px-3 py-2">
                    <a href={a.trackingUrl} target="_blank" rel="noreferrer" className="draw-underline font-mono text-xs text-brand-deep underline-offset-2 hover:text-brand">{a.trackingUrl?.replace(/^https?:\/\//, "")}</a>
                    <div className="max-w-64 truncate font-mono text-[10px] text-slate-400" title={l?.url}>{l?.url}</div>
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{l?.leadSource}</td>
                  <td className="px-3 py-2 tabular-nums">{r.impressions.toLocaleString()}<SimBadge /></td>
                  <td className="px-3 py-2 font-semibold tabular-nums">{r.clicks}<TrackedBadge /></td>
                  <td className="px-3 py-2 tabular-nums">{((r.clicks / r.impressions) * 100).toFixed(2)}%</td>
                  <td className="px-3 py-2 tabular-nums">{r.comments}<SimBadge /></td>
                  <td className="px-3 py-2 tabular-nums">{r.leads}<SimBadge /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="mb-2 text-sm font-semibold text-slate-800">Leads per channel <SimBadge /></h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agg.map((a) => ({ name: CHANNEL_LABEL[a.channel], leads: a.leads }))}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecdcd2" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#65534a" }} stroke="#dcc6b8" />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#65534a" }} stroke="#dcc6b8" />
                <Tooltip cursor={{ fill: "#f9e2e1" }} contentStyle={{ borderRadius: 14, border: "1px solid #120d0b", background: "#fdf8f5" }} />
                <Bar dataKey="leads" fill="#ff5400" radius={[14, 14, 0, 0]} animationDuration={900} animationEasing="ease-out" activeBar={{ fill: "#120d0b" }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <div className="mb-2 flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-800">Recommended next moves</h3>
            <span className="text-[11px] text-slate-500">rules pick, the AI writes</span>
            <div className="ml-auto"><Button variant="ghost" onClick={computeMoves} disabled={movesBusy}>{movesBusy ? <Spinner /> : "Recompute"}</Button></div>
          </div>
          {movesErr && <p className="text-xs text-red-600">{movesErr}</p>}
          <ol className="space-y-3">
            {campaign.nextMoves.map((m, i) => (
              <li key={i} className="rounded-md border border-slate-200 p-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Rule: {m.rule}</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900">{i + 1}. {m.action}</div>
                <p className="mt-1 text-xs text-slate-600">{m.why}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">{m.metricsUsed.map((x, j) => <span key={j} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">{x}</span>)}</div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="overflow-x-auto">
          <h3 className="mb-2 text-sm font-semibold text-slate-800">Lead-source map</h3>
          <table className="w-full text-xs">
            <thead className="text-left text-slate-500"><tr><th className="py-1">utm_content / source</th><th className="py-1">Label</th><th className="py-1 text-right">Leads</th></tr></thead>
            <tbody>
              {sources.map((s) => {
                const r = rows.find((x) => x.assetId === s.assetId);
                const kw = r ? keywordLeads(r) : 0;
                const leads = r ? (s.kind === "comment-keyword" ? kw : r.leads - kw) : 0;
                return (
                  <tr key={s.key} className="border-t border-slate-100">
                    <td className="py-1.5 font-mono">{s.key}</td>
                    <td className="py-1.5">{s.label}</td>
                    <td className="py-1.5 text-right tabular-nums">{leads}<SimBadge /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
        <MonthCalendar campaign={campaign} />
      </div>
    </div>
  );
}

function MonthCalendar({ campaign }: { campaign: Campaign }) {
  const items = scheduled(campaign);
  const first = items[0] ? new Date(items[0].scheduledAt!) : new Date();
  const monthStart = new Date(first.getFullYear(), first.getMonth(), 1);
  const gridStart = new Date(monthStart);
  gridStart.setDate(gridStart.getDate() - ((gridStart.getDay() + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => { const d = new Date(gridStart); d.setDate(d.getDate() + i); return d; });
  return (
    <Card>
      <h3 className="mb-2 text-sm font-semibold text-slate-800">
        Campaign calendar · {monthStart.toLocaleDateString(undefined, { month: "long", year: "numeric" })} <SimBadge />
      </h3>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded border border-slate-200 bg-slate-200 text-[10px]">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="bg-slate-50 py-1 text-center font-semibold text-slate-500">{d}</div>)}
        {cells.map((d) => {
          const di = items.filter((a) => new Date(a.scheduledAt!).toDateString() === d.toDateString());
          return (
            <div key={d.toISOString()} className={`min-h-14 bg-white p-0.5 ${d.getMonth() !== monthStart.getMonth() ? "text-slate-300" : "text-slate-600"}`}>
              <div>{d.getDate()}</div>
              {di.map((a) => <div key={a.id} className={`mt-0.5 truncate rounded border px-0.5 ${CHANNEL_COLOR[a.channel]}`}>{CHANNEL_LABEL[a.channel]}</div>)}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
