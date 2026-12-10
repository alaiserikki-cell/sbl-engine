"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { callTask } from "@/lib/api";
import { nextMonday, schedule } from "@/lib/schedule";
import { loadCampaign, saveCampaign } from "@/lib/storage";
import { buildTracking } from "@/lib/tracking";
import type { Asset, Campaign, CampaignInput, ChannelPlan, ContentBrief } from "@/lib/types";
import { shortId, slugify } from "@/lib/util";
import { InputTab } from "./InputTab";
import { BriefTab } from "./BriefTab";
import { AssetsTab } from "./AssetsTab";
import { ScheduleTab } from "./ScheduleTab";
import { TrackTab } from "./TrackTab";
import { Button, Spinner } from "./ui";

const TABS = ["Input", "Brief and channels", "Assets", "Schedule", "Track"] as const;
const THRESHOLD = 8.5;
const MAX_RETRIES = 2;

export function Engine() {
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [tab, setTab] = useState(0);
  const [mock, setMock] = useState<null | string>(null);
  const [provider, setProvider] = useState<null | string>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const loaded = useRef(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- hydrate from localStorage after mount */
    const c = loadCampaign();
    if (c) {
      setCampaign(c);
      setTab(c.assets.length ? 2 : c.brief ? 1 : 0);
    }
    setOrigin(window.location.origin);
    /* eslint-enable react-hooks/set-state-in-effect */
    loaded.current = true;
    refreshMode();
  }, []);

  useEffect(() => {
    if (loaded.current) saveCampaign(campaign);
  }, [campaign]);

  function refreshMode() {
    fetch("/api/claude").then((r) => r.json()).then((d) => { setMock(d.mock ? d.reason ?? "no_key" : null); setProvider(d.provider ?? null); }).catch(() => {});
  }

  const patchAsset = useCallback((id: string, patch: Partial<Asset> | ((a: Asset) => Partial<Asset>)) => {
    setCampaign((c) =>
      c && { ...c, assets: c.assets.map((a) => (a.id === id ? { ...a, ...(typeof patch === "function" ? patch(a) : patch) } : a)) },
    );
  }, []);

  // ---------- Step 1: analyze + pickChannels ----------
  async function startCampaign(input: CampaignInput) {
    setError(null);
    const c: Campaign = {
      id: shortId(),
      name: input.campaignName || slugify(input.content.slice(0, 40)),
      input,
      plan: [],
      assets: [],
      links: [],
      metrics: [],
      nextMoves: [],
    };
    setCampaign(c);
    try {
      setBusy("Analyzing the content (building the fact sheet)…");
      const { brief } = await callTask<{ brief: ContentBrief }>("analyze", { input });
      setCampaign((x) => x && { ...x, brief });
      refreshMode();
      setBusy("Picking channels…");
      const { plan } = await callTask<{ plan: ChannelPlan[] }>("channels", { input, brief });
      setCampaign((x) => x && { ...x, plan });
      setTab(1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  // ---------- generateAsset + evaluate loop for one asset ----------
  async function runPipeline(c: Campaign, asset: Asset, initialFeedback: string[] = []) {
    const plan = c.plan.find((p) => p.channel === asset.channel)!;
    let feedback = initialFeedback;
    let version = asset.version;
    const history: number[] = [];
    try {
      for (let retries = 0; ; retries++) {
        version += 1;
        patchAsset(asset.id, { busy: retries ? `Rewriting (retry ${retries}/${MAX_RETRIES})…` : "Writing…", error: undefined });
        const { content } = await callTask<{ content: unknown }>("generate", {
          input: c.input, brief: c.brief, plan, feedback, version,
        });
        patchAsset(asset.id, { content, version, busy: "Scoring…" });
        const ev = await callTask<{ score: number; reasons: string[]; factIssues: string[] }>("evaluate", {
          input: c.input, brief: c.brief, channel: asset.channel, content, version,
        });
        history.push(ev.score);
        const pass = ev.score >= THRESHOLD;
        if (pass || retries >= MAX_RETRIES) {
          patchAsset(asset.id, {
            ...ev, retries, scoreHistory: [...history], busy: undefined,
            status: pass ? "draft" : "needs_human",
          });
          return;
        }
        patchAsset(asset.id, { ...ev, retries: retries + 1, scoreHistory: [...history] });
        feedback = [...ev.factIssues, ...ev.reasons];
      }
    } catch (e) {
      patchAsset(asset.id, { busy: undefined, error: (e as Error).message });
    }
  }

  async function generateAssets() {
    if (!campaign?.brief) return;
    const included = campaign.plan.filter((p) => p.included);
    const assets: Asset[] = included.map((p) => ({
      id: shortId(), channel: p.channel, content: null, version: 0, retries: 0, status: "draft", busy: "Queued…",
    }));
    const next = { ...campaign, assets, links: [], metrics: [], nextMoves: [] };
    setCampaign(next);
    setTab(2);
    await Promise.all(assets.map((a) => runPipeline(next, a)));
  }

  // ---------- Review gate ----------
  function approve(id: string) {
    setCampaign((c) => {
      if (!c) return c;
      const a = c.assets.find((x) => x.id === id);
      if (!a || !a.content) return c;
      const { link, shortUrl } = buildTracking(c, a, origin);
      const assets = c.assets.map((x) => (x.id === id ? { ...x, status: "approved" as const, trackingUrl: shortUrl } : x));
      return {
        ...c,
        assets: schedule(assets, nextMonday()),
        links: [...c.links.filter((l) => l.assetId !== id), link],
      };
    });
  }
  function reject(id: string) {
    setCampaign((c) => {
      if (!c) return c;
      const assets = c.assets.map((x) => (x.id === id ? { ...x, status: "rejected" as const, trackingUrl: undefined, scheduledAt: undefined } : x));
      return { ...c, assets, links: c.links.filter((l) => l.assetId !== id) };
    });
  }
  function unapprove(id: string) {
    setCampaign((c) => {
      if (!c) return c;
      const assets = c.assets.map((x) => (x.id === id ? { ...x, status: "draft" as const, trackingUrl: undefined, scheduledAt: undefined } : x));
      return { ...c, assets, links: c.links.filter((l) => l.assetId !== id) };
    });
  }
  async function saveEdit(id: string, content: unknown) {
    if (!campaign) return;
    const a = campaign.assets.find((x) => x.id === id)!;
    const version = a.version + 1;
    unapprove(id);
    patchAsset(id, { content, version, busy: "Re-scoring your edit…", error: undefined });
    try {
      const ev = await callTask<{ score: number; reasons: string[]; factIssues: string[] }>("evaluate", {
        input: campaign.input, brief: campaign.brief, channel: a.channel, content, version,
      });
      patchAsset(id, (x) => ({ ...ev, busy: undefined, scoreHistory: [...(x.scoreHistory ?? []), ev.score] }));
    } catch (e) {
      patchAsset(id, { busy: undefined, error: (e as Error).message });
    }
  }
  function regenerate(id: string) {
    if (!campaign) return;
    const a = campaign.assets.find((x) => x.id === id)!;
    unapprove(id);
    patchAsset(id, { retries: 0, scoreHistory: [], status: "draft" });
    runPipeline(campaign, { ...a, status: "draft" }, [...(a.factIssues ?? []), ...(a.reasons ?? [])]);
  }

  function reset() {
    if (!confirm("Start over? This clears the current campaign from this browser.")) return;
    setCampaign(null);
    setTab(0);
    setError(null);
  }

  const approvedCount = campaign?.assets.filter((a) => a.status === "approved").length ?? 0;
  const enabled = [true, !!campaign?.brief, !!campaign?.assets.length, approvedCount > 0, approvedCount > 0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">SBL.so Content Distribution Engine</h1>
          <p className="text-sm text-slate-500">One piece of content → channel-native posts → your approval → simulated schedule → tracked links → next moves.</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {mock === "key_rejected" ? (
            <span className="rounded-md bg-red-100 px-2 py-1 text-xs font-bold text-red-800" title="Anthropic rejected ANTHROPIC_API_KEY, so outputs come from the built-in offline stand-in.">
              DEMO MODE: API key rejected, outputs are simulated
            </span>
          ) : mock ? (
            <span className="rounded-md bg-purple-100 px-2 py-1 text-xs font-bold text-purple-800" title="No ANTHROPIC_API_KEY set: outputs come from a built-in offline stand-in.">
              MOCK MODE: no API key
            </span>
          ) : provider === "gemini" ? (
            <span className="rounded-md bg-sky-100 px-2 py-1 text-xs font-bold text-sky-800" title="The Claude key is missing or was rejected, so requests go to Gemini.">
              Running on Gemini (backup)
            </span>
          ) : null}
          {campaign && <Button variant="ghost" onClick={reset}>New campaign</Button>}
        </div>
      </header>

      <nav className="mb-5 flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
        {TABS.map((t, i) => (
          <button key={t} disabled={!enabled[i]} onClick={() => setTab(i)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition disabled:opacity-40 ${tab === i ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
            <span className="mr-1.5 text-slate-400">{i + 1}</span>{t}
            {i === 3 && approvedCount > 0 && <span className="ml-1.5 rounded-full bg-emerald-100 px-1.5 text-xs text-emerald-800">{approvedCount}</span>}
          </button>
        ))}
      </nav>

      {busy && <div className="mb-4 flex items-center gap-2 rounded-md bg-blue-50 px-3 py-2 text-sm text-blue-800"><Spinner /> {busy}</div>}
      {error && <div className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {tab === 0 && <InputTab initial={campaign?.input} busy={!!busy} onGenerate={startCampaign} />}
      {tab === 1 && campaign && (
        <BriefTab
          campaign={campaign}
          onBrief={(brief) => setCampaign({ ...campaign, brief })}
          onPlan={(plan) => setCampaign({ ...campaign, plan })}
          onGenerate={generateAssets}
          busy={campaign.assets.some((a) => a.busy)}
        />
      )}
      {tab === 2 && campaign && (
        <AssetsTab campaign={campaign} onApprove={approve} onReject={reject} onUnapprove={unapprove}
          onSaveEdit={saveEdit} onRegenerate={regenerate} onNext={() => setTab(3)} />
      )}
      {tab === 3 && campaign && <ScheduleTab campaign={campaign} />}
      {tab === 4 && campaign && (
        <TrackTab campaign={campaign} setCampaign={setCampaign} />
      )}
    </div>
  );
}
