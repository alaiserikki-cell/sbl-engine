"use client";
import { headline, scheduled, toCSV, toICS } from "@/lib/schedule";
import type { Asset, Campaign } from "@/lib/types";
import { CHANNEL_LABEL } from "@/lib/types";
import { download, slugify } from "@/lib/util";
import { Button, Card } from "./ui";

export const CHANNEL_COLOR: Record<string, string> = {
  linkedin: "bg-ink text-paper-light border-ink",
  email: "bg-brand text-white border-brand",
  short_video: "bg-blush text-brand-deep border-brand/30",
  x: "bg-slate-200 text-slate-900 border-slate-300",
  carousel: "bg-amber-100 text-amber-900 border-amber-300",
  community: "bg-emerald-100 text-emerald-900 border-emerald-300",
};

export function SimulatedBanner() {
  return (
    <div className="mb-4 rounded-2xl border-2 border-dashed border-brand bg-blush px-3 py-2 text-center text-sm font-bold tracking-wide text-brand-deep">
      SIMULATED PUBLISHING: nothing is posted
    </div>
  );
}

const startOfWeek = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};

export function ScheduleTab({ campaign }: { campaign: Campaign }) {
  const items = scheduled(campaign);
  const shortUrl = (a: Asset) => a.trackingUrl ?? "";
  const name = slugify(campaign.input.campaignName || campaign.name);
  const weeks = [...new Set(items.map((a) => startOfWeek(new Date(a.scheduledAt!)).getTime()))].sort();
  const pending = campaign.assets.filter((a) => a.status !== "approved" && a.status !== "rejected").length;

  return (
    <div>
      <SimulatedBanner />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="text-sm text-slate-600">
          {items.length} approved post{items.length === 1 ? "" : "s"} placed in best-time slots.
          {pending > 0 && ` ${pending} not approved yet, so not on the calendar.`}
        </p>
        <div className="ml-auto flex gap-2">
          <Button onClick={() => download(`${name}-schedule.csv`, toCSV(campaign, shortUrl), "text/csv")}>Export CSV</Button>
          <Button onClick={() => download(`${name}-schedule.ics`, toICS(campaign, shortUrl), "text/calendar")}>Export .ics</Button>
        </div>
      </div>
      {weeks.map((w) => <WeekView key={w} start={new Date(w)} items={items} />)}
    </div>
  );
}

function WeekView({ start, items }: { start: Date; items: Asset[] }) {
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d; });
  return (
    <Card className="mb-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-700">Week of {start.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</h3>
      <div className="grid grid-cols-7 gap-2">
        {days.map((d) => {
          const dayItems = items.filter((a) => new Date(a.scheduledAt!).toDateString() === d.toDateString());
          return (
            <div key={d.toISOString()} className="min-h-40 rounded-md bg-slate-50 p-1.5">
              <div className="mb-1.5 text-center text-xs font-semibold text-slate-500">{d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" })}</div>
              <div className="space-y-1.5">
                {dayItems.map((a) => (
                  <div key={a.id} className={`rounded-xl border p-1.5 text-[11px] transition-transform duration-300 ease-out hover:-translate-y-0.5 hover:-rotate-2 ${CHANNEL_COLOR[a.channel]}`}>
                    <div className="font-bold">{new Date(a.scheduledAt!).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {CHANNEL_LABEL[a.channel]}</div>
                    <div className="line-clamp-3">{headline(a)}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
