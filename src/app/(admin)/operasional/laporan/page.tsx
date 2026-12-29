"use client";

import * as React from "react";
import { BarChart3, Download, Printer, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  ChannelTag,
  DataTable,
  KpiCard,
  PageTransition,
  StatusBadge,
  Tabs,
  type ColumnDef,
} from "@/components/ui";
import { formatDate, formatNumber, formatRupiah } from "@/lib/utils";
import { OpsPageHeader } from "../_components/OpsPageHeader";

interface ReportData {
  ringkasan: {
    totalOrders: number;
    completedOrders: number;
    totalRevenue: number;
    l1CompletionRate: number;
    qcPassRate: number;
    totalInventoryValue: number;
    criticalMaterialsCount: number;
    packingDone: number;
    packingTotal: number;
  };
  penjualan: {
    byChannel: Array<{
      channel: string;
      orderCount: number;
      itemQty: number;
      revenue: number;
    }>;
    topProducts: Array<{
      productName: string;
      qtySold: number;
      revenue: number;
    }>;
  };
  produksi: {
    stpL1: Array<{
      id: string;
      stpCode: string;
      status: string;
      totalPoints: number;
      weekStartDate: string;
      items: Array<{ targetQty: number; completedQty: number; defectQty: number }>;
    }>;
    stpL2: Array<{
      id: string;
      stpCode: string;
      batch: string;
      status: string;
      productionDate: string;
      orders: Array<{ assemblyStatus: string }>;
    }>;
    totalL1Target: number;
    totalL1Done: number;
    totalL1Defect: number;
  };
  produktivitas: Array<{
    id: string;
    empCode: string;
    name: string;
    division: string;
    position: string;
    hadirDays: number;
    totalLogs: number;
    outputQty: number;
    defectQty: number;
  }>;
  qc: {
    qcChecks: Array<{
      id: string;
      itemSku: string;
      clockTestPassed: boolean;
      visualCheckPassed: boolean;
      result: string;
      reworkCount: number;
      checkedBy: string | null;
      order: { orderCode: string; customerName: string };
      stpL2: { stpCode: string; batch: string };
    }>;
    qcLolos: number;
    qcRework: number;
    qcReject: number;
    qcPassRate: number;
  };
  persediaan: {
    materials: Array<{
      id: string;
      sku: string;
      name: string;
      category: string;
      stock: number;
      minStock: number;
      unit: string;
      unitCost: number;
    }>;
    totalInventoryValue: number;
    criticalMaterialsCount: number;
  };
  packing: {
    packingTasks: Array<{
      id: string;
      status: string;
      packageCount: number;
      courier: string | null;
      trackingNumber: string | null;
      dropOffLocation: string | null;
      order: { orderCode: string; customerName: string; channel: string };
    }>;
    packingDone: number;
    packingPending: number;
  };
}

