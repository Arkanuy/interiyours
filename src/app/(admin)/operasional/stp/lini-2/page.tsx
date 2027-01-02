"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Eye,
  ShieldAlert,
  ShoppingBag,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  ChannelTag,
  DataTable,
  Input,
  KpiCard,
  PageTransition,
  Select,
  SlideDrawer,
  StatusBadge,
  Textarea,
  type ColumnDef,
  useConfirm,
} from "@/components/ui";
import { formatDate, formatNumber } from "@/lib/utils";
import { OpsPageHeader } from "../../_components/OpsPageHeader";

interface BomItemInfo {
  id: string;
  componentSku: string;
  componentName: string;
  qtyPerUnit: number;
  stage: number;
  material: {
    id: string;
    sku: string;
    name: string;
    stock: number;
    unit: string;
  };
}

interface EligibleOrderItem {
  id: string;
  productName: string;
  qty: number;
  allocatedQty: number;
  product: {
    sku: string;
    bomItems: BomItemInfo[];
  };
}

interface EligibleOrder {
  id: string;
  orderCode: string;
  channel: string;
  customerName: string;
  status: string;
  isCustom: boolean;
  customResiSeparate: boolean;
  suggestedBatch: "B01" | "B02" | "T01";
  remainingQty: number;
  createdAt: string;
  items: EligibleOrderItem[];
}

interface StpL2Row {
  id: string;
  stpCode: string;
  productionDate: string;
  batch: "B01" | "B02" | "T01";
  status: string;
  notes: string | null;
  orders: Array<{
    id: string;
    assemblyStatus: string;
    targetQty: number;
    assembledQty: number;
    order: {
      orderCode: string;
      customerName: string;
      channel: string;
      isCustom?: boolean;
      customResiSeparate?: boolean;
    };
  }>;
  qcChecks: Array<{
    id: string;
    itemSku: string;
    result: string;
    clockTestPassed: boolean;
    visualCheckPassed: boolean;
  }>;
}

const BATCH_INFO: Record<
  "B01" | "B02" | "T01",
  { label: string; cutoff: string }
> = {
  B01: {
    label: "Batch 1",
    cutoff: "Pesanan 12.00 – 07.00 keesokan harinya",
  },
  B02: {
    label: "Batch 2",
    cutoff: "Pesanan 07.00 – 12.00 hari yang sama",
  },
  T01: {
    label: "Tambahan",
    cutoff: "Pesanan kustom, urgent, atau di luar batch reguler",
  },
};

