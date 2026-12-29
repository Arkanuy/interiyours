import * as React from "react";
import { cn } from "@/lib/utils";

const CHANNEL_CONFIG: Record<
  string,
  { label: string; className: string }
> = {
  SHOPEE: {
    label: "Shopee",
    className: "bg-[#FDF0EB] text-[#B9461E] border-[#F0CFC2]",
  },
  TOKOPEDIA: {
    label: "Tokopedia",
    className: "bg-[#EAF5ED] text-[#226B38] border-[#C5E3CD]",
  },
  TIKTOK_SHOP: {
    label: "TikTok Shop",
    className: "bg-[#EFEFEF] text-[#1D2426] border-[#D4D6D7]",
  },
  WHATSAPP: {
    label: "WhatsApp",
    className: "bg-[#E9F6F0] text-[#1D6B4A] border-[#C1E4D4]",
  },
  OFFLINE: {
    label: "Studio Offline",
    className: "bg-subtle text-text-secondary border-border",
  },
};

export interface ChannelTagProps {
  channel: string;
  className?: string;
}

export function ChannelTag({ channel, className }: ChannelTagProps) {
  const cfg = CHANNEL_CONFIG[channel] ?? {
    label: channel,
    className: "bg-subtle text-text-secondary border-border",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap",
        cfg.className,
        className
      )}
    >
      {cfg.label}
    </span>
  );
}