export default function LaporanOperasionalPage() {
  const [tab, setTab] = React.useState("ringkasan");
  const [data, setData] = React.useState<ReportData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadReport = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/reports");
      const json = (await res.json()) as ReportData & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat laporan operasional.");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExportCsv = () => {
    window.location.href = `/api/operasional/reports?format=csv&section=${tab}`;
  };

  const handlePrintA4 = () => {
    window.print();
  };

  const qcColumns: ColumnDef<ReportData["qc"]["qcChecks"][number]>[] = [
    {
      key: "order",
      header: "Order & Batch",
      render: (r) => (
        <div className="whitespace-nowrap">
          <div className="font-mono text-xs font-semibold text-text-primary">
            {r.order.orderCode}
          </div>
          <div className="text-xs text-text-secondary">{r.stpL2.stpCode}</div>
        </div>
      ),
    },
    {
      key: "sku",
      header: "SKU Item",
      render: (r) => <span className="font-mono text-xs">{r.itemSku}</span>,
    },
    {
      key: "clock",
      header: "Tes Jam 10m",
      render: (r) => (
        <StatusBadge
          status={r.clockTestPassed ? "LOLOS" : "PENDING"}
          label={r.clockTestPassed ? "Lulus" : "Belum"}
        />
      ),
    },
    {
      key: "visual",
      header: "Cek Visual",
      render: (r) => (
        <StatusBadge
          status={r.visualCheckPassed ? "LOLOS" : "PENDING"}
          label={r.visualCheckPassed ? "Lulus" : "Belum"}
        />
      ),
    },
    {
      key: "result",
      header: "Hasil QC",
      render: (r) => <StatusBadge status={r.result} showDot />,
    },
    {
      key: "rework",
      header: "Rework",
      align: "right",
      render: (r) => <span className="tabular-nums text-sm">{r.reworkCount}x</span>,
    },
  ];

  const invColumns: ColumnDef<ReportData["persediaan"]["materials"][number]>[] = [
    {
      key: "sku",
      header: "SKU & Bahan",
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-action-primary">
            {r.sku}
          </div>
          <div className="text-sm text-text-primary">{r.name}</div>
        </div>
      ),
    },
    {
      key: "stock",
      header: "Stok / Min",
      align: "right",
      render: (r) => (
        <span className="whitespace-nowrap tabular-nums text-sm">
          {formatNumber(r.stock, 1)} / {formatNumber(r.minStock, 0)} {r.unit}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusBadge
          status={r.stock <= r.minStock ? "MENDESAK" : "LOLOS"}
          label={r.stock <= r.minStock ? "Kritis" : "Aman"}
        />
      ),
    },
    {
      key: "val",
      header: "Nilai Stok",
      align: "right",
      render: (r) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatRupiah(Math.round(r.stock * r.unitCost))}
        </span>
      ),
    },
  ];

  const packingColumns: ColumnDef<ReportData["packing"]["packingTasks"][number]>[] = [
    {
      key: "order",
      header: "Order & Pelanggan",
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-text-primary">
            {r.order.orderCode}
          </div>
          <div className="text-xs text-text-secondary">{r.order.customerName}</div>
        </div>
      ),
    },
    {
      key: "channel",
      header: "Kanal",
      render: (r) => <ChannelTag channel={r.order.channel} />,
    },
    {
      key: "courier",
      header: "Kurir & Resi",
      render: (r) => (
        <div className="text-sm">
          <div className="font-medium text-text-primary">{r.courier ?? "-"}</div>
          <div className="font-mono text-xs text-text-secondary">
            {r.trackingNumber ?? "Belum ada resi"}
          </div>
        </div>
      ),
    },
    {
      key: "koli",
      header: "Koli",
      align: "right",
      render: (r) => <span className="tabular-nums text-sm">{r.packageCount}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} showDot />,
    },
  ];

  const prodEmpColumns: ColumnDef<ReportData["produktivitas"][number]>[] = [
    {
      key: "emp",
      header: "Karyawan",
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-action-primary">
            {r.empCode}
          </div>
          <div className="text-sm font-medium text-text-primary">{r.name}</div>
          <div className="text-xs text-text-secondary">{r.position}</div>
        </div>
      ),
    },
    {
      key: "division",
      header: "Divisi",
      render: (r) => (
        <span className="text-xs font-medium text-text-secondary">
          {r.division.replace("_", " ")}
        </span>
      ),
    },
    {
      key: "hadir",
      header: "Hari Hadir",
      align: "right",
      render: (r) => <span className="tabular-nums font-medium">{r.hadirDays} hari</span>,
    },
    {
      key: "output",
      header: "Output Lini 1",
      align: "right",
      render: (r) => (
        <span className="tabular-nums font-semibold text-text-primary">
          {r.outputQty} pcs
        </span>
      ),
    },
    {
      key: "defect",
      header: "Defect",
      align: "right",
      render: (r) => (
        <span
          className={`tabular-nums font-medium ${
            r.defectQty > 0 ? "text-status-danger" : "text-text-secondary"
          }`}
        >
          {r.defectQty} pcs
        </span>
      ),
    },
  ];

  return (
    <AppShell role="ADMIN_OPERASIONAL">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 14mm;
          }
          aside,
          header,
          .print\\:hidden {
            display: none !important;
          }
          body {
            background: #ffffff !important;
          }
        }
      `}</style>

      <PageTransition className="min-w-0 max-w-full space-y-5">
        <OpsPageHeader
          icon={<BarChart3 className="h-5 w-5" />}
          title="Laporan Operasional"
          subtitle="Rekap penjualan, produksi Lini 1 & Lini 2, produktivitas karyawan, QC, persediaan, dan cetak A4."
          actions={
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadReport()}
                loading={loading}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Segarkan
              </Button>
              <Button variant="secondary" size="sm" onClick={handlePrintA4}>
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Cetak / PDF A4
              </Button>
              <Button variant="primary" size="sm" onClick={handleExportCsv}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Ekspor CSV ({tab})
              </Button>
            </>
          }
        />
        {/* Print-only A4 Header */}
        <div className="hidden print:block border-b border-border pb-3 mb-4">
          <h1 className="text-lg font-bold text-text-primary">
            INTERIYOURS — Laporan Operasional ({tab.toUpperCase()})
          </h1>
          <p className="text-xs text-text-secondary">
            Dicetak pada {formatDate(new Date())}
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-status-danger/40 bg-[#FCE8E7] px-4 py-3 text-sm text-[#8B2320]">
            {error}
          </div>
        )}

        <div className="min-w-0 max-w-full overflow-x-auto print:hidden">
          <Tabs
            layoutId="ops-report-tabs"
            activeId={tab}
            onChange={setTab}
            items={[
              { id: "ringkasan", label: "Ringkasan" },
              { id: "penjualan", label: "Penjualan" },
              { id: "produksi", label: "Produksi" },
              { id: "produktivitas", label: "Produktivitas" },
              { id: "qc", label: "QC" },
              { id: "persediaan", label: "Persediaan" },
              { id: "packing", label: "Packing" },
            ]}
          />
        </div>

        {tab === "ringkasan" && data && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Total Pesanan Tercatat"
                value={data.ringkasan.totalOrders}
                helper={`${data.ringkasan.completedOrders} selesai / dikirim`}
                emphasis="primary"
              />
              <KpiCard
                label="Capaian STP Lini 1"
                value={data.ringkasan.l1CompletionRate}
                formatter={(v) => `${Math.round(v)}%`}
                helper="Komponen selesai terhadap target"
              />
              <KpiCard
                label="Tingkat Kelulusan QC"
                value={data.ringkasan.qcPassRate}
                formatter={(v) => `${Math.round(v)}%`}
                helper="Pemeriksaan Lini 2"
              />
              <KpiCard
                label="Drop-Off Packing Selesai"
                value={data.ringkasan.packingDone}
                helper={`Dari total ${data.ringkasan.packingTotal} tugas kemas`}
              />
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
              <div className="min-w-0 rounded-xl border border-border bg-surface p-5 shadow-card">
                <h2 className="text-base font-semibold text-text-primary">
                  Ringkasan Nilai Operasional
                </h2>
                <dl className="mt-3 space-y-3 text-sm">
                  <div className="flex items-center justify-between border-b border-border/70 pb-2.5">
                    <dt className="text-text-secondary">Total Nilai Pesanan</dt>
                    <dd className="font-semibold tabular-nums text-text-primary">
                      {formatRupiah(data.ringkasan.totalRevenue)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-border/70 pb-2.5">
                    <dt className="text-text-secondary">Total Valuasi Stok Bahan</dt>
                    <dd className="font-semibold tabular-nums text-text-primary">
                      {formatRupiah(data.ringkasan.totalInventoryValue)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-text-secondary">Bahan di Bawah Batas Minimum</dt>
                    <dd className="font-semibold tabular-nums text-status-danger">
                      {data.ringkasan.criticalMaterialsCount} item
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="min-w-0 rounded-xl border border-border bg-surface p-5 shadow-card">
                <h2 className="text-base font-semibold text-text-primary">
                  Ringkasan Output Lini 1 & QC
                </h2>
                <dl className="mt-3 space-y-3 text-sm">
                  <div className="flex items-center justify-between border-b border-border/70 pb-2.5">
                    <dt className="text-text-secondary">Target Komponen Lini 1</dt>
                    <dd className="font-semibold tabular-nums">
                      {data.produksi.totalL1Target} pcs
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-border/70 pb-2.5">
                    <dt className="text-text-secondary">Selesai / Defect Lini 1</dt>
                    <dd className="font-semibold tabular-nums">
                      {data.produksi.totalL1Done} pcs / {data.produksi.totalL1Defect} defect
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-text-secondary">QC Lolos / Rework</dt>
                    <dd className="font-semibold tabular-nums">
                      {data.qc.qcLolos} lolos / {data.qc.qcRework} rework
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}

        {tab === "penjualan" && data && (
          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-border bg-surface shadow-card overflow-hidden">
              <div className="border-b border-border px-5 py-3.5 text-base font-semibold text-text-primary">
                Penjualan per Kanal
              </div>
              <div className="divide-y divide-border/80 text-sm">
                {data.penjualan.byChannel.map((ch) => (
                  <div
                    key={ch.channel}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <ChannelTag channel={ch.channel} />
                      <span className="text-xs text-text-secondary">
                        {ch.orderCount} order · {ch.itemQty} pcs
                      </span>
                    </div>
                    <span className="font-semibold tabular-nums text-text-primary">
                      {formatRupiah(ch.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="min-w-0 rounded-xl border border-border bg-surface shadow-card overflow-hidden">
              <div className="border-b border-border px-5 py-3.5 text-base font-semibold text-text-primary">
                Produk Terlaris
              </div>
              <div className="divide-y divide-border/80 text-sm">
                {data.penjualan.topProducts.map((p) => (
                  <div
                    key={p.productName}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"
                  >
                    <div>
                      <div className="font-medium text-text-primary">{p.productName}</div>
                      <div className="text-xs text-text-secondary">{p.qtySold} pcs terjual</div>
                    </div>
                    <span className="font-semibold tabular-nums text-text-primary">
                      {formatRupiah(p.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "produksi" && data && (
          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface shadow-card overflow-hidden">
              <div className="border-b border-border px-5 py-3.5 text-base font-semibold text-text-primary">
                Rekap STP Lini 1 ({data.produksi.stpL1.length})
              </div>
              <div className="divide-y divide-border/80 text-sm">
                {data.produksi.stpL1.map((s) => {
                  const target = s.items.reduce((a, b) => a + b.targetQty, 0);
                  const done = s.items.reduce((a, b) => a + b.completedQty, 0);
                  return (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"
                    >
                      <div>
                        <div className="font-mono text-xs font-semibold text-text-primary">
                          {s.stpCode}
                        </div>
                        <div className="text-xs text-text-secondary">
                          Mulai {formatDate(s.weekStartDate)} · {s.totalPoints} pt
                        </div>
                      </div>
                      <div className="text-right">
                        <StatusBadge status={s.status} />
                        <div className="mt-1 text-xs tabular-nums text-text-secondary">
                          {done}/{target} pcs
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface shadow-card overflow-hidden">
              <div className="border-b border-border px-5 py-3.5 text-base font-semibold text-text-primary">
                Rekap STP Lini 2 ({data.produksi.stpL2.length})
              </div>
              <div className="divide-y divide-border/80 text-sm">
                {data.produksi.stpL2.map((s) => {
                  const done = s.orders.filter(
                    (o) => o.assemblyStatus === "SELESAI"
                  ).length;
                  return (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"
                    >
                      <div>
                        <div className="font-mono text-xs font-semibold text-text-primary">
                          {s.stpCode}
                        </div>
                        <div className="text-xs text-text-secondary">
                          {formatDate(s.productionDate)} · Batch {s.batch}
                        </div>
                      </div>
                      <div className="text-right">
                        <StatusBadge status={s.status} />
                        <div className="mt-1 text-xs tabular-nums text-text-secondary">
                          {done}/{s.orders.length} order
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === "produktivitas" && data && (
          <DataTable
            data={data.produktivitas}
            columns={prodEmpColumns}
            keyExtractor={(r) => r.id}
            emptyTitle="Belum ada data produktivitas"
            emptyDescription="Data kehadiran dan output karyawan akan tampil di sini."
          />
        )}

        {tab === "qc" && data && (
          <DataTable
            data={data.qc.qcChecks}
            columns={qcColumns}
            keyExtractor={(r) => r.id}
            emptyTitle="Belum ada catatan QC"
            emptyDescription="Data pemeriksaan QC Lini 2 akan tampil di sini."
          />
        )}

        {tab === "persediaan" && data && (
          <DataTable
            data={data.persediaan.materials}
            columns={invColumns}
            keyExtractor={(r) => r.id}
            emptyTitle="Belum ada data persediaan"
            emptyDescription="Stok bahan baku akan tampil di sini."
          />
        )}

        {tab === "packing" && data && (
          <DataTable
            data={data.packing.packingTasks}
            columns={packingColumns}
            keyExtractor={(r) => r.id}
            emptyTitle="Belum ada tugas packing"
            emptyDescription="Riwayat packing dan drop-off kurir akan tampil di sini."
          />
        )}
      </PageTransition>
    </AppShell>
  );
}