export default function StpLini2Page() {
  const confirm = useConfirm();
  const [stps, setStps] = React.useState<StpL2Row[]>([]);
  const [eligibleOrders, setEligibleOrders] = React.useState<EligibleOrder[]>([]);
  const [channelSummary, setChannelSummary] = React.useState({
    SHOPEE: 0,
    TOKOPEDIA: 0,
    TIKTOK_SHOP: 0,
    MANUAL: 0,
  });
  const [lini1Stock, setLini1Stock] = React.useState<Record<string, number>>({});
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Detail Drawer
  const [detailStp, setDetailStp] = React.useState<StpL2Row | null>(null);

  // Inline Alokasi Pesanan & Batch Wizard state
  const [wizardOpen, setWizardOpen] = React.useState(false);
  const [batch, setBatch] = React.useState<"B01" | "B02" | "T01">("B01");
  const [cutOffFilter, setCutOffFilter] = React.useState<"ALL" | "B01" | "B02" | "T01">("ALL");
  const [productionDate, setProductionDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [allocations, setAllocations] = React.useState<Record<string, number>>({});
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/stp-lini-2");
      const json = (await res.json()) as {
        stps: StpL2Row[];
        eligibleOrders: EligibleOrder[];
        channelSummary?: typeof channelSummary;
        lini1StockByComponent: Record<string, number>;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat data STP Lini 2.");
      setStps(json.stps);
      setEligibleOrders(json.eligibleOrders);
      if (json.channelSummary) setChannelSummary(json.channelSummary);
      setLini1Stock(json.lini1StockByComponent);

      const nextAlloc: Record<string, number> = {};
      for (const ord of json.eligibleOrders) {
        for (const it of ord.items) {
          const rem = Math.max(0, it.qty - it.allocatedQty);
          nextAlloc[it.id] = rem > 0 ? rem : it.qty;
        }
      }
      setAllocations(nextAlloc);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("wizard") === "1") setWizardOpen(true);
    }
  }, [loadData]);

  const filteredEligibleOrders = React.useMemo(() => {
    if (cutOffFilter === "ALL") return eligibleOrders;
    return eligibleOrders.filter((o) => o.suggestedBatch === cutOffFilter);
  }, [eligibleOrders, cutOffFilter]);

  const toggleOrder = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const bomValidation = React.useMemo(() => {
    const selected = eligibleOrders.filter((o) => selectedIds.includes(o.id));
    const reqMap = new Map<
      string,
      {
        key: string;
        sku: string;
        name: string;
        source: "Stok Setengah Jadi L1" | "Bahan Perakitan L2";
        needed: number;
        available: number;
        unit: string;
      }
    >();

    for (const ord of selected) {
      for (const item of ord.items) {
        const rem = Math.max(0, item.qty - item.allocatedQty);
        const qtyToUse = Math.min(
          rem > 0 ? rem : item.qty,
          Math.max(0, allocations[item.id] ?? (rem > 0 ? rem : item.qty))
        );
        if (qtyToUse <= 0) continue;

        for (const bom of item.product.bomItems) {
          const isL1Component = bom.stage >= 1 && bom.stage <= 4;
          const key = isL1Component ? `L1:${bom.componentSku}` : `M:${bom.material.sku}`;
          const prev = reqMap.get(key);
          const addQty = qtyToUse * bom.qtyPerUnit;
          if (!prev) {
            reqMap.set(key, {
              key,
              sku: isL1Component ? bom.componentSku : bom.material.sku,
              name: isL1Component ? bom.componentName : bom.material.name,
              source: isL1Component ? "Stok Setengah Jadi L1" : "Bahan Perakitan L2",
              needed: addQty,
              available: isL1Component
                ? lini1Stock[bom.componentSku] ?? 0
                : bom.material.stock,
              unit: isL1Component ? "pcs" : bom.material.unit,
            });
          } else {
            prev.needed += addQty;
          }
        }
      }
    }

    return Array.from(reqMap.values()).map((r) => ({
      ...r,
      diff: Number((r.available - r.needed).toFixed(1)),
      sufficient: r.available >= r.needed,
    }));
  }, [eligibleOrders, selectedIds, allocations, lini1Stock]);

  const hasShortage = bomValidation.some((b) => !b.sufficient);

  const handlePublishBatch = async () => {
    const ok = await confirm({ title: "Terbitkan STP Lini 2?", description: "Pesanan terpilih akan dialokasikan ke batch produksi Lini 2.", confirmLabel: "Ya, Terbitkan" });
    if (!ok) return;

    if (selectedIds.length === 0 || hasShortage) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/stp-lini-2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productionDate,
          batch,
          orderIds: selectedIds,
          allocations,
          notes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menerbitkan STP Lini 2.");
      setWizardOpen(false);
      setSelectedIds([]);
      setNotes("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: string) => {
    const ok = await confirm({ title: "Ubah status STP Lini 2?", description: `Status STP akan diubah menjadi ${nextStatus}.`, confirmLabel: "Ya, Ubah Status", tone: nextStatus === "DIBATALKAN" ? "danger" : "default" });
    if (!ok) return;

    try {
      const res = await fetch("/api/operasional/stp-lini-2", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: nextStatus }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status STP Lini 2.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui status.");
    }
  };

  // KPIs matching Figma 699:14415
  const allocatedOrdersCount = stps.reduce((s, stp) => s + stp.orders.length, 0);
  const totalOrdersCount = allocatedOrdersCount + eligibleOrders.length;
  const activeStpCount = stps.filter((s) => s.status !== "SELESAI").length;

  // Exact Figma columns: ID STP | TANGGAL DIBUAT | ALOKASI | JUMLAH ORDER | STATUS | AKSI
  const columns: ColumnDef<StpL2Row>[] = [
    {
      key: "stpCode",
      header: "ID STP",
      sortable: true,
      sortValue: (r) => r.stpCode,
      render: (r) => (
        <span className="whitespace-nowrap font-mono text-xs font-semibold text-action-primary">
          {r.stpCode}
        </span>
      ),
    },
    {
      key: "date",
      header: "TANGGAL DIBUAT",
      render: (r) => (
        <span className="whitespace-nowrap text-xs text-text-secondary">
          {formatDate(r.productionDate)}
        </span>
      ),
    },
    {
      key: "alokasi",
      header: "ALOKASI",
      render: (r) => (
        <span className="whitespace-nowrap rounded-sm border border-border bg-subtle px-2 py-0.5 text-xs font-medium text-text-primary">
          {BATCH_INFO[r.batch]?.label ?? r.batch}
        </span>
      ),
    },
    {
      key: "orders",
      header: "JUMLAH ORDER",
      align: "right",
      render: (r) => {
        const done = r.orders.filter((o) => o.assemblyStatus === "SELESAI").length;
        return (
          <div className="whitespace-nowrap text-sm tabular-nums">
            <span className="font-semibold text-text-primary">{r.orders.length} order</span>
            <span className="ml-1.5 text-xs text-text-secondary">({done} selesai)</span>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "STATUS",
      render: (r) => <StatusBadge status={r.status} showDot />,
    },
    {
      key: "actions",
      header: "AKSI",
      align: "right",
      render: (r) => (
        <div
          className="flex flex-wrap justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button size="sm" variant="secondary" onClick={() => setDetailStp(r)}>
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Detail
          </Button>
          {r.status === "TERBIT" && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => void handleStatusChange(r.id, "PERAKITAN")}
            >
              Mulai Rakit
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <AppShell role="ADMIN_OPERASIONAL">
      <PageTransition className="min-w-0 max-w-full space-y-6">
        <OpsPageHeader
          icon={<ClipboardList className="h-5 w-5" />}
          title="STP Produksi Lini 2"
          subtitle="Alokasi pesanan per batch perakitan (Batch 1, Batch 2, Tambahan) dengan validasi stok keras."
          actions={
            wizardOpen ? (
              <Button variant="secondary" size="sm" onClick={() => setWizardOpen(false)}>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Kembali ke Daftar STP Lini 2
              </Button>
            ) : undefined
          }
        />

        {error && (
          <div className="rounded-xl border border-status-danger/40 bg-[#FCE8E7] px-4 py-3 text-sm text-[#8B2320]">
            {error}
          </div>
        )}

        {/* 4 Figma 699:14415 KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard
            label="Semua Orderan"
            value={totalOrdersCount}
            helper="Order aktif & dalam batch"
            emphasis="primary"
            icon={<ShoppingBag className="h-4 w-4" />}
          />
          <KpiCard
            label="Order Dialokasikan"
            value={allocatedOrdersCount}
            helper="Sudah masuk STP Lini 2"
            icon={<ClipboardCheck className="h-4 w-4" />}
          />
          <KpiCard
            label="Order Belum Dialokasikan"
            value={eligibleOrders.length}
            helper="Siap dipilih ke batch"
            emphasis={eligibleOrders.length > 0 ? "accent" : "default"}
            icon={<Clock className="h-4 w-4" />}
          />
          <KpiCard
            label="STP Berjalan"
            value={activeStpCount}
            helper={`Total ${stps.length} STP Lini 2`}
            icon={<ClipboardList className="h-4 w-4" />}
          />
        </div>

        {!wizardOpen ? (
          <>
            {/* Figma 699:14415 Inline Alokasi Pesanan Card */}
            <section className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2">
                  <h2 className="text-base font-semibold text-text-primary">
                    Alokasi Pesanan
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    {(["B01", "B02", "T01"] as const).map((bKey) => (
                      <button
                        key={bKey}
                        type="button"
                        onClick={() => {
                          setBatch(bKey);
                          setCutOffFilter(bKey);
                        }}
                        className={`rounded-md border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          batch === bKey
                            ? "border-brand-dark bg-brand-dark text-white"
                            : "border-border bg-canvas text-text-primary hover:bg-subtle"
                        }`}
                      >
                        {BATCH_INFO[bKey].label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-text-secondary">
                    {BATCH_INFO[batch].cutoff}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                  <span className="rounded-md border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-text-primary">
                    Shopee: <strong className="tabular-nums">{channelSummary.SHOPEE}</strong>
                  </span>
                  <span className="rounded-md border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-text-primary">
                    Tokopedia: <strong className="tabular-nums">{channelSummary.TOKOPEDIA}</strong>
                  </span>
                  <span className="rounded-md border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-text-primary">
                    TikTok Shop: <strong className="tabular-nums">{channelSummary.TIKTOK_SHOP}</strong>
                  </span>
                  <span className="rounded-md border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-text-primary">
                    Manual: <strong className="tabular-nums">{channelSummary.MANUAL}</strong>
                  </span>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => {
                      setCutOffFilter("ALL");
                      setWizardOpen(true);
                    }}
                  >
                    Pilih Pesanan
                  </Button>
                </div>
              </div>
            </section>

            {/* Daftar STP Lini 2 Table */}
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-text-primary">
                Daftar STP Lini 2
              </h2>
              <DataTable
                data={stps}
                columns={columns}
                keyExtractor={(r) => r.id}
                onRowClick={(r) => setDetailStp(r)}
                emptyTitle={loading ? "Memuat batch Lini 2..." : "Belum ada STP Lini 2"}
                emptyDescription="Klik Pilih Pesanan pada panel Alokasi Pesanan di atas untuk membuat STP baru."
              />
            </section>
          </>
        ) : (
          /* Alokasi Batch Wizard */
          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface p-5 shadow-card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-text-primary">
                      1. Pilih Pesanan & Alokasi Parsial
                    </h2>
                    <p className="text-xs text-text-secondary">
                      {filteredEligibleOrders.length} pesanan cocok · Total {eligibleOrders.length} menunggu STP
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setSelectedIds(
                        selectedIds.length === filteredEligibleOrders.length
                          ? []
                          : filteredEligibleOrders.map((o) => o.id)
                      )
                    }
                  >
                    {selectedIds.length === filteredEligibleOrders.length &&
                    filteredEligibleOrders.length > 0
                      ? "Batal Pilih Semua"
                      : "Pilih Semua"}
                  </Button>
                </div>

                {/* Cut-off Filter Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "ALL", label: `Semua (${eligibleOrders.length})` },
                      {
                        id: "B01",
                        label: `Batch 1 · 12:00-07:00 (${eligibleOrders.filter((o) => o.suggestedBatch === "B01").length})`,
                      },
                      {
                        id: "B02",
                        label: `Batch 2 · 07:00-12:00 (${eligibleOrders.filter((o) => o.suggestedBatch === "B02").length})`,
                      },
                      {
                        id: "T01",
                        label: `Tambahan / Kustom (${eligibleOrders.filter((o) => o.suggestedBatch === "T01").length})`,
                      },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        setCutOffFilter(chip.id);
                        if (chip.id !== "ALL") setBatch(chip.id);
                      }}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        cutOffFilter === chip.id
                          ? "border-action-primary bg-action-primary text-white"
                          : "border-border bg-canvas/70 text-text-primary hover:bg-subtle"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    label="Jenis Batch Diterbitkan"
                    value={batch}
                    onChange={(e) =>
                      setBatch(e.target.value as "B01" | "B02" | "T01")
                    }
                  >
                    <option value="B01">Batch 1 (B01 - Cut-off 12:00-07:00)</option>
                    <option value="B02">Batch 2 (B02 - Cut-off 07:00-12:00)</option>
                    <option value="T01">Tambahan (T01 - Kustom / Prioritas)</option>
                  </Select>
                  <Input
                    label="Tanggal Produksi"
                    type="date"
                    value={productionDate}
                    onChange={(e) => setProductionDate(e.target.value)}
                  />
                </div>

                <div className="divide-y divide-border rounded-lg border border-border">
                  {filteredEligibleOrders.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-text-secondary">
                      Tidak ada pesanan menunggu STP untuk kelompok cut-off ini.
                    </div>
                  ) : (
                    filteredEligibleOrders.map((ord) => {
                      const checked = selectedIds.includes(ord.id);
                      return (
                        <div
                          key={ord.id}
                          className={`px-4 py-3.5 text-sm transition-colors ${
                            checked ? "bg-[#E3F0F2]/55" : "hover:bg-canvas/60"
                          }`}
                        >
                          <label className="flex cursor-pointer items-start gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOrder(ord.id)}
                              className="mt-1 h-4 w-4 rounded-sm border-border-input accent-action-primary"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-text-primary">
                                  {ord.orderCode}
                                </span>
                                <ChannelTag channel={ord.channel} />
                                <span className="rounded-sm border border-border bg-subtle px-2 py-0.5 text-xs font-medium text-text-primary">
                                  Saran: {ord.suggestedBatch}
                                </span>
                                {ord.isCustom && (
                                  <span className="rounded-sm border border-[#DFB984] bg-[#FBF0DF] px-2 py-0.5 text-xs font-semibold text-[#784812]">
                                    {ord.customResiSeparate ? "Kustom · Resi Terpisah" : "Kustom"}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-xs font-semibold text-text-primary">
                                {ord.customerName}
                              </div>
                            </div>
                          </label>

                          <div className="mt-2.5 space-y-1.5 pl-7">
                            {ord.items.map((it) => {
                              const rem = Math.max(0, it.qty - it.allocatedQty);
                              const maxAlloc = rem > 0 ? rem : it.qty;
                              return (
                                <div
                                  key={it.id}
                                  className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary"
                                >
                                  <span>
                                    {it.productName} (sisa {maxAlloc} dari {it.qty} pcs)
                                  </span>
                                  {checked && (
                                    <div className="flex items-center gap-1.5">
                                      <span>Alokasi:</span>
                                      <input
                                        type="number"
                                        min={1}
                                        max={maxAlloc}
                                        value={allocations[it.id] ?? maxAlloc}
                                        onChange={(e) =>
                                          setAllocations((prev) => ({
                                            ...prev,
                                            [it.id]: Math.min(
                                              maxAlloc,
                                              Math.max(1, Number(e.target.value) || 1)
                                            ),
                                          }))
                                        }
                                        className="h-8 w-16 rounded-md border border-border-input bg-surface px-2 text-right text-xs font-semibold tabular-nums text-text-primary"
                                      />
                                      <span>pcs</span>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Right: Hard-Block BOM & Live SemiFinishedStock Validation */}
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface p-5 shadow-card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-text-primary">
                      2. Kebutuhan Bahan untuk Sisa Produksi
                    </h2>
                    <p className="text-xs text-text-secondary">
                      Komponen setengah jadi Lini 1 & bahan perakitan yang digunakan Lini 2.
                    </p>
                  </div>
                  {selectedIds.length > 0 &&
                    (hasShortage ? (
                      <StatusBadge status="REJECT" label="Stok Kurang" showDot />
                    ) : (
                      <StatusBadge status="LOLOS" label="Cukup · Siap Rakit" showDot />
                    ))}
                </div>

                {selectedIds.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-canvas p-3 text-xs">
                    <div>
                      <span className="text-text-secondary">Jumlah dipesan</span>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-text-primary">
                        {eligibleOrders
                          .filter((o) => selectedIds.includes(o.id))
                          .reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0)}{" "}
                        pcs
                      </p>
                    </div>
                    <div>
                      <span className="text-text-secondary">Dari stok jadi</span>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-text-primary">
                        {eligibleOrders
                          .filter((o) => selectedIds.includes(o.id))
                          .reduce(
                            (s, o) => s + o.items.reduce((a, i) => a + i.allocatedQty, 0),
                            0
                          )}{" "}
                        pcs
                      </p>
                    </div>
                    <div>
                      <span className="text-text-secondary">Target Lini 2</span>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-action-primary">
                        {eligibleOrders
                          .filter((o) => selectedIds.includes(o.id))
                          .reduce(
                            (s, o) =>
                              s +
                              o.items.reduce(
                                (a, i) => a + (allocations[i.id] ?? Math.max(1, i.qty - i.allocatedQty)),
                                0
                              ),
                            0
                          )}{" "}
                        pcs
                      </p>
                    </div>
                  </div>
                )}

                {bomValidation.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-canvas/50 px-4 py-6 text-center text-xs text-text-secondary">
                    Pilih pesanan di sebelah kiri untuk melihat kebutuhan komponen Lini 2 (termasuk rincian frame & tutup dalam setiap set).
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="w-full max-w-full overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-border bg-subtle/60 text-text-secondary">
                          <tr>
                            <th className="px-3 py-2 font-semibold">BAHAN / KOMPONEN</th>
                            <th className="px-3 py-2 text-right font-semibold">KEBUTUHAN</th>
                            <th className="px-3 py-2 text-right font-semibold">STOK TERSEDIA</th>
                            <th className="px-3 py-2 text-right font-semibold">STATUS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/80">
                          {bomValidation
                            .filter(
                              (b) =>
                                !/^(LEM-|AMP-|CAT-|FIN-)/i.test(b.sku)
                            )
                            .map((b) => (
                              <tr key={b.key}>
                                <td className="px-3 py-2.5">
                                  <div className="font-semibold text-text-primary">
                                    {b.name}
                                  </div>
                                  <div className="font-mono text-[11px] text-text-secondary">
                                    {b.sku}
                                    {(b.sku === "FJ-EFRA-29" || b.sku === "CC-B-29") &&
                                      " · Kompatibel 29 cm (EFRA / Cermin Bulat)"}
                                  </div>
                                </td>
                                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                                  {formatNumber(b.needed, 0)} pcs
                                </td>
                                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                                  {formatNumber(b.available, 0)} pcs
                                </td>
                                <td className="whitespace-nowrap px-3 py-2.5 text-right">
                                  <StatusBadge
                                    status={b.sufficient ? "LOLOS" : "REJECT"}
                                    label={b.sufficient ? "Cukup" : "Kurang"}
                                    tone={b.sufficient ? "success" : "danger"}
                                  />
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="rounded-lg border border-border bg-canvas px-3.5 py-2.5 text-[11px] text-text-secondary">
                      <strong className="text-text-primary">Catatan Set & Kompatibilitas:</strong>{" "}
                      Stok dihitung per komponen penyusun set (mis. Frame EFRA &amp; Tutup EFRA terpisah agar selisih produksi terlihat). Frame EFRA 29 cm dan Frame Cermin Bulat 29 cm memiliki ukuran sama sehingga dapat saling pakai.
                    </div>
                  </div>
                )}

                {hasShortage && selectedIds.length > 0 && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-status-danger/40 bg-[#FCE8E7] p-3.5 text-xs text-[#8B2320]">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      <strong>Penerbitan diblokir:</strong> Stok setengah jadi Lini 1 atau bahan perakitan Lini 2 tidak mencukupi. Kurangi alokasi parsial atau selesaikan STP Lini 1 terlebih dahulu.
                    </span>
                  </div>
                )}

                <Textarea
                  label="Catatan Perakitan Lini 2"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Prioritaskan resi SPX sameday sebelum pukul 14.00."
                />

                <Button
                  variant="primary"
                  className="w-full"
                  disabled={selectedIds.length === 0 || hasShortage}
                  loading={submitting}
                  onClick={() => void handlePublishBatch()}
                >
                  {hasShortage ? (
                    <>
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      Stok Kurang · Tidak Dapat Diterbitkan
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Terbitkan STP Lini 2 ({selectedIds.length} Pesanan)
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Detail STP Lini 2 Drawer */}
        <SlideDrawer
          open={Boolean(detailStp)}
          onClose={() => setDetailStp(null)}
          side="right"
          ariaLabel="Detail STP Lini 2"
          className="max-w-full sm:max-w-lg"
        >
          {detailStp && (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between border-b border-border px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono text-sm font-semibold text-text-primary">
                      {detailStp.stpCode}
                    </h2>
                    <StatusBadge status={detailStp.status} showDot />
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">
                    {BATCH_INFO[detailStp.batch]?.label} · {formatDate(detailStp.productionDate)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailStp(null)}
                  aria-label="Tutup panel"
                  className="rounded-sm p-1 text-text-secondary hover:bg-subtle"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-sm">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    Daftar Pesanan ({detailStp.orders.length})
                  </div>
                  <div className="mt-2 divide-y divide-border rounded-lg border border-border">
                    {detailStp.orders.map((o) => (
                      <div key={o.id} className="flex items-center justify-between gap-2 p-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-semibold">
                              {o.order.orderCode}
                            </span>
                            <ChannelTag channel={o.order.channel} />
                          </div>
                          <div className="mt-0.5 text-xs text-text-secondary">
                            {o.order.customerName} · {o.assembledQty}/{o.targetQty} pcs
                          </div>
                        </div>
                        <StatusBadge status={o.assemblyStatus} />
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    Checklist QC per Item ({detailStp.qcChecks.length})
                  </div>
                  <div className="mt-2 divide-y divide-border rounded-lg border border-border">
                    {detailStp.qcChecks.map((qc) => (
                      <div key={qc.id} className="flex items-center justify-between gap-2 p-3 text-xs">
                        <div>
                          <div className="font-mono font-semibold text-text-primary">
                            {qc.itemSku}
                          </div>
                          <div className="text-text-secondary">
                            Tes Jam 10m: {qc.clockTestPassed ? "Lulus" : "Belum"} · Visual:{" "}
                            {qc.visualCheckPassed ? "Lulus" : "Belum"}
                          </div>
                        </div>
                        <StatusBadge status={qc.result} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </SlideDrawer>
      </PageTransition>
    </AppShell>
  );
}
