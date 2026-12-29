"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, LogOut } from "lucide-react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { cn } from "@/lib/utils";

export type ConfirmTone = "default" | "warning" | "danger" | "logout";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
}

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  loading?: boolean;
}

const toneStyles: Record<
  ConfirmTone,
  {
    iconBg: string;
    iconColor: string;
    buttonVariant: "primary" | "danger" | "accent";
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  default: {
    iconBg: "bg-[#E3F0F2] border-[#B6D1D6]",
    iconColor: "text-action-primary",
    buttonVariant: "primary",
    Icon: CheckCircle2,
  },
  warning: {
    iconBg: "bg-[#FDF2E3] border-[#E7C69C]",
    iconColor: "text-action-accent",
    buttonVariant: "accent",
    Icon: AlertTriangle,
  },
  danger: {
    iconBg: "bg-[#FBEAEA] border-[#E5B8B6]",
    iconColor: "text-status-danger",
    buttonVariant: "danger",
    Icon: AlertTriangle,
  },
  logout: {
    iconBg: "bg-[#FBEAEA] border-[#E5B8B6]",
    iconColor: "text-status-danger",
    buttonVariant: "danger",
    Icon: LogOut,
  },
};

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Ya, Lanjutkan",
  cancelLabel = "Batal",
  tone = "default",
  loading = false,
}: ConfirmDialogProps) {
  const style = toneStyles[tone] ?? toneStyles.default;
  const Icon = style.Icon ?? Info;

  return (
    <Modal
      open={open}
      onClose={loading ? () => undefined : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={loading}
            onClick={onClose}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={style.buttonVariant}
            size="sm"
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border",
            style.iconBg
          )}
        >
          <Icon className={cn("h-5 w-5", style.iconColor)} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-relaxed text-text-secondary">
            {description ??
              "Pastikan data dan pilihan Anda sudah sesuai sebelum melanjutkan tindakan ini."}
          </p>
        </div>
      </div>
    </Modal>
  );
}

interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = React.createContext<ConfirmContextValue | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<{
    open: boolean;
    options: ConfirmOptions;
  }>({
    open: false,
    options: { title: "" },
  });

  const resolverRef = React.useRef<((value: boolean) => void) | null>(null);

  const confirm = React.useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }
      resolverRef.current = resolve;
      setState({ open: true, options });
    });
  }, []);

  const handleResolve = React.useCallback((result: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setState((prev) => ({ ...prev, open: false }));
    if (resolve) resolve(result);
  }, []);

  const contextValue = React.useMemo(() => ({ confirm }), [confirm]);

  return (
    <ConfirmContext.Provider value={contextValue}>
      {children}
      <ConfirmDialog
        open={state.open}
        onClose={() => handleResolve(false)}
        onConfirm={() => handleResolve(true)}
        title={state.options.title}
        description={state.options.description}
        confirmLabel={state.options.confirmLabel}
        cancelLabel={state.options.cancelLabel}
        tone={state.options.tone}
      />
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = React.useContext(ConfirmContext);
  if (!ctx) {
    return async (options: ConfirmOptions) => {
      if (typeof window === "undefined") return false;
      return window.confirm(
        options.description
          ? `${options.title}\n\n${options.description}`
          : options.title
      );
    };
  }
  return ctx.confirm;
}
