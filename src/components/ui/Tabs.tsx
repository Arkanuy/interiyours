"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { STUDIO_SPRING } from "./motion";

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

export interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  layoutId?: string;
  className?: string;
}

export function Tabs({
  items,
  activeId,
  onChange,
  layoutId = "studio-tabs",
  className,
}: TabsProps) {
  const reduce = useReducedMotion();

  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex max-w-full min-w-0 flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap rounded-md border border-border bg-subtle/60 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className
      )}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary",
              isActive
                ? "text-text-primary"
                : "text-text-secondary hover:text-text-primary"
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={reduce ? { duration: 0.08 } : STUDIO_SPRING}
                className="absolute inset-0 rounded-sm bg-surface shadow-card"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "relative z-10 rounded-sm px-1.5 py-0.5 text-xs tabular-nums",
                  isActive
                    ? "bg-subtle text-text-primary"
                    : "bg-border/60 text-text-secondary"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
