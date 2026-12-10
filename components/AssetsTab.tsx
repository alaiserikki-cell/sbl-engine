"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import type { Asset, Campaign } from "@/lib/types";
import { CHANNEL_LABEL } from "@/lib/types";
import { AssetPreview } from "./previews";
import { Button, Card, ScoreBadge, Spinner, StatusPill, inputCls } from "./ui";

type Handlers = {
  onApprove: (id: string) => void; onReject: (id: string) => void; onUnapprove: (id: string) => void;
  onSaveEdit: (id: string, content: unknown) => void; onRegenerate: (id: string) => void;
};

export function AssetsTab({ campaign, onNext, ...h }: { campaign: Campaign; onNext: () => void } & Handlers) {
  const approved = campaign.assets.filter((a) => a.status === "approved").length;
  const working = campaign.assets.some((a) => a.busy);
  return (
    <div>
      <Card className="mb-4 flex flex-wrap items-center gap-3 !border-brand/30 !bg-blush">
        <div className="text-sm">
          <b className="text-brand-deep">Review gate: you.</b>{" "}
          <span className="text-slate-700">Approve, edit, regenerate or reject each post. Only approved posts get a tracking link and a calendar slot.</span>
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm text-slate-600">
          {working && <span className="flex items-center gap-1.5"><Spinner /> working</span>}
          <span>{approved} of {campaign.assets.length} approved</span>
          <Button variant="primary" disabled={!approved} onClick={onNext}>Go to schedule</Button>
        </div>
      </Card>
      <div className="stagger grid gap-4 lg:grid-cols-2">
        {campaign.assets.map((a) => <AssetCard key={a.id} asset={a} brand={campaign.input.brandName} {...h} />)}
      </div>
    </div>
  );
}

function AssetCard({ asset: a, brand, onApprove, onReject, onUnapprove, onSaveEdit, onRegenerate }: { asset: Asset; brand: string } & Handlers) {
  const [editing, setEditing] = useState(false);
  const busy = !!a.busy;
  return (
    <Card className={a.status === "approved" ? "ring-2 ring-emerald-500" : a.status === "rejected" ? "opacity-60" : ""}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="font-semibold text-slate-900">{CHANNEL_LABEL[a.channel]}</span>
        <StatusPill status={a.status} />
        <ScoreBadge score={a.score} history={a.scoreHistory} />
        <span className="ml-auto text-[11px] text-slate-400">v{a.version} · {a.retries} auto-rewrite{a.retries === 1 ? "" : "s"}</span>
      </div>

      {a.busy && <div className="mb-3 flex items-center gap-2 rounded bg-blue-50 px-2 py-1.5 text-xs text-blue-800"><Spinner /> {a.busy}</div>}
      {a.error && (
        <div className="mb-3 rounded bg-red-50 px-2 py-1.5 text-xs text-red-700">
          {a.error} <button className="ml-1 underline" onClick={() => onRegenerate(a.id)}>Try again</button>
        </div>
      )}
      {a.status === "needs_human" && !busy && (
        <div className="mb-3 rounded bg-orange-50 px-2 py-1.5 text-xs text-orange-800">
          Still below 8.5 after {a.retries} automatic rewrites. Edit it yourself, regenerate, or reject.
        </div>
      )}

      {a.content && (editing ? (
        <Editor content={a.content} onCancel={() => setEditing(false)} onSave={(c) => { setEditing(false); onSaveEdit(a.id, c); }} />
      ) : (
        <AssetPreview asset={a} brand={brand} shortUrl={a.status === "approved" ? a.trackingUrl : undefined} />
      ))}

      {(a.factIssues?.length || a.reasons?.length) ? (
        <details className="mt-3 text-xs" open={a.status === "needs_human" || !!a.factIssues?.length}>
          <summary className="cursor-pointer font-medium text-slate-600">Editor notes</summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {a.factIssues?.map((r, i) => <li key={"f" + i} className="text-red-700">Fact: {r}</li>)}
            {a.reasons?.map((r, i) => <li key={i} className="text-slate-600">{r}</li>)}
          </ul>
        </details>
      ) : null}

      {a.status === "approved" && a.trackingUrl && (
        <div className="mt-3 rounded bg-emerald-50 px-2 py-1.5 text-xs text-emerald-900">
          Tracking link: <a className="font-mono underline" href={a.trackingUrl} target="_blank" rel="noreferrer">{a.trackingUrl}</a>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        {a.status === "approved" ? (
          <Button onClick={() => onUnapprove(a.id)} disabled={busy}>Undo approval</Button>
        ) : (
          <Button variant="success" onClick={() => onApprove(a.id)} disabled={busy || !a.content || !!a.factIssues?.length}
            title={a.factIssues?.length ? "Fix the fact issues first (edit or regenerate)" : undefined}>Approve</Button>
        )}
        <Button onClick={() => setEditing(true)} disabled={busy || !a.content || editing}>Edit</Button>
        <Button onClick={() => onRegenerate(a.id)} disabled={busy}>Regenerate</Button>
        {a.status !== "rejected" && <Button variant="danger" onClick={() => onReject(a.id)} disabled={busy}>Reject</Button>}
      </div>
    </Card>
  );
}

function Editor({ content, onSave, onCancel }: { content: any; onSave: (c: any) => void; onCancel: () => void }) {
  const initial = Object.fromEntries(
    Object.entries(content).map(([k, v]) => [
      k,
      typeof v === "string" ? v : Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]).join("\n") : JSON.stringify(v, null, 2),
    ]),
  );
  const [draft, setDraft] = useState<Record<string, string>>(initial);
  const [err, setErr] = useState<string | null>(null);

  function save() {
    try {
      const out: any = {};
      for (const [k, v] of Object.entries(content)) {
        const s = draft[k];
        if (typeof v === "string" || v === null) out[k] = s === "" && v === null ? null : s;
        else if (Array.isArray(v) && v.every((x) => typeof x === "string")) out[k] = s.split("\n").map((x) => x.trim()).filter(Boolean);
        else out[k] = JSON.parse(s);
      }
      onSave(out);
    } catch (e) {
      setErr(`Invalid JSON in a structured field: ${(e as Error).message}`);
    }
  }

  return (
    <div className="space-y-2">
      {Object.keys(initial).map((k) => {
        const big = draft[k].length > 80 || draft[k].includes("\n");
        return (
          <label key={k} className="block text-xs">
            <span className="font-medium text-slate-600">{k}</span>
            {big ? (
              <textarea className={`${inputCls} ${draft[k].trim().startsWith("[") ? "font-mono text-[11px]" : ""}`} rows={Math.min(14, draft[k].split("\n").length + 2)}
                value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
            ) : (
              <input className={inputCls} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
            )}
          </label>
        );
      })}
      {err && <p className="text-xs text-red-600">{err}</p>}
      <div className="flex gap-2">
        <Button variant="primary" onClick={save}>Save and re-score</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}
