"use client";

import * as React from "react";

interface ShippingLabelProps {
  orderCode: string;
  courier: string;
  trackingNumber: string;
  customerName: string;
  shippingAddress: string | null;
  channel: string;
  packageCount: number;
  items: { itemName: string; sku: string; qty: number }[];
  needsWoodenCrate?: boolean;
}

/**
 * Deterministic Code-128-style vertical SVG barcode from tracking code string.
 */
function BarcodeSvg({ code }: { code: string }) {
  const safe = code || "INT-000000";
  const bars: { x: number; w: number }[] = [];
  let cursor = 6;
  for (let i = 0; i < safe.length; i++) {
    const ch = safe.charCodeAt(i);
    const w1 = (ch % 3) + 1;
    const g1 = ((ch >> 2) % 2) + 1;
    const w2 = ((ch >> 3) % 2) + 1;
    const g2 = ((ch >> 4) % 3) + 1;
    bars.push({ x: cursor, w: w1 });
    cursor += w1 + g1;
    bars.push({ x: cursor, w: w2 });
    cursor += w2 + g2;
  }
  const totalWidth = Math.max(180, cursor + 6);

  return (
    <svg
      viewBox={`0 0 ${totalWidth} 44`}
      className="h-11 w-full max-w-[240px]"
      role="img"
      aria-label={`Barcode ${safe}`}
    >
      <rect x="0" y="0" width={totalWidth} height="44" fill="#FFFFFF" />
      {bars.map((b, idx) => (
        <rect key={idx} x={b.x} y="4" width={b.w} height="36" fill="#111D20" />
      ))}
    </svg>
  );
}

export function ShippingLabelCard({
  orderCode,
  courier,
  trackingNumber,
  customerName,
  shippingAddress,
  channel,
  packageCount,
  items,
  needsWoodenCrate,
}: ShippingLabelProps) {
  const displayCode = trackingNumber || orderCode;
  return (
    <div className="rounded-lg border-2 border-brand-dark bg-surface p-4 text-xs text-text-primary space-y-2.5">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <div>
          <p className="font-mono text-xs font-bold tracking-wide text-brand-dark">
            INTERIYOURS STUDIO
          </p>
          <p className="text-xs text-text-secondary">Label 100 × 150 mm · {channel}</p>
        </div>
        <span className="rounded-sm bg-brand-dark px-2.5 py-1 font-mono text-xs font-bold text-white">
          {courier}
        </span>
      </div>

      <div className="flex flex-col items-center rounded-md border border-border bg-white px-3 py-2">
        <BarcodeSvg code={displayCode} />
        <p className="mt-1 font-mono text-xs font-bold tracking-wider text-text-primary">
          {displayCode}
        </p>
      </div>

      <div className="space-y-1 border-b border-border pb-2">
        <p className="text-xs text-text-secondary">Penerima:</p>
        <p className="text-sm font-semibold text-text-primary">{customerName}</p>
        <p className="text-xs text-text-secondary">
          {shippingAddress || "Bandung, Jawa Barat (Sesuai Resi Marketplace)"}
        </p>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono font-semibold text-brand-dark">{orderCode}</span>
          <span className="font-mono text-text-secondary">
            {packageCount} koli{needsWoodenCrate ? " · PACKING KAYU" : ""}
          </span>
        </div>
        <p className="text-xs text-text-secondary">
          {items.map((i) => `${i.itemName} (${i.sku}) ×${i.qty}`).join(", ")}
        </p>
      </div>
    </div>
  );
}
