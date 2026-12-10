"use client";
import { useState } from "react";
import { EMPTY_INPUT, SAMPLE_INPUT } from "@/lib/sample";
import type { CampaignInput } from "@/lib/types";
import { Button, Card, Field, inputCls } from "./ui";

const REQUIRED: (keyof CampaignInput)[] = ["content", "brandName", "brandDescription", "audience", "objective", "campaignName"];

export function InputTab({ initial, busy, onGenerate }: { initial?: CampaignInput; busy: boolean; onGenerate: (i: CampaignInput) => void }) {
  const [f, setF] = useState<CampaignInput>(initial ?? EMPTY_INPUT);
  const [touched, setTouched] = useState(false);
  const set = (k: keyof CampaignInput) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const missing = REQUIRED.filter((k) => !f[k].trim());
  const urlBad = f.canonicalUrl.trim() !== "" && !/^https?:\/\/\S+\.\S+/.test(f.canonicalUrl.trim());
  const tooShort = f.content.trim().length > 0 && f.content.trim().length < 200;
  const ok = !missing.length && !urlBad && !tooShort && f.canonicalUrl.trim() !== "";

  const err = (k: keyof CampaignInput) => touched && !f[k].trim() ? "border-red-400" : "";

  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Original content</h2>
          <Button onClick={() => { setF(SAMPLE_INPUT); setTouched(false); }}>Load sample</Button>
        </div>
        <Field label="Content (article, report or transcript)" hint={`${f.content.trim().split(/\s+/).filter(Boolean).length} words. Only facts in here can be used.`}>
          <textarea className={`${inputCls} h-80 font-mono text-[12.5px] ${err("content")}`} value={f.content} onChange={set("content")} placeholder="Paste the full text…" />
        </Field>
        {tooShort && <p className="mt-1 text-xs text-red-600">Paste at least a few paragraphs (200+ characters).</p>}
        <div className="mt-3">
          <Field label="Content type">
            <select className={inputCls} value={f.contentType} onChange={set("contentType")}>
              {["Blog article", "Report", "Podcast/video transcript", "Case study", "Newsletter"].map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
        </div>
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold text-slate-900">Brand and campaign</h2>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Brand name"><input className={`${inputCls} ${err("brandName")}`} value={f.brandName} onChange={set("brandName")} /></Field>
            <Field label="Campaign name"><input className={`${inputCls} ${err("campaignName")}`} value={f.campaignName} onChange={set("campaignName")} placeholder="signal-outbound" /></Field>
          </div>
          <Field label="One-line brand description"><input className={`${inputCls} ${err("brandDescription")}`} value={f.brandDescription} onChange={set("brandDescription")} /></Field>
          <Field label="Audience"><input className={`${inputCls} ${err("audience")}`} value={f.audience} onChange={set("audience")} placeholder="Who should act on this?" /></Field>
          <Field label="Objective"><input className={`${inputCls} ${err("objective")}`} value={f.objective} onChange={set("objective")} /></Field>
          <Field label="Canonical URL" hint="Where tracking links send people.">
            <input className={`${inputCls} ${urlBad || (touched && !f.canonicalUrl) ? "border-red-400" : ""}`} value={f.canonicalUrl} onChange={set("canonicalUrl")} placeholder="https://…" />
          </Field>
          <Field label="Voice (optional)" hint="Default: confident, direct, practical, benefit-led.">
            <input className={inputCls} value={f.voice} onChange={set("voice")} />
          </Field>
          <Field label="Extra banned words (optional, comma-separated)">
            <input className={inputCls} value={f.bannedWords} onChange={set("bannedWords")} placeholder="e.g. synergy, 10x" />
          </Field>
        </div>
        {touched && !ok && (
          <p className="mt-3 text-xs text-red-600">
            {missing.length ? `Fill in: ${missing.join(", ")}. ` : ""}{!f.canonicalUrl ? "Add a canonical URL. " : ""}{urlBad ? "Canonical URL must start with http(s)://." : ""}
          </p>
        )}
        <div className="mt-4">
          <Button variant="primary" disabled={busy} onClick={() => { setTouched(true); if (ok) onGenerate({ ...f, content: f.content.trim() }); }}>
            Generate
          </Button>
        </div>
      </Card>
    </div>
  );
}
