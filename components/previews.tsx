"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Asset } from "@/lib/types";
import { fillTracking } from "@/lib/util";

function Link({ children }: { children: string }) {
  const isPlaceholder = children.includes("{TRACKING_URL}");
  return isPlaceholder ? (
    <span className="rounded bg-slate-200 px-1 font-mono text-[11px] text-slate-600" title="Filled with the short link when approved">{children}</span>
  ) : (
    <a href={children} target="_blank" rel="noreferrer" className="break-all text-blue-600 underline">{children}</a>
  );
}

/** Render text, turning URLs and {TRACKING_URL} into link chips. */
function Rich({ text }: { text: string }) {
  const parts = String(text ?? "").split(/(https?:\/\/\S+|\{TRACKING_URL\})/g);
  return <>{parts.map((p, i) => (/^(https?:\/\/|\{TRACKING_URL\})/.test(p) ? <Link key={i}>{p}</Link> : <span key={i}>{p}</span>))}</>;
}

export function AssetPreview({ asset, brand, shortUrl }: { asset: Asset; brand: string; shortUrl?: string }) {
  const c: any = fillTracking(asset.content, shortUrl);
  switch (asset.channel) {
    case "linkedin":
      return (
        <div className="rounded-lg border border-slate-200 bg-white text-[13px] text-slate-900">
          <div className="flex items-center gap-2 p-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-blue-700 text-xs font-bold text-white">{brand.slice(0, 2).toUpperCase()}</div>
            <div><div className="font-semibold leading-tight">{brand}</div><div className="text-[11px] text-slate-500">Promoted content · 1st</div></div>
          </div>
          <div className="whitespace-pre-line px-3 pb-2">
            <p className="font-semibold">{c.hook}</p>
            <p className="mt-2">{c.body}</p>
            <p className="mt-2">{c.cta}</p>
            <p className="mt-2 text-blue-700">{c.hashtags?.join(" ")}</p>
          </div>
          <div className="flex gap-6 border-t border-slate-100 px-3 py-1.5 text-[12px] text-slate-500"><span>Like</span><span>Comment</span><span>Repost</span><span>Send</span></div>
          <div className="border-t border-slate-100 bg-slate-50 p-3 text-[12px]">
            <span className="font-semibold">First comment ({brand}):</span> <Rich text={c.firstComment} />
            <div className="mt-1 text-slate-500">Comment keyword: <b className="text-slate-700">{c.keyword}</b> (own lead source)</div>
          </div>
        </div>
      );
    case "email":
      return (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white text-[13px] text-slate-900">
          <div className="border-b border-slate-200 bg-slate-50 px-3 py-2">
            <div className="text-[11px] text-slate-500">From: {brand} · Subject ({c.subject?.length ?? 0}/45)</div>
            <div className="font-semibold">{c.subject}</div>
            <div className="truncate text-[12px] text-slate-500">{c.preview}</div>
          </div>
          <div className="whitespace-pre-line p-4 leading-relaxed">{c.body}</div>
          <div className="px-4 pb-3">
            <span className="inline-block rounded-md bg-slate-900 px-4 py-2 text-[13px] font-semibold text-white">{c.ctaLabel}</span>
            <div className="mt-1 text-[11px]"><Rich text={c.ctaUrl} /></div>
          </div>
          <div className="px-4 pb-4 text-slate-600">{c.signoff}</div>
        </div>
      );
    case "short_video": {
      const total = (c.scenes ?? []).reduce((a: number, s: any) => a + Number(s.seconds || 0), 0);
      const starts = (c.scenes ?? []).map((_: any, i: number) => c.scenes.slice(0, i).reduce((a: number, s: any) => a + Number(s.seconds || 0), 0));
      return (
        <div className="text-[12px] text-slate-900">
          <div className="mb-2 flex items-center gap-2"><span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">9:16</span><span className="font-semibold">{c.logline}</span><span className="ml-auto text-slate-500">{total}s</span></div>
          <table className="w-full border-collapse overflow-hidden rounded-lg border border-slate-200">
            <thead className="bg-slate-100 text-left text-[11px] text-slate-600"><tr><th className="p-1.5">Time</th><th className="p-1.5">On screen</th><th className="p-1.5">Voiceover</th><th className="p-1.5">Visual</th></tr></thead>
            <tbody>
              {(c.scenes ?? []).map((s: any, i: number) => {
                const start = starts[i]; const end = start + Number(s.seconds || 0);
                return (
                  <tr key={i} className="border-t border-slate-200 align-top">
                    <td className="whitespace-nowrap p-1.5 font-mono text-slate-500">{start}–{end}s</td>
                    <td className="p-1.5 font-semibold">{s.onScreenText}</td>
                    <td className="p-1.5">{s.voiceover}</td>
                    <td className="p-1.5 text-slate-600">{s.visual}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="mt-2"><b>Caption:</b> <Rich text={c.caption} /></div>
          <div><b>CTA:</b> {c.cta}</div>
        </div>
      );
    }
    case "x":
      return (
        <div className="space-y-2 text-[13px] text-slate-900">
          {(c.posts ?? []).map((p: string, i: number) => (
            <div key={i} className="rounded-lg border border-slate-200 bg-white p-2.5">
              <div className="mb-0.5 text-[11px] text-slate-500">{brand} · {i + 1}/{c.posts.length} · {p.length} chars</div>
              <div className="whitespace-pre-line"><Rich text={p} /></div>
            </div>
          ))}
        </div>
      );
    case "carousel":
      return (
        <div className="text-[12px] text-slate-900">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(c.slides ?? []).map((s: any, i: number) => (
              <div key={i} className="flex aspect-[4/5] flex-col rounded-md border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-2">
                <div className="text-[10px] text-slate-400">{i + 1}/{c.slides.length}</div>
                <div className="mt-1 font-bold leading-tight">{s.title}</div>
                <div className="mt-1 text-[11px] text-slate-600">{s.body}</div>
              </div>
            ))}
          </div>
          <div className="mt-2"><b>Caption:</b> <Rich text={c.caption} /></div>
        </div>
      );
    case "community":
      return (
        <div className="rounded-lg border border-slate-200 bg-white p-3 text-[13px] text-slate-900">
          <div className="text-[11px] text-slate-500">{c.communityType}</div>
          <div className="mt-1 font-semibold">{c.title}</div>
          <p className="mt-1 whitespace-pre-line">{c.body}</p>
          <ol className="mt-2 list-decimal pl-5">{(c.takeaways ?? []).map((t: string, i: number) => <li key={i}>{t}</li>)}</ol>
          <p className="mt-2 italic">{c.question}</p>
          {c.link && <div className="mt-1 text-[12px]"><Rich text={c.link} /></div>}
        </div>
      );
  }
}
