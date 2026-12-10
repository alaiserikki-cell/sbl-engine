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

const TAGLINE = "One piece of content → channel-native posts → your approval → simulated schedule → tracked links → next moves.";
const RIBBON = ["Analyze", "Pick channels", "Write", "Score", "Approve", "Schedule", "Track", "Next moves"];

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
    <div className="mx-auto max-w-6xl overflow-x-clip px-4 pb-16 pt-5 sm:px-6">
      <header className="relative mb-8">
        <div className="flex flex-wrap items-center gap-3">
          <span className="display text-2xl text-brand">SBL.so</span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-600">Distribution engine</span>
          <div className="ml-auto flex items-center gap-2">
            {mock === "key_rejected" ? (
              <span className="sticker [--tilt:2deg] bg-red-600 text-[11px] text-white" title="Anthropic rejected ANTHROPIC_API_KEY, so outputs come from the built-in offline stand-in.">
                DEMO MODE: API key rejected, outputs are simulated
              </span>
            ) : mock ? (
              <span className="sticker [--tilt:2deg] bg-ink text-[11px] text-paper-light" title="No ANTHROPIC_API_KEY set: outputs come from a built-in offline stand-in.">
                MOCK MODE: no API key
              </span>
            ) : provider === "gemini" ? (
              <span className="sticker [--tilt:2deg] bg-ink text-[11px] text-paper-light" title="The Claude key is missing or was rejected, so requests go to Gemini.">
                <span className="pulse-dot inline-block h-1.5 w-1.5 rounded-full bg-brand" />
                Running on Gemini (backup)
              </span>
            ) : null}
            {campaign && <Button variant="secondary" onClick={reset}>New campaign</Button>}
          </div>
        </div>

        <h1 className={`relative ${campaign ? "mt-5" : "mt-8"}`}>
          <span className="sr-only">SBL.so Content Distribution Engine</span>
          <span aria-hidden className={`display block transition-[font-size] duration-700 ${campaign ? "text-[clamp(2.2rem,5.5vw,4rem)]" : "text-[clamp(2.8rem,8.5vw,6.6rem)]"}`}>
            <span className="rise-mask"><span className="rise" style={{ animationDelay: "0.75s" }}>One post in.</span></span>
            <br />
            <span className="rise-mask"><span className="rise text-brand" style={{ animationDelay: "0.85s" }}>Everywhere out.</span></span>
          </span>
          <span aria-hidden className="pointer-events-auto absolute right-[4%] top-[2%] hidden sm:block">
            <span className="sticker [--tilt:6deg] bg-ink text-sm text-paper-light" style={{ animationDelay: "1.15s" }}>Fact-locked</span>
          </span>
          <span aria-hidden className="pointer-events-auto absolute left-[38%] top-[44%] hidden md:block">
            <span className="sticker [--tilt:-5deg] bg-ink text-sm text-paper-light" style={{ animationDelay: "1.25s" }}>You approve every post</span>
          </span>
          <span aria-hidden className="pointer-events-auto absolute bottom-[2%] right-[10%] hidden sm:block">
            <span className="sticker [--tilt:-3deg] bg-brand text-sm text-paper-light" style={{ animationDelay: "1.35s" }}>Tracked links</span>
          </span>
        </h1>

        <p className="ink-fill mt-5 max-w-2xl text-base font-medium sm:text-lg" aria-label={TAGLINE}>
          {TAGLINE.split("").map((ch, i) => (
            <span key={i} aria-hidden style={{ animationDelay: `${1 + i * 0.012}s` }}>{ch}</span>
          ))}
        </p>
      </header>

      <div className="ribbon mb-8 py-2.5" aria-hidden>
        <div className="ribbon-track">
          {[0, 1].map((k) => (
            <div key={k} className="flex shrink-0 items-center">
              {RIBBON.map((w) => (
                <span key={w} className="display flex items-center text-2xl sm:text-3xl">
                  <span className="px-5">{w}</span><span className="text-ink">●</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <nav className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t, i) => (
          <button key={t} disabled={!enabled[i]} onClick={() => setTab(i)}
            className={`btn group flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-35 ${tab === i ? "border-ink bg-ink text-paper-light [--sweep:var(--color-ink)]" : "border-ink/25 bg-paper-light text-ink hover:border-ink hover:text-paper-light [--sweep:var(--color-ink)]"}`}>
            <span className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold transition-colors duration-300 ${tab === i ? "bg-brand text-white" : "bg-slate-100 text-slate-600 group-hover:bg-brand group-hover:text-white"}`}>{i + 1}</span>
            {t}
            {i === 3 && approvedCount > 0 && <span className="rounded-full bg-brand px-1.5 text-xs text-white">{approvedCount}</span>}
          </button>
        ))}
      </nav>

      {busy && <div className="reveal mb-4 flex items-center gap-2 rounded-2xl border border-brand/30 bg-blue-50 px-4 py-2.5 text-sm text-blue-800"><Spinner /> {busy}</div>}
      {error && <div className="reveal mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</div>}

      <div key={tab} className="reveal">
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
    </div>
  );
}
