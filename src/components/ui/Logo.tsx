import * as React from "react";
import { cn } from "@/lib/utils";

export interface InteriyoursLogoProps {
  theme?: "dark" | "light";
  variant?: "horizontal" | "mark";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const markSizes = {
  sm: "h-8 w-8",
  md: "h-9 w-9",
  lg: "h-11 w-11",
};

/**
 * InteriyoursLogo: exact Figma brand mark (20:166 / 20:153).
 * Uses crisp 12px Plus Jakarta Sans subtitle in compact sidebars (WCAG AA+ legible),
 * and Dancing Script (>= 15px) on large login hero surfaces.
 */
export function InteriyoursLogo({
  theme = "dark",
  variant = "horizontal",
  size = "md",
  className,
}: InteriyoursLogoProps) {
  const isDark = theme === "dark";
  const boxFill = isDark ? "#FFFFFF" : "#2C5E66";
  const arcStroke = isDark ? "#142629" : "#FFFFFF";

  const mark = (
    <svg
      viewBox="10 6 34 34"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", markSizes[size])}
      aria-hidden="true"
    >
      <path
        d="M37.2001 6.67999H16.8001C13.4201 6.67999 10.6801 9.42001 10.6801 12.8V33.2C10.6801 36.58 13.4201 39.32 16.8001 39.32H37.2001C40.58 39.32 43.3201 36.58 43.3201 33.2V12.8C43.3201 9.42001 40.58 6.67999 37.2001 6.67999Z"
        fill={boxFill}
      />
      <path
        d="M16.12 20.28C16.7305 17.857 18.1323 15.7071 20.1032 14.1712C22.0741 12.6353 24.5013 11.8012 27 11.8012C29.4987 11.8012 31.9259 12.6353 33.8968 14.1712C35.8677 15.7071 37.2695 17.857 37.88 20.28"
        stroke={arcStroke}
        strokeWidth="2.89"
        strokeLinecap="round"
      />
      <path
        d="M37.88 25.72C37.2695 28.143 35.8677 30.2929 33.8968 31.8288C31.9259 33.3647 29.4987 34.1988 27 34.1988C24.5013 34.1988 22.0741 33.3647 20.1032 31.8288C18.1323 30.2929 16.7305 28.143 16.12 25.72"
        stroke={arcStroke}
        strokeWidth="2.89"
        strokeLinecap="round"
      />
    </svg>
  );

  if (variant === "mark") {
    return (
      <span
        className={cn("inline-flex items-center", className)}
        aria-label="Interiyours"
      >
        {mark}
      </span>
    );
  }

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      {mark}
      <div className="flex flex-col leading-tight">
        <span
          className={cn(
            "font-display font-extrabold tracking-[0.06em]",
            size === "lg" ? "text-[18px]" : "text-[15px]",
            isDark ? "text-white" : "text-brand-dark"
          )}
        >
          INTERIYOURS
        </span>
        {size === "lg" ? (
          <span
            className={cn(
              "mt-0.5 font-script text-[15px] font-semibold",
              isDark ? "text-[#C6D8DA]" : "text-text-secondary"
            )}
          >
            For Your Home Decoration
          </span>
        ) : (
          <span
            className={cn(
              "text-xs font-medium tracking-[0.02em]",
              isDark ? "text-[#C6D8DA]" : "text-text-secondary"
            )}
          >
            Studio Home Decor
          </span>
        )}
      </div>
    </div>
  );
}
