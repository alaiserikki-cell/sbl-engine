import { CHANNEL_LABEL, type Asset, type Campaign, type Channel } from "./types";

/** Best posting slots per channel: [day offset from Monday, hour, minute], in priority order. */
export const BEST_TIMES: Record<Channel, [number, number, number][]> = {
  linkedin: [[1, 9, 0], [2, 9, 0], [3, 9, 0]],
  email: [[1, 10, 0], [3, 10, 0]],
  short_video: [[3, 18, 0], [4, 18, 0]],
  x: [[2, 12, 0], [1, 12, 0]],
  carousel: [[1, 8, 30], [3, 8, 30]],
  community: [[0, 11, 0], [2, 11, 0]],
};

export function nextMonday(from = new Date()): Date {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  const add = ((8 - d.getDay()) % 7) || 7;
  d.setDate(d.getDate() + add);
  return d;
}

/** schedule: give every approved asset a slot; drafts/rejected get none. Keeps existing slots stable. */
export function schedule(assets: Asset[], weekStart: Date): Asset[] {
  const taken = new Set(assets.filter((a) => a.status === "approved" && a.scheduledAt).map((a) => a.scheduledAt!));
  return assets.map((a) => {
    if (a.status !== "approved") return a.scheduledAt ? { ...a, scheduledAt: undefined } : a;
    if (a.scheduledAt) return a;
    for (let week = 0; week < 8; week++) {
      for (const [day, h, m] of BEST_TIMES[a.channel]) {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + day + week * 7);
        d.setHours(h, m, 0, 0);
        const iso = d.toISOString();
        if (!taken.has(iso)) {
          taken.add(iso);
          return { ...a, scheduledAt: iso };
        }
      }
    }
    return a;
  });
}

export function headline(a: Asset): string {
  const c = a.content ?? {};
  switch (a.channel) {
    case "linkedin": return c.hook;
    case "email": return c.subject;
    case "short_video": return c.logline;
    case "x": return c.posts?.[0];
    case "carousel": return c.slides?.[0]?.title;
    case "community": return c.title;
  }
}

export function scheduled(c: Campaign): Asset[] {
  return c.assets
    .filter((a) => a.status === "approved" && a.scheduledAt)
    .sort((a, b) => a.scheduledAt!.localeCompare(b.scheduledAt!));
}

const csvCell = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;

export function toCSV(c: Campaign, shortUrl: (a: Asset) => string): string {
  const rows = [["Date", "Time", "Channel", "Asset ID", "Status", "Score", "Headline", "Tracking link", "Note"]];
  for (const a of scheduled(c)) {
    const d = new Date(a.scheduledAt!);
    rows.push([
      d.toLocaleDateString("en-CA"),
      d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      CHANNEL_LABEL[a.channel],
      a.id,
      a.status,
      String(a.score ?? ""),
      headline(a) ?? "",
      shortUrl(a),
      "SIMULATED: nothing is posted",
    ]);
  }
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (m) => "\\" + m).replace(/\r?\n/g, "\\n");

export function toICS(c: Campaign, shortUrl: (a: Asset) => string): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SBL.so//Content Distribution Engine//EN", "CALSCALE:GREGORIAN"];
  for (const a of scheduled(c)) {
    const start = new Date(a.scheduledAt!);
    const end = new Date(start.getTime() + 30 * 60000);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${a.id}@sbl-engine`,
      `DTSTAMP:${icsDate(new Date())}`,
      `DTSTART:${icsDate(start)}`,
      `DTEND:${icsDate(end)}`,
      `SUMMARY:${icsText(`[SIMULATED] ${CHANNEL_LABEL[a.channel]}: ${headline(a) ?? ""}`)}`,
      `DESCRIPTION:${icsText(`Simulated publishing slot. Nothing is posted.\nTracking link: ${shortUrl(a)}`)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
