"use client";

import * as React from "react";
import { Calculator, Plus, Search, X, Layers, Package, ArrowRight } from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  Input,
  Select,
  StatusBadge,
  DataTable,
  Modal,
  Tabs,
  SlideDrawer,
  PageTransition,
  KpiCard,
  type ColumnDef,
  useConfirm,
} from "@/components/ui";
import { formatDate, formatRupiah } from "@/lib/utils";

interface BomRow {
  id: string;
  componentSku: string;
  componentName: string;
  pointsRequired: number;
  qtyPerUnit: number;
  stage: number;
  wagePerPcs: number;
  material: {
    id: string;
    sku: string;
    name: string;
    unit: string;
    unitCost: number;
    pointsPerUnit: number;
  };
}

interface HppRecordRow {
  id: string;
  period: string;
  materialCost: number;
  laborCost: number;
  overheadCost: number;
  packingCost: number;
  totalHpp: number;
  manufacturingHpp?: number;
  sellingPrice: number;
  marginPercent: number;
  calculatedAt: string;
}

interface HppProductItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  type: string;
  size: string | null;
  color: string | null;
  sellingPrice: number;
  hppEstimate: number;
  hppActual: number | null;
  fulfillmentPackingCost: number;
  lastPeriod: string | null;
  hppStatus:
    | "HPP_TERSEDIA"
    | "PERLU_DIPERBARUI"
    | "SIAP_DIHITUNG"
    | "MENUNGGU_DATA_PRODUKSI"
    | "MENUNGGU_BOM";
  marginPercent: number;
  bomCount: number;
  bomMaterialCost: number;
  bomLaborCost: number;
  suggestedHpp?: {
    materialCost: number;
    laborCost: number;
    overheadCost: number;
    packingCost: number;
  };
  bomItems: BomRow[];
  hppRecords: HppRecordRow[];
}

const HPP_STATUS_LABELS: Record<
  HppProductItem["hppStatus"],
  { label: string; tone: "success" | "info" | "warning" | "neutral" | "accent" }
> = {
  HPP_TERSEDIA: { label: "HPP Tersedia", tone: "success" },
  SIAP_DIHITUNG: { label: "Siap Dihitung", tone: "info" },
  MENUNGGU_DATA_PRODUKSI: { label: "Menunggu Data Produksi", tone: "accent" },
  PERLU_DIPERBARUI: { label: "Perlu Diperbarui", tone: "warning" },
  MENUNGGU_BOM: { label: "Menunggu BOM", tone: "neutral" },
};

const CHANNELS_FEE = [
  { id: "SHOPEE", name: "Shopee", feePercent: 10.5 },
  { id: "TOKOPEDIA", name: "Tokopedia", feePercent: 8.5 },
  { id: "TIKTOK", name: "TikTok Shop", feePercent: 9.5 },
  { id: "WHATSAPP", name: "WhatsApp / Direct", feePercent: 0 },
];

