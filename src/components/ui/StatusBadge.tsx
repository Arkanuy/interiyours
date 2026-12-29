import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeTone =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "accent";

const toneStyles: Record<BadgeTone, string> = {
  neutral: "bg-[#EAE7DF] text-[#2F3D40] border-[#CBC5B8]",
  info: "bg-[#E3F0F2] text-[#1D4B53] border-[#B4D5DA]",
  success: "bg-[#E2F3EC] text-[#155339] border-[#B3DCCB]",
  warning: "bg-[#FBF0DF] text-[#784812] border-[#E4C59B]",
  danger: "bg-[#FCE8E7] text-[#8B2320] border-[#E8BAB8]",
  accent: "bg-[#FBF0DF] text-[#784812] border-[#E4C59B]",
};

const dotColors: Record<BadgeTone, string> = {
  neutral: "bg-text-secondary",
  info: "bg-action-primary",
  success: "bg-status-success",
  warning: "bg-action-accent",
  danger: "bg-status-danger",
  accent: "bg-action-accent",
};

const STATUS_MAP: Record<string, { label: string; tone: BadgeTone }> = {
  // Order statuses
  BARU: { label: "Baru", tone: "info" },
  MENUNGGU_STP: { label: "Menunggu STP", tone: "warning" },
  PROSES_LINI_2: { label: "Proses Lini 2", tone: "info" },
  QC_PASS: { label: "QC Lolos", tone: "success" },
  QC_REWORK: { label: "Rework QC", tone: "danger" },
  PACKING: { label: "Packing", tone: "accent" },
  SIAP_KIRIM: { label: "Siap Kirim", tone: "success" },
  DIKIRIM: { label: "Dikirim", tone: "info" },
  SELESAI: { label: "Selesai", tone: "success" },
  DIBATALKAN: { label: "Dibatalkan", tone: "danger" },
  // STP statuses
  DRAFT: { label: "Draf", tone: "neutral" },
  TERBIT: { label: "Terbit", tone: "info" },
  BERJALAN: { label: "Berjalan", tone: "accent" },
  PERAKITAN: { label: "Perakitan", tone: "accent" },
  QC: { label: "Tahap QC", tone: "warning" },
  // QC results
  PENDING: { label: "Menunggu QC", tone: "neutral" },
  LOLOS: { label: "Lolos", tone: "success" },
  REWORK: { label: "Rework", tone: "warning" },
  REJECT: { label: "Reject", tone: "danger" },
  // Packing
  MENUNGGU: { label: "Menunggu", tone: "neutral" },
  DIPACKING: { label: "Dipacking", tone: "accent" },
  SIAP_DROPOFF: { label: "Siap Drop-off", tone: "info" },
  DROPOFF_SELESAI: { label: "Drop-off Selesai", tone: "success" },
  // Procurement & PO
  PENGAJUAN: { label: "Pengajuan", tone: "warning" },
  DISETUJUI: { label: "Disetujui", tone: "success" },
  DITOLAK: { label: "Ditolak", tone: "danger" },
  DIPESAN: { label: "Dipesan", tone: "info" },
  DITERIMA: { label: "Diterima", tone: "success" },
  DITERIMA_SEBAGIAN: { label: "Diterima Sebagian", tone: "warning" },
  // Bills & Payroll
  BELUM_BAYAR: { label: "Belum Bayar", tone: "warning" },
  JATUH_TEMPO: { label: "Jatuh Tempo", tone: "danger" },
  LUNAS: { label: "Lunas", tone: "success" },
  FINAL: { label: "Final", tone: "info" },
  DIBAYAR: { label: "Dibayar", tone: "success" },
  // Attendance
  HADIR: { label: "Hadir", tone: "success" },
  TERLAMBAT: { label: "Terlambat", tone: "warning" },
  IZIN: { label: "Izin", tone: "info" },
  SAKIT: { label: "Sakit", tone: "neutral" },
  ALPA: { label: "Alpa", tone: "danger" },
  // Urgency
  NORMAL: { label: "Normal", tone: "neutral" },
  MENDESAK: { label: "Mendesak", tone: "danger" },
};

export interface StatusBadgeProps {
  status: string;
  label?: string;
  tone?: BadgeTone;
  showDot?: boolean;
  className?: string;
}

export function StatusBadge({
  status,
  label,
  tone,
  showDot = false,
  className,
}: StatusBadgeProps) {
  const mapped = STATUS_MAP[status];
  const resolvedTone = tone ?? mapped?.tone ?? "neutral";
  const resolvedLabel = label ?? mapped?.label ?? status.replace(/_/g, " ");

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap",
        toneStyles[resolvedTone],
        className
      )}
    >
      {showDot && (
        <span
          className={cn("h-1.5 w-1.5 rounded-full", dotColors[resolvedTone])}
          aria-hidden="true"
        />
      )}
      {resolvedLabel}
    </span>
  );
}
