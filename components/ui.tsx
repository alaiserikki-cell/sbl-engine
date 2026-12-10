"use client";
import type { ReactNode } from "react";
import type { AssetStatus } from "@/lib/types";

export function Button({
  children, onClick, variant = "secondary", disabled, title, type = "button",
}: {
  children: ReactNode; onClick?: () => void; variant?: "primary" | "secondary" | "danger" | "ghost" | "success";
  disabled?: boolean; title?: string; type?: "button" | "submit";
}) {
  // Each variant: resting look + the colour that sweeps up on hover (--sweep).
  const styles = {
    primary: "bg-ink text-paper-light border border-ink [--sweep:var(--color-brand)]",
    secondary: "bg-paper-light text-ink border border-ink/80 hover:text-paper-light [--sweep:var(--color-ink)]",
    success: "bg-emerald-600 text-white border border-emerald-600 [--sweep:var(--color-ink)]",
    danger: "bg-paper-light text-red-700 border border-red-300 hover:text-white hover:border-red-600 [--sweep:#dc2626]",
    ghost: "text-slate-700 border border-transparent hover:text-paper-light [--sweep:var(--color-ink)]",
  }[variant];
  return (
    <button type={type} title={title} disabled={disabled} onClick={onClick}
      className={`btn rounded-full px-4 py-1.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-35 ${styles}`}>
      {children}
    </button>
  );
}

export function SimBadge({ label = "SIMULATED" }: { label?: string }) {
  return <span className="ml-1 rounded-full bg-blush px-1.5 py-px text-[9px] font-bold tracking-wider text-brand-deep ring-1 ring-brand/30">{label}</span>;
}
export function TrackedBadge() {
  return <span className="ml-1 rounded-full bg-ink px-1.5 py-px text-[9px] font-bold tracking-wider text-paper-light">TRACKED</span>;
}

export function StatusPill({ status }: { status: AssetStatus }) {
  const s = {
    draft: "bg-slate-100 text-slate-700 ring-1 ring-slate-300",
    approved: "bg-emerald-600 text-white",
    rejected: "bg-red-100 text-red-700 ring-1 ring-red-200",
    needs_human: "bg-brand text-white",
  }[status];
  const label = { draft: "Draft", approved: "Approved", rejected: "Rejected", needs_human: "Needs human" }[status];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors duration-500 ${s}`}>{label}</span>;
}

export function ScoreBadge({ score, history }: { score?: number; history?: number[] }) {
  if (score === undefined) return <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">Not scored</span>;
  const c = score >= 8.5 ? "bg-ink" : score > 5 ? "bg-amber-500" : "bg-red-600";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block -rotate-3 rounded-full px-2.5 py-0.5 text-xs font-bold text-white transition-transform duration-300 hover:rotate-3 hover:scale-110 ${c}`}>{score.toFixed(1)}/10</span>
      {history && history.length > 1 && (
        <span className="text-[11px] text-slate-500" title="Score after each automatic rewrite">{history.map((h) => h.toFixed(1)).join(" → ")}</span>
      )}
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`lift rounded-3xl border border-slate-200 bg-paper-light p-5 ${className}`}>{children}</div>;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-[border-color,box-shadow] duration-300 hover:border-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15";

export function Spinner() {
  return <span className="loop-spin inline-block h-3.5 w-3.5 rounded-full border-2 border-brand/25 border-t-brand" />;
}
