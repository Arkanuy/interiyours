"use client";

import * as React from "react";

interface OpsPageHeaderProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function OpsPageHeader({
  icon,
  title,
  subtitle,
  actions,
}: OpsPageHeaderProps) {
  return (
    <div className="mb-6 flex min-w-0 flex-col items-start gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
      <div className="flex min-w-0 items-center gap-3.5">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-dark text-white shadow-card"
          aria-hidden="true"
        >
          {icon}
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-text-primary sm:text-2xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-sm text-text-secondary">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
