"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  Layers,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Wrench,
} from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  ChannelTag,
  KpiCard,
  PageTransition,
  StaggerContainer,
  StaggerItem,
  StatusBadge,
} from "@/components/ui";
import { formatDate, formatNumber, formatRupiah } from "@/lib/utils";
import { OpsPageHeader } from "./_components/OpsPageHeader";

interface DashboardData {
  kpis: {
    activeOrdersCount: number;
    awaitingStpCount: number;
    inLini2Count: number;
    readyToShipCount: number;
    packingQueueCount: number;
    criticalMaterialsCount: number;
    pendingProcurementsCount: number;
    activeRevenue: number;
  };
  activeStpL1: Array<{
    id: string;
    stpCode: string;
    status: string;
    weekStartDate: string;
    weekEndDate: string;
    totalPoints: number;
    targetQty: number;
    completedQty: number;
    itemCount: number;
  }>;
  activeStpL2: Array<{
    id: string;
    stpCode: string;
    batch: string;
    status: string;
    productionDate: string;
    totalOrders: number;
    doneOrders: number;
    qcPassed: number;
    qcRework: number;
  }>;
  criticalMaterials: Array<{
    id: string;
    sku: string;
    name: string;
    stock: number;
    minStock: number;
    unit: string;
    pointsPerUnit: number;
  }>;
  recentOrders: Array<{
    id: string;
    orderCode: string;
    channel: string;
    customerName: string;
    status: string;
    totalAmount: number;
    createdAt: string;
    items: Array<{ id: string; productName: string; qty: number }>;
  }>;
}

