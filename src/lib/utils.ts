import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatYyyymmdd(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

export function generateOrderCode(seq: number, date: Date = new Date()): string {
  return `ORD-${formatYyyymmdd(date)}-${String(seq).padStart(3, "0")}`;
}

export function generateStpL1Code(seq: number, mondayDate: Date = new Date()): string {
  return `STP-L1-${formatYyyymmdd(mondayDate)}-${String(seq).padStart(3, "0")}`;
}

export function generateStpL2Code(
  batch: "B01" | "B02" | "T01",
  date: Date = new Date()
): string {
  return `STP-L2-${formatYyyymmdd(date)}-${batch}`;
}

export function generatePayrollCode(seq: number, date: Date = new Date()): string {
  const ym = formatYyyymmdd(date).slice(0, 6);
  return `GJI-${ym}-${String(seq).padStart(3, "0")}`;
}

export function generatePurchaseRequestCode(seq: number, date: Date = new Date()): string {
  return `PB-${formatYyyymmdd(date)}-${String(seq).padStart(3, "0")}`;
}

export function generateGrCode(seq: number, date: Date = new Date()): string {
  return `GR-${formatYyyymmdd(date)}-${String(seq).padStart(3, "0")}`;
}

export function generateInventoryReportCode(
  prefix: "LS-L1" | "LP-STOK-L2" | "LP-PACKING",
  seq: number,
  date: Date = new Date()
): string {
  return `${prefix}-${formatYyyymmdd(date)}-${String(seq).padStart(3, "0")}`;
}

export function generateBillCode(seq: number, date: Date = new Date()): string {
  const ym = formatYyyymmdd(date).slice(0, 6);
  return `BILL-${ym}-${String(seq).padStart(3, "0")}`;
}

export function generateTransactionCode(seq: number, date: Date = new Date()): string {
  return `TRX-${formatYyyymmdd(date)}-${String(seq).padStart(3, "0")}`;
}