export default function HppProdukPage() {
  const confirm = useConfirm();
  const [items, setItems] = React.useState<HppProductItem[]>([]);
  const [summary, setSummary] = React.useState({
    totalProducts: 0,
    hppTersedia: 0,
    siapDihitung: 0,
    menungguDataProduksi: 0,
    menungguBom: 0,
    perluDiperbarui: 0,
    avgMargin: 0,
  });
  const [categories, setCategories] = React.useState<string[]>([]);
  const [availablePeriods, setAvailablePeriods] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [categoryFilter, setCategoryFilter] = React.useState("ALL");
  const [periodFilter, setPeriodFilter] = React.useState("ALL");
  const [feedback, setFeedback] = React.useState<{ tone: "success" | "error"; text: string } | null>(null);

  // Detail Drawer
  const [selected, setSelected] = React.useState<HppProductItem | null>(null);
  const [detailTab, setDetailTab] = React.useState("unit");
  const [targetMargin, setTargetMargin] = React.useState(40);
  const [simDiscountPct, setSimDiscountPct] = React.useState(5);
  const [simAdsPct, setSimAdsPct] = React.useState(4);
  const [simTaxPct, setSimTaxPct] = React.useState(0.5);

  // Add HPP Modal
  const [modalOpen, setModalOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [form, setForm] = React.useState({
    productId: "",
    calcType: "AKTUAL" as "ESTIMASI" | "AKTUAL",
    period: "2026-12",
    materialCost: "0",
    laborCost: "0",
    overheadCost: "4000",
    packingCost: "5000",
    sellingPrice: "0",
    updateSellingPrice: false,
  });

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/keuangan/hpp");
      const json = (await res.json()) as {
        items: HppProductItem[];
        summary: typeof summary;
        categories?: string[];
        availablePeriods?: string[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat data HPP produk.");
      setItems(json.items);
      setSummary(json.summary);
      setCategories(json.categories ?? []);
      setAvailablePeriods(json.availablePeriods ?? []);
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "Terjadi kesalahan jaringan.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const openAddModal = (product?: HppProductItem) => {
    const target = product ?? items[0];
    if (target) {
      const latest = target.hppRecords[0];
      const sug = target.suggestedHpp;
      setForm({
        productId: target.id,
        calcType: "AKTUAL",
        period: "2026-12",
        materialCost: String(latest?.materialCost ?? sug?.materialCost ?? target.bomMaterialCost),
        laborCost: String(latest?.laborCost ?? sug?.laborCost ?? target.bomLaborCost),
        overheadCost: String(latest?.overheadCost ?? sug?.overheadCost ?? 3500),
        packingCost: String(latest?.packingCost ?? sug?.packingCost ?? 5000),
        sellingPrice: String(target.sellingPrice),
        updateSellingPrice: false,
      });
    }
    setModalOpen(true);
  };

  const handleSelectProductInForm = (productId: string) => {
    const target = items.find((i) => i.id === productId);
    if (!target) {
      setForm((p) => ({ ...p, productId }));
      return;
    }
    const latest = target.hppRecords[0];
    const sug = target.suggestedHpp;
    setForm((p) => ({
      ...p,
      productId,
      materialCost: String(latest?.materialCost ?? sug?.materialCost ?? target.bomMaterialCost),
      laborCost: String(latest?.laborCost ?? sug?.laborCost ?? target.bomLaborCost),
      overheadCost: String(latest?.overheadCost ?? sug?.overheadCost ?? 3500),
      packingCost: String(latest?.packingCost ?? sug?.packingCost ?? 5000),
      sellingPrice: String(target.sellingPrice),
    }));
  };

  const handleApplySellingPrice = async (productId: string, newPrice: number, channelName: string) => {
    const ok = await confirm({ title: "Terapkan harga jual baru?", description: "Harga jual produk ini akan diperbarui di katalog utama.", confirmLabel: "Ya, Terapkan" });
    if (!ok) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/hpp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, sellingPrice: newPrice }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menerapkan harga jual.");
      setFeedback({
        tone: "success",
        text: `Harga jual produk diperbarui menjadi ${formatRupiah(newPrice)} (acuan ${channelName}).`,
      });
      await loadData();
      setSelected((prev) => (prev && prev.id === productId ? { ...prev, sellingPrice: newPrice } : prev));
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "Gagal memperbarui harga jual.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitHpp = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Simpan perhitungan HPP?", description: "Data HPP produk ini akan disimpan ke database.", confirmLabel: "Ya, Simpan" });
    if (!ok) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/hpp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          materialCost: Number(form.materialCost),
          laborCost: Number(form.laborCost),
          overheadCost: Number(form.overheadCost),
          packingCost: Number(form.packingCost),
          sellingPrice: Number(form.sellingPrice),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menyimpan perhitungan HPP.");
      setModalOpen(false);
      setFeedback({ tone: "success", text: "Perhitungan HPP produk berhasil disimpan." });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal menyimpan." });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredItems = React.useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== "ALL" && item.hppStatus !== statusFilter) return false;
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) return false;
      if (periodFilter !== "ALL" && item.lastPeriod !== periodFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.sku.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, statusFilter, categoryFilter, periodFilter, search]);

  // P0 Split: Manufacturing HPP = Material + Tenaga Kerja + Overhead (excludes Packing/Fulfillment)
  const previewTotalHpp =
    (Number(form.materialCost) || 0) +
    (Number(form.laborCost) || 0) +
    (Number(form.overheadCost) || 0);

  const previewSelling = Number(form.sellingPrice) || 0;
  const previewMargin =
    previewSelling > 0
      ? Number((((previewSelling - previewTotalHpp) / previewSelling) * 100).toFixed(1))
      : 0;

  const columns: ColumnDef<HppProductItem>[] = [
    {
      key: "product",
      header: "Produk & SKU",
      sortable: true,
      sortValue: (r) => r.sku,
      render: (r) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-brand-dark">
            <Package className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-medium text-text-primary">{r.name}</div>
            <div className="flex items-center gap-2 text-xs text-text-secondary">
              <span className="font-mono">{r.sku}</span>
              <span>{r.category}</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "hppEstimate",
      header: "HPP Estimasi / Unit",
      align: "right",
      sortable: true,
      sortValue: (r) => r.hppEstimate,
      render: (r) => (
        <span className="tabular-nums text-text-secondary">
          {r.hppEstimate > 0 ? formatRupiah(r.hppEstimate) : "-"}
        </span>
      ),
    },
    {
      key: "hppActual",
      header: "HPP Aktual / Unit",
      align: "right",
      sortable: true,
      sortValue: (r) => r.hppActual ?? 0,
      render: (r) => (
        <span className="font-semibold text-text-primary tabular-nums">
          {r.hppActual ? formatRupiah(r.hppActual) : "Belum dihitung"}
        </span>
      ),
    },
    {
      key: "sellingPrice",
      header: "Harga Jual & Margin",
      align: "right",
      sortable: true,
      sortValue: (r) => r.marginPercent,
      render: (r) => (
        <div>
          <div className="font-medium text-text-primary tabular-nums">
            {formatRupiah(r.sellingPrice)}
          </div>
          <div
            className={`text-xs tabular-nums ${
              r.marginPercent >= 40
                ? "text-status-success"
                : r.marginPercent > 0
                  ? "text-action-accent"
                  : "text-text-secondary"
            }`}
          >
            Margin {r.marginPercent}%
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status HPP",
      render: (r) => {
        const cfg = HPP_STATUS_LABELS[r.hppStatus];
        return <StatusBadge status={r.hppStatus} label={cfg.label} tone={cfg.tone} />;
      },
    },
    {
      key: "action",
      header: "Aksi",
      align: "right",
      render: (r) =>
        r.hppActual !== null ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={(e) => {
              e.stopPropagation();
              setSelected(r);
              setDetailTab("unit");
            }}
          >
            Lihat Detail
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            size="sm"
            variant="primary"
            onClick={(e) => {
              e.stopPropagation();
              openAddModal(r);
            }}
          >
            Tambah HPP
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ),
    },
  ];

  const activeDetailRecord = selected?.hppRecords[0] ?? null;
  const baseUnitHpp = activeDetailRecord?.totalHpp ?? selected?.hppEstimate ?? 0;

  return (
    <AppShell role="ADMIN_KEUANGAN">
      <PageTransition className="min-w-0 max-w-full space-y-5">
        {/* Figma Header with Dark Icon Badge */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-dark text-white">
              <Calculator className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-text-primary">
                HPP Produk
              </h1>
              <p className="text-sm text-text-secondary">
                Hitung HPP manufaktur per unit, bandingkan estimasi BOM vs aktual, dan tentukan harga jual.
              </p>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={() => openAddModal()}>
            <Plus className="h-3.5 w-3.5" />
            Tambah HPP
          </Button>
        </div>

        {feedback && (
          <div
            className={`flex items-center justify-between rounded-md border px-4 py-2.5 text-xs font-medium ${
              feedback.tone === "success"
                ? "border-[#C1E2D3] bg-[#E6F4EE] text-[#1E6044]"
                : "border-[#ECC7C5] bg-[#FBEAE9] text-[#96312D]"
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} aria-label="Tutup notifikasi">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Figma 5 KPI Cards */}
        <div className="grid gap-3.5 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
          <KpiCard
            label="Total produk"
            value={summary.totalProducts}
            emphasis="primary"
            helper={`Rata-rata margin ${summary.avgMargin}%`}
          />
          <KpiCard
            label="HPP tersedia"
            value={summary.hppTersedia}
            helper="Siap acuan harga jual"
          />
          <KpiCard
            label="Siap dihitung"
            value={summary.siapDihitung}
            helper="BOM & produksi siap"
          />
          <KpiCard
            label="Menunggu BOM"
            value={summary.menungguBom}
            helper={`${summary.menungguDataProduksi} tunggu produksi`}
          />
          <KpiCard
            label="Perlu diperbarui"
            value={summary.perluDiperbarui}
            emphasis={summary.perluDiperbarui > 0 ? "accent" : "default"}
            helper="Selisih estimasi > 12%"
          />
        </div>

        {/* Figma 4-Column Filter Bar */}
        <div className="grid min-w-0 max-w-full gap-3 rounded-xl border border-border bg-surface p-4 shadow-card grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <label htmlFor="hpp-search" className="block text-xs font-medium text-text-secondary">
              Pencarian
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
              <input
                id="hpp-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nama produk atau SKU..."
                className="h-10 w-full min-w-0 rounded-md border border-border-input bg-surface pl-9 pr-3 text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="hpp-category" className="block text-xs font-medium text-text-secondary">
              Kategori
            </label>
            <select
              id="hpp-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 w-full rounded-md border border-border-input bg-surface px-3 text-sm text-text-primary"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="hpp-status" className="block text-xs font-medium text-text-secondary">
              Status HPP
            </label>
            <select
              id="hpp-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 w-full rounded-md border border-border-input bg-surface px-3 text-sm text-text-primary"
            >
              <option value="ALL">Semua Status ({items.length})</option>
              <option value="HPP_TERSEDIA">HPP Tersedia ({summary.hppTersedia})</option>
              <option value="SIAP_DIHITUNG">Siap Dihitung ({summary.siapDihitung})</option>
              <option value="MENUNGGU_DATA_PRODUKSI">Menunggu Data Produksi ({summary.menungguDataProduksi})</option>
              <option value="MENUNGGU_BOM">Menunggu BOM ({summary.menungguBom})</option>
              <option value="PERLU_DIPERBARUI">Perlu Diperbarui ({summary.perluDiperbarui})</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="hpp-period" className="block text-xs font-medium text-text-secondary">
              Periode
            </label>
            <select
              id="hpp-period"
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="h-10 w-full rounded-md border border-border-input bg-surface px-3 text-sm text-text-primary"
            >
              <option value="ALL">Semua Periode</option>
              {availablePeriods.map((p) => (
                <option key={p} value={p}>
                  Periode {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="rounded-lg border border-border bg-surface py-12 text-center text-xs text-text-secondary">
            Memuat daftar HPP produk...
          </div>
        ) : (
          <DataTable
            data={filteredItems}
            columns={columns}
            keyExtractor={(r) => r.id}
            onRowClick={(r) => {
              setSelected(r);
              setDetailTab("unit");
            }}
            emptyTitle="Tidak ada produk pada filter ini"
            emptyDescription="Pilih status lain atau tambahkan perhitungan HPP untuk produk aktif."
          />
        )}

        {/* DETAIL DRAWER (3 Tabs: HPP Periode, HPP per Unit, Harga Jual) */}
        <SlideDrawer
          open={Boolean(selected)}
          onClose={() => setSelected(null)}
          ariaLabel="Detail HPP Produk"
          className="max-w-full sm:max-w-lg"
        >
          {selected && (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-text-secondary">
                      {selected.sku}
                    </span>
                    <StatusBadge
                      status={selected.hppStatus}
                      label={HPP_STATUS_LABELS[selected.hppStatus].label}
                      tone={HPP_STATUS_LABELS[selected.hppStatus].tone}
                    />
                  </div>
                  <h3 className="mt-0.5 text-base font-semibold text-text-primary">
                    {selected.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-sm p-1 text-text-secondary hover:bg-subtle"
                  aria-label="Tutup detail HPP"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="border-b border-border px-5 py-3">
                <Tabs
                  layoutId="hpp-detail-tabs"
                  activeId={detailTab}
                  onChange={setDetailTab}
                  items={[
                    { id: "unit", label: "HPP per Unit" },
                    { id: "periode", label: "HPP Periode", count: selected.hppRecords.length },
                    { id: "pricing", label: "Harga Jual" },
                  ]}
                />
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {detailTab === "unit" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-md border border-border bg-canvas/70 p-3">
                        <div className="text-xs text-text-secondary">HPP Estimasi / Unit</div>
                        <div className="mt-1 text-lg font-semibold text-text-primary tabular-nums">
                          {formatRupiah(selected.hppEstimate)}
                        </div>
                      </div>
                      <div className="rounded-md border border-action-primary/35 bg-[#F9FCFC] p-3">
                        <div className="text-xs text-text-secondary">HPP Aktual / Unit</div>
                        <div className="mt-1 text-lg font-semibold text-brand-dark tabular-nums">
                          {selected.hppActual ? formatRupiah(selected.hppActual) : "Belum ada"}
                        </div>
                      </div>
                    </div>

                    {activeDetailRecord && (
                      <div className="rounded-md border border-border bg-surface p-4 space-y-2.5 text-xs">
                        <div className="font-semibold text-text-primary">
                          Komponen Biaya Periode {activeDetailRecord.period}
                        </div>
                        <div className="flex justify-between">
                          <span className="text-text-secondary">1. Material & Komponen</span>
                          <span className="font-medium tabular-nums">
                            {formatRupiah(activeDetailRecord.materialCost)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-text-secondary">2. Tenaga Kerja Langsung</span>
                          <span className="font-medium tabular-nums">
                            {formatRupiah(activeDetailRecord.laborCost)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-text-secondary">3. Overhead Produksi</span>
                          <span className="font-medium tabular-nums">
                            {formatRupiah(activeDetailRecord.overheadCost)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-border pt-2 font-semibold text-text-primary">
                          <span>Total HPP Manufaktur / Unit</span>
                          <span className="tabular-nums">
                            {formatRupiah(
                              activeDetailRecord.manufacturingHpp ??
                                activeDetailRecord.materialCost +
                                  activeDetailRecord.laborCost +
                                  activeDetailRecord.overheadCost
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between pt-1 text-text-secondary">
                          <span>Biaya Kemas & Fulfillment (di Harga Jual)</span>
                          <span className="font-medium tabular-nums">
                            {formatRupiah(activeDetailRecord.packingCost)}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                        <Layers className="h-3.5 w-3.5 text-action-primary" />
                        Referensi BOM ({selected.bomItems.length} komponen)
                      </div>
                      {selected.bomItems.length === 0 ? (
                        <p className="rounded-md border border-dashed border-border p-3 text-xs text-text-secondary">
                          Produk ini belum memiliki data BOM dari Admin Operasional.
                        </p>
                      ) : (
                        <div className="divide-y divide-border/70 rounded-md border border-border bg-surface">
                          {selected.bomItems.map((b) => (
                            <div
                              key={b.id}
                              className="flex items-center justify-between px-3 py-2 text-xs"
                            >
                              <div>
                                <div className="font-medium text-text-primary">
                                  {b.componentName}
                                </div>
                                <div className="text-xs text-text-secondary">
                                  {b.material.name} ({b.pointsRequired} pt / upah{" "}
                                  {formatRupiah(b.wagePerPcs)})
                                </div>
                              </div>
                              <span className="font-mono text-xs text-text-secondary">
                                Tahap {b.stage}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {detailTab === "periode" && (
                  <div className="space-y-3">
                    {selected.hppRecords.length === 0 ? (
                      <p className="rounded-md border border-dashed border-border p-4 text-xs text-text-secondary">
                        Belum ada riwayat perhitungan HPP periode untuk produk ini.
                      </p>
                    ) : (
                      selected.hppRecords.map((rec) => (
                        <div
                          key={rec.id}
                          className="rounded-md border border-border bg-surface p-3.5 text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-text-primary">
                              Periode {rec.period}
                            </span>
                            <span className="text-text-secondary">
                              {formatDate(rec.calculatedAt)}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs text-text-secondary">
                            <span>Material: {formatRupiah(rec.materialCost)}</span>
                            <span>Tenaga Kerja: {formatRupiah(rec.laborCost)}</span>
                            <span>Overhead: {formatRupiah(rec.overheadCost)}</span>
                            <span>Packing: {formatRupiah(rec.packingCost)}</span>
                          </div>
                          <div className="flex items-center justify-between border-t border-border/80 pt-2">
                            <span className="font-semibold text-text-primary tabular-nums">
                              HPP: {formatRupiah(rec.totalHpp)}
                            </span>
                            <span className="font-medium text-status-success tabular-nums">
                              Margin {rec.marginPercent}%
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {detailTab === "pricing" && (
                  <div className="space-y-4">
                    <div className="rounded-md border border-border bg-canvas/70 p-3.5 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-text-primary">
                          Target Margin Bersih (%)
                        </span>
                        <span className="font-mono font-semibold text-action-primary">
                          {targetMargin}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={65}
                        step={1}
                        value={targetMargin}
                        onChange={(e) => setTargetMargin(Number(e.target.value))}
                        className="w-full accent-[#2C5E66]"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <Input
                          label="Diskon/Voucher %"
                          type="number"
                          min={0}
                          max={40}
                          step={0.5}
                          value={String(simDiscountPct)}
                          onChange={(e) => setSimDiscountPct(Number(e.target.value) || 0)}
                        />
                        <Input
                          label="Iklan/Ads %"
                          type="number"
                          min={0}
                          max={30}
                          step={0.5}
                          value={String(simAdsPct)}
                          onChange={(e) => setSimAdsPct(Number(e.target.value) || 0)}
                        />
                        <Input
                          label="Pajak %"
                          type="number"
                          min={0}
                          max={15}
                          step={0.5}
                          value={String(simTaxPct)}
                          onChange={(e) => setSimTaxPct(Number(e.target.value) || 0)}
                        />
                      </div>
                      <div className="flex flex-wrap justify-between gap-2 text-xs text-text-secondary">
                        <span>HPP Manufaktur: {formatRupiah(baseUnitHpp)}</span>
                        <span>Fulfillment Kemas: {formatRupiah(selected.fulfillmentPackingCost)}</span>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="text-xs font-semibold text-text-primary">
                        Rekomendasi Harga Jual per Saluran
                      </div>
                      {CHANNELS_FEE.map((ch) => {
                        const totalUnitCost = baseUnitHpp + selected.fulfillmentPackingCost;
                        const totalPctCost =
                          targetMargin + ch.feePercent + simDiscountPct + simAdsPct + simTaxPct;
                        const denom = Math.max(0.1, 1 - totalPctCost / 100);
                        const recommended = Math.ceil((totalUnitCost / denom) / 500) * 500;
                        const pctDeductionAmount = Math.round(
                          (recommended * (ch.feePercent + simDiscountPct + simAdsPct + simTaxPct)) /
                            100
                        );
                        const netProfit = recommended - totalUnitCost - pctDeductionAmount;
                        return (
                          <div
                            key={ch.id}
                            className="rounded-md border border-border bg-surface p-3 text-xs space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-text-primary">
                                {ch.name}
                              </span>
                              <span className="text-sm font-semibold text-action-primary tabular-nums">
                                {formatRupiah(recommended)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
                              <span>
                                Admin {ch.feePercent}% + Promo/Ads/Pajak ({formatRupiah(pctDeductionAmount)})
                              </span>
                              <span className="font-medium text-status-success tabular-nums">
                                Laba {formatRupiah(netProfit)}/unit
                              </span>
                            </div>
                            <div className="pt-1">
                              <Button
                                size="sm"
                                variant="secondary"
                                loading={submitting}
                                onClick={() =>
                                  void handleApplySellingPrice(selected.id, recommended, ch.name)
                                }
                              >
                                Terapkan Harga ke Produk
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 border-t border-border px-5 py-3">
                <Button
                  variant="primary"
                  className="flex-1"
                  onClick={() => {
                    const target = selected;
                    setSelected(null);
                    openAddModal(target);
                  }}
                >
                  <Calculator className="h-3.5 w-3.5" />
                  Hitung Ulang HPP
                </Button>
                <Button variant="secondary" onClick={() => setSelected(null)}>
                  Tutup
                </Button>
              </div>
            </div>
          )}
        </SlideDrawer>

        {/* MODAL: TAMBAH HPP */}
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Hitung HPP Produk (Estimasi / Aktual)"
          description="Isi tiga kelompok biaya manufaktur dan biaya kemas untuk menghitung HPP per unit."
          size="lg"
        >
          <form onSubmit={handleSubmitHpp} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Select
                label="Produk"
                value={form.productId}
                onChange={(e) => handleSelectProductInForm(e.target.value)}
              >
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.sku} - {i.name}
                  </option>
                ))}
              </Select>
              <Select
                label="Jenis Perhitungan"
                value={form.calcType}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    calcType: e.target.value as "ESTIMASI" | "AKTUAL",
                  }))
                }
              >
                <option value="AKTUAL">HPP Aktual Bulanan</option>
                <option value="ESTIMASI">HPP Estimasi BOM</option>
              </Select>
              <Input
                label="Periode (YYYY-MM)"
                value={form.period}
                onChange={(e) => setForm((p) => ({ ...p, period: e.target.value }))}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Biaya Material & Komponen (Rp)"
                type="number"
                min={0}
                value={form.materialCost}
                onChange={(e) => setForm((p) => ({ ...p, materialCost: e.target.value }))}
                required
              />
              <Input
                label="Tenaga Kerja Langsung (Rp)"
                type="number"
                min={0}
                value={form.laborCost}
                onChange={(e) => setForm((p) => ({ ...p, laborCost: e.target.value }))}
                required
              />
              <Input
                label="Overhead Produksi (Rp)"
                type="number"
                min={0}
                value={form.overheadCost}
                onChange={(e) => setForm((p) => ({ ...p, overheadCost: e.target.value }))}
                required
              />
              <Input
                label="Biaya Kemas & Fulfillment (Rp, di luar HPP Manufaktur)"
                type="number"
                min={0}
                value={form.packingCost}
                onChange={(e) => setForm((p) => ({ ...p, packingCost: e.target.value }))}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 items-end">
              <Input
                label="Harga Jual Referensi (Rp)"
                type="number"
                min={0}
                value={form.sellingPrice}
                onChange={(e) => setForm((p) => ({ ...p, sellingPrice: e.target.value }))}
              />
              <label className="flex h-10 items-center gap-2 rounded-md border border-border bg-canvas/50 px-3 text-xs text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.updateSellingPrice}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, updateSellingPrice: e.target.checked }))
                  }
                  className="accent-[#4B7C84]"
                />
                Perbarui harga jual produk di katalog
              </label>
            </div>

            <div className="flex items-center justify-between rounded-md border border-action-primary/30 bg-[#F9FCFC] px-4 py-3">
              <div>
                <div className="text-xs text-text-secondary">Ringkasan HPP per Unit</div>
                <div className="text-lg font-semibold text-brand-dark tabular-nums">
                  {formatRupiah(previewTotalHpp)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-text-secondary">Estimasi Margin</div>
                <div className="text-lg font-semibold text-status-success tabular-nums">
                  {previewMargin}%
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={submitting}>
                Simpan Perhitungan HPP
              </Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </AppShell>
  );
}
