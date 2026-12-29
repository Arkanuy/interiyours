"use client";

import * as React from "react";
import {
  motion,
  animate,
  useReducedMotion,
  AnimatePresence,
  type HTMLMotionProps,
} from "framer-motion";
import { cn } from "@/lib/utils";

export const STUDIO_EASE = [0.22, 1, 0.36, 1] as const;

export const STUDIO_SPRING = {
  type: "spring" as const,
  stiffness: 380,
  damping: 32,
  mass: 0.8,
};

interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

export function PageTransition({ children, className }: PageTransitionProps) {
  const reduce = useReducedMotion();

  if (reduce) {
    return <div className={cn("min-w-0 max-w-full", className)}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: STUDIO_EASE }}
      className={cn("min-w-0 max-w-full", className)}
    >
      {children}
    </motion.div>
  );
}

interface StaggerContainerProps {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
}

export function StaggerContainer({
  children,
  className,
  staggerDelay = 0.045,
}: StaggerContainerProps) {
  const reduce = useReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: staggerDelay,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 8 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.22, ease: STUDIO_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface AnimatedCardProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
  interactive?: boolean;
}

export function AnimatedCard({
  children,
  className,
  interactive = false,
  ...props
}: AnimatedCardProps) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      whileHover={interactive && !reduce ? { y: -2 } : undefined}
      whileTap={interactive && !reduce ? { scale: 0.992 } : undefined}
      transition={{ duration: 0.16, ease: STUDIO_EASE }}
      className={cn(
        "min-w-0 max-w-full rounded-xl border border-border bg-surface shadow-card transition-colors",
        interactive && "cursor-pointer hover:border-action-primary/60",
        className
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
}

interface AnimatedNumberProps {
  value: number;
  formatter?: (val: number) => string;
  className?: string;
}

/**
 * AnimatedNumber: deterministic ease-out rollup that ALWAYS lands on the 100% exact target integer.
 * Respects prefers-reduced-motion.
 */
export function AnimatedNumber({
  value,
  formatter = (v) => Math.round(v).toLocaleString("id-ID"),
  className,
}: AnimatedNumberProps) {
  const reduce = useReducedMotion();
  const [displayValue, setDisplayValue] = React.useState<number>(value);
  const prevValueRef = React.useRef<number>(value);

  React.useEffect(() => {
    if (reduce) {
      setDisplayValue(value);
      prevValueRef.current = value;
      return;
    }

    const from = prevValueRef.current === value ? 0 : prevValueRef.current;
    const controls = animate(from, value, {
      duration: 0.45,
      ease: STUDIO_EASE,
      onUpdate: (latest) => setDisplayValue(latest),
      onComplete: () => {
        setDisplayValue(value);
        prevValueRef.current = value;
      },
    });

    return () => {
      controls.stop();
      prevValueRef.current = value;
    };
  }, [value, reduce]);

  return (
    <span className={cn("tabular-nums", className)}>
      {formatter(displayValue)}
    </span>
  );
}

export function FadeIn({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, delay, ease: STUDIO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface SlideDrawerProps {
  open: boolean;
  onClose: () => void;
  side?: "left" | "right";
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}

export function SlideDrawer({
  open,
  onClose,
  side = "right",
  children,
  className,
  ariaLabel = "Panel samping",
}: SlideDrawerProps) {
  const reduce = useReducedMotion();

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const xOffset = side === "left" ? -320 : 320;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-brand-dark/50"
          />
          <motion.div
            initial={reduce ? { opacity: 0 } : { x: xOffset }}
            animate={reduce ? { opacity: 1 } : { x: 0 }}
            exit={reduce ? { opacity: 0 } : { x: xOffset }}
            transition={reduce ? { duration: 0.14 } : STUDIO_SPRING}
            className={cn(
              "relative z-10 flex h-full w-full max-w-sm flex-col bg-surface shadow-elevated",
              side === "right" ? "ml-auto" : "mr-auto",
              className
            )}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
