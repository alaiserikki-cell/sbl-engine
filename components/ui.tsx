"use client";
import type { ReactNode } from "react";
import type { AssetStatus } from "@/lib/types";

export function Button({
  children, onClick, variant = "secondary", disabled, title, type = "button",
}: {
  children: ReactNode; onClick?: () => void; variant?: "primary" | "secondary" | "danger" | "ghost" | "success";
  disabled?: boolean; title?: string; type?: "button" | "submit";
}) {
  const styles = {
    primary: "bg-slate-900 text-white hover:bg-slate-700",
    secondary: "bg-white text-slate-800 border border-slate-300 hover:bg-slate-50",
    success: "bg-emerald-600 text-white hover:bg-emerald-500",
    danger: "bg-white text-red-700 border border-red-300 hover:bg-red-50",
    ghost: "text-slate-600 hover:bg-slate-100",
  }[variant];
  return (
    <button type={type} title={title} disabled={disabled} onClick={onClick}
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${styles}`}>
      {children}
    </button>
  );
}

export function SimBadge({ label = "SIMULATED" }: { label?: string }) {
  return <span className="ml-1 rounded bg-amber-100 px-1 py-px text-[9px] font-bold tracking-wide text-amber-800">{label}</span>;
}
export function TrackedBadge() {
  return <span className="ml-1 rounded bg-emerald-100 px-1 py-px text-[9px] font-bold tracking-wide text-emerald-800">TRACKED</span>;
}

export function StatusPill({ status }: { status: AssetStatus }) {
  const s = {
    draft: "bg-slate-100 text-slate-700",
    approved: "bg-emerald-100 text-emerald-800",
    rejected: "bg-red-100 text-red-700",
    needs_human: "bg-orange-100 text-orange-800",
  }[status];
  const label = { draft: "Draft", approved: "Approved", rejected: "Rejected", needs_human: "Needs human" }[status];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${s}`}>{label}</span>;
}

export function ScoreBadge({ score, history }: { score?: number; history?: number[] }) {
  if (score === undefined) return <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500">Not scored</span>;
  const c = score >= 8.5 ? "bg-emerald-600" : score > 5 ? "bg-amber-500" : "bg-red-600";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`rounded-md px-2 py-0.5 text-xs font-bold text-white ${c}`}>{score.toFixed(1)}/10</span>
      {history && history.length > 1 && (
        <span className="text-[11px] text-slate-500" title="Score after each automatic rewrite">{history.map((h) => h.toFixed(1)).join(" → ")}</span>
      )}
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>{children}</div>;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-400";

export function Spinner() {
  return <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />;
}
