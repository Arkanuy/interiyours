"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "./motion";

export interface KpiCardProps {
  label: string;
  value: number | string;
  formatter?: (val: number) => string;
  helper?: string;
  delta?: {
    text: string;
    tone?: "positive" | "negative" | "neutral";
  };
  icon?: React.ReactNode;
  emphasis?: "default" | "primary" | "accent";
  className?: string;
}

const deltaToneClass = {
  positive: "text-status-success",
  negative: "text-status-danger",
  neutral: "text-text-secondary",
};

export function KpiCard({
  label,
  value,
  formatter,
  helper,
  delta,
  icon,
  emphasis = "default",
  className,
}: KpiCardProps) {
  return (
    <div
      className={cn(
        "min-w-0 max-w-full rounded-xl border border-border bg-surface p-5 shadow-card transition-colors",
        emphasis === "primary" && "border-action-primary/40 bg-[#F9FCFC]",
        emphasis === "accent" && "border-action-accent/40 bg-[#FCF9F4]",
        className
      )}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <p className="min-w-0 break-words text-xs font-medium text-text-secondary">{label}</p>
        {icon && (
          <div className="text-text-secondary/80" aria-hidden="true">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-2.5 flex items-baseline gap-2">
        <div className="text-2xl font-bold tracking-tight text-text-primary tabular-nums">
          {typeof value === "number" ? (
            <AnimatedNumber value={value} formatter={formatter} />
          ) : (
            value
          )}
        </div>
      </div>

      {(delta || helper) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
          {delta && (
            <span
              className={cn(
                "font-medium",
                deltaToneClass[delta.tone ?? "neutral"]
              )}
            >
              {delta.text}
            </span>
          )}
          {helper && <span className="text-text-secondary">{helper}</span>}
        </div>
      )}
    </div>
  );
}