export default function OperasionalDashboardPage() {
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/dashboard");
      const json = (await res.json()) as DashboardData & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat ringkasan operasional.");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppShell role="ADMIN_OPERASIONAL">
      <PageTransition className="min-w-0 max-w-full space-y-6">
        <OpsPageHeader
          icon={<ShoppingBag className="h-5 w-5" />}
          title="Ringkasan Operasional"
          subtitle="Pantau antrean pesanan, progres STP Lini 1 dan Lini 2, serta stok bahan kritis."
          actions={
            <>
              <Button variant="secondary" size="sm" onClick={() => void load()} loading={loading}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Muat Ulang
              </Button>
              <Link href="/operasional/stp/lini-1?wizard=1">
                <Button variant="secondary" size="sm">
                  <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                  Buat STP Lini 1
                </Button>
              </Link>
              <Link href="/operasional/orderan?new=1">
                <Button variant="primary" size="sm">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Tambah Pesanan
                </Button>
              </Link>
            </>
          }
        />
        {error && (
          <div className="rounded-xl border border-status-danger/40 bg-[#FCE8E7] px-4 py-3 text-sm text-[#8B2320] flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={() => void load()}>
              Coba Lagi
            </Button>
          </div>
        )}

        {/* Primary KPI Row */}
        <StaggerContainer className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StaggerItem className="min-w-0">
            <KpiCard
              label="Pesanan Aktif"
              value={data?.kpis.activeOrdersCount ?? 0}
              helper={`${data?.kpis.awaitingStpCount ?? 0} menunggu alokasi STP`}
              emphasis="primary"
              icon={<ShoppingBag className="h-4 w-4" />}
            />
          </StaggerItem>
          <StaggerItem className="min-w-0">
            <KpiCard
              label="Proses Perakitan Lini 2"
              value={data?.kpis.inLini2Count ?? 0}
              helper={`${data?.kpis.readyToShipCount ?? 0} di packing atau siap kirim`}
              icon={<ClipboardList className="h-4 w-4" />}
            />
          </StaggerItem>
          <StaggerItem className="min-w-0">
            <KpiCard
              label="Nilai Pesanan Aktif"
              value={data?.kpis.activeRevenue ?? 0}
              formatter={(v) => formatRupiah(Math.round(v))}
              helper="Total pesanan berjalan"
              icon={<Package className="h-4 w-4" />}
            />
          </StaggerItem>
          <StaggerItem className="min-w-0">
            <KpiCard
              label="Bahan Stok Kritis"
              value={data?.kpis.criticalMaterialsCount ?? 0}
              helper={`${data?.kpis.pendingProcurementsCount ?? 0} pengajuan pengadaan terbuka`}
              emphasis={
                (data?.kpis.criticalMaterialsCount ?? 0) > 0 ? "accent" : "default"
              }
              icon={<AlertTriangle className="h-4 w-4" />}
            />
          </StaggerItem>
        </StaggerContainer>

        {/* Main 2-column Asymmetric Layout */}
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-6 lg:col-span-7">
            {/* Active STP Lini 1 */}
            <section className="min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-surface shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-text-primary">
                    STP Lini 1 Berjalan
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Produksi komponen mingguan Senin sampai Jumat
                  </p>
                </div>
                <Link
                  href="/operasional/stp/lini-1"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-action-primary hover:underline"
                >
                  Kelola Lini 1
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="divide-y divide-border/80">
                {loading && !data ? (
                  <div className="px-5 py-6 text-sm text-text-secondary">
                    Memuat jadwal STP Lini 1...
                  </div>
                ) : data && data.activeStpL1.length > 0 ? (
                  data.activeStpL1.map((stp) => {
                    const pct =
                      stp.targetQty > 0
                        ? Math.min(100, Math.round((stp.completedQty / stp.targetQty) * 100))
                        : 0;
                    return (
                      <div key={stp.id} className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-sm font-semibold text-text-primary">
                              {stp.stpCode}
                            </span>
                            <StatusBadge status={stp.status} showDot />
                          </div>
                          <span className="text-xs text-text-secondary">
                            {formatDate(stp.weekStartDate)} s.d. {formatDate(stp.weekEndDate)}
                          </span>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-text-secondary">
                            Progres komponen ({stp.itemCount} SKU, {formatNumber(stp.totalPoints, 1)} pt)
                          </span>
                          <span className="font-semibold tabular-nums text-text-primary">
                            {stp.completedQty} / {stp.targetQty} pcs ({pct}%)
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-subtle">
                          <div
                            className="h-full bg-action-primary transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="px-5 py-6 text-sm text-text-secondary">
                    Belum ada STP Lini 1 aktif minggu ini. Buat STP baru untuk memulai produksi komponen.
                  </div>
                )}
              </div>
            </section>

            {/* Active STP Lini 2 */}
            <section className="min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-surface shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-text-primary">
                    STP Lini 2 Per Batch
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Perakitan pesanan dan pemeriksaan QC 10 menit
                  </p>
                </div>
                <Link
                  href="/operasional/stp/lini-2"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-action-primary hover:underline"
                >
                  Alokasi Batch
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="divide-y divide-border/80">
                {loading && !data ? (
                  <div className="px-5 py-6 text-sm text-text-secondary">
                    Memuat batch STP Lini 2...
                  </div>
                ) : data && data.activeStpL2.length > 0 ? (
                  data.activeStpL2.map((stp) => {
                    const pct =
                      stp.totalOrders > 0
                        ? Math.round((stp.doneOrders / stp.totalOrders) * 100)
                        : 0;
                    return (
                      <div key={stp.id} className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-text-primary">
                              {stp.stpCode}
                            </span>
                            <span className="rounded-sm border border-border bg-subtle px-2 py-0.5 text-xs font-medium text-text-primary">
                              {stp.batch === "B01"
                                ? "Batch 1"
                                : stp.batch === "B02"
                                ? "Batch 2"
                                : "Tambahan"}
                            </span>
                            <StatusBadge status={stp.status} />
                          </div>
                          <span className="text-xs text-text-secondary">
                            {formatDate(stp.productionDate)}
                          </span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
                          <span>
                            Dirakit:{" "}
                            <strong className="font-semibold text-text-primary tabular-nums">
                              {stp.doneOrders}/{stp.totalOrders}
                            </strong>{" "}
                            order ({pct}%)
                          </span>
                          <span>
                            QC Lolos:{" "}
                            <strong className="font-semibold text-status-success tabular-nums">
                              {stp.qcPassed}
                            </strong>
                            {stp.qcRework > 0 && (
                              <>
                                {" "}
                                | Rework:{" "}
                                <strong className="font-semibold text-status-danger tabular-nums">
                                  {stp.qcRework}
                                </strong>
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="px-5 py-6 text-sm text-text-secondary">
                    Semua batch Lini 2 hari ini sudah selesai.
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Right Column: Critical Stock + Flat Quick Actions */}
          <div className="min-w-0 space-y-6 lg:col-span-5">
            <section className="min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-surface shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-text-primary">
                    Peringatan Stok Bahan
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Bahan mendekati atau di bawah batas minimum
                  </p>
                </div>
                <Link
                  href="/operasional/stok"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-action-primary hover:underline"
                >
                  Pengadaan
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="divide-y divide-border/80">
                {data && data.criticalMaterials.length > 0 ? (
                  data.criticalMaterials.map((mat) => {
                    const isCritical = mat.stock <= mat.minStock;
                    const availablePoints = mat.stock * mat.pointsPerUnit;
                    return (
                      <div
                        key={mat.id}
                        className="flex items-center justify-between gap-3 px-5 py-3.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-text-secondary">
                              {mat.sku}
                            </span>
                            <StatusBadge
                              status={isCritical ? "MENDESAK" : "NORMAL"}
                              label={isCritical ? "Kritis" : "Menipis"}
                              tone={isCritical ? "danger" : "warning"}
                            />
                          </div>
                          <p className="mt-1 truncate text-sm font-medium text-text-primary">
                            {mat.name}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-sm font-semibold tabular-nums text-text-primary">
                            {formatNumber(mat.stock, 1)} / {formatNumber(mat.minStock, 0)}{" "}
                            {mat.unit}
                          </div>
                          <div className="text-xs tabular-nums text-text-secondary">
                            {formatNumber(availablePoints, 0)} pt tersedia
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="px-5 py-6 text-sm text-text-secondary">
                    Seluruh stok bahan baku berada di atas batas aman.
                  </div>
                )}
              </div>
            </section>

            {/* Flattened Quick Navigation Actions (no nested cards) */}
            <section className="rounded-xl border border-border bg-surface shadow-card overflow-hidden">
              <div className="border-b border-border px-5 py-3.5">
                <h2 className="text-base font-semibold text-text-primary">
                  Aksi Cepat Operasional
                </h2>
              </div>
              <div className="divide-y divide-border/80">
                <Link
                  href="/operasional/stp/lini-1?wizard=1"
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm font-medium text-text-primary hover:bg-canvas/70 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Wrench className="h-4 w-4 text-action-primary" />
                    Wizard STP Mingguan Lini 1
                  </span>
                  <ArrowRight className="h-4 w-4 text-text-secondary" />
                </Link>
                <Link
                  href="/operasional/stp/lini-2?wizard=1"
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm font-medium text-text-primary hover:bg-canvas/70 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <ClipboardList className="h-4 w-4 text-action-primary" />
                    Alokasi Batch STP Lini 2
                  </span>
                  <ArrowRight className="h-4 w-4 text-text-secondary" />
                </Link>
                <Link
                  href="/operasional/stok?tab=pengadaan"
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm font-medium text-text-primary hover:bg-canvas/70 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Layers className="h-4 w-4 text-action-accent" />
                    Ajukan Pengadaan Bahan
                  </span>
                  <ArrowRight className="h-4 w-4 text-text-secondary" />
                </Link>
                <Link
                  href="/operasional/laporan"
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm font-medium text-text-primary hover:bg-canvas/70 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Package className="h-4 w-4 text-action-primary" />
                    Unduh Laporan Operasional CSV
                  </span>
                  <ArrowRight className="h-4 w-4 text-text-secondary" />
                </Link>
              </div>
            </section>
          </div>
        </div>

        {/* Recent Orders Table */}
        <section className="min-w-0 max-w-full rounded-xl border border-border bg-surface shadow-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-text-primary">
                Pesanan Terbaru Masuk
              </h2>
              <p className="text-xs text-text-secondary">
                Pesanan omnichannel yang baru masuk atau sedang diproses
              </p>
            </div>
            <Link
              href="/operasional/orderan"
              className="inline-flex items-center gap-1 text-xs font-semibold text-action-primary hover:underline"
            >
              Semua Pesanan
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-subtle/60 text-xs text-text-secondary">
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Kode Order</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Kanal</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Pelanggan</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Produk</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80 text-sm">
                {data?.recentOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-canvas/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-text-primary">
                      {ord.orderCode}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <ChannelTag channel={ord.channel} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-text-primary">
                      {ord.customerName}
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {ord.items
                        .map((i) => `${i.productName} (${i.qty})`)
                        .join(", ")}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge status={ord.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-text-primary">
                      {formatRupiah(ord.totalAmount)}
                    </td>
                  </tr>
                ))}
                {!loading && (!data || data.recentOrders.length === 0) && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-sm text-text-secondary"
                    >
                      Belum ada pesanan tercatat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </PageTransition>
    </AppShell>
  );
}
