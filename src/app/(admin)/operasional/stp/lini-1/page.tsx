"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Eye,
  Plus,
  Search,
  ShoppingCart,
  Wrench,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  DataTable,
  Input,
  KpiCard,
  PageTransition,
  SlideDrawer,
  StatusBadge,
  Textarea,
  type ColumnDef,
  useConfirm,
} from "@/components/ui";
import { formatDate, formatNumber, formatRupiah } from "@/lib/utils";
import { OpsPageHeader } from "../../_components/OpsPageHeader";

interface StpL1Item {
  id: string;
  componentSku: string;
  componentName: string;
  operatorStage: number;
  targetQty: number;
  completedQty: number;
  defectQty: number;
  pointsPerPcs: number;
  wagePerPcs: number;
  qcStatus: string;
}

interface StpL1Row {
  id: string;
  stpCode: string;
  weekStartDate: string;
  weekEndDate: string;
  status: string;
  totalPoints: number;
  notes: string | null;
  items: StpL1Item[];
}

interface MaterialRow {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  stock: number;
  minStock: number;
  pointsPerUnit: number;
  unitCost: number;
}

interface ComponentRecommendation {
  componentSku: string;
  componentName: string;
  operatorStage: number;
  pointsPerPcs: number;
  wagePerPcs: number;
  minutesPerPcs: number;
  materialId: string;
  materialSku: string;
  materialName: string;
  predictedDemand: number;
  unfulfilledDemand: number;
  safetyStock: number;
  stockReady: number;
  inProgressQty: number;
  minStock: number;
  qcPassRatePct: number;
  recommendedQty: number;
}

interface OperatorRow {
  id: string;
  empCode: string;
  name: string;
  position: string;
}

const WIZARD_STEPS = [
  { id: 1, label: "Stok dan Penjualan" },
  { id: 2, label: "Draf STP" },
  { id: 3, label: "Cek Bahan" },
  { id: 4, label: "Cek Kapasitas" },
  { id: 5, label: "Jadwal Harian" },
  { id: 6, label: "Terbitkan" },
];

const WORK_DAYS = ["SENIN", "SELASA", "RABU", "KAMIS", "JUMAT"] as const;

const STAGE_LABELS: Record<number, string> = {
  1: "Tahap 1: Frame Jam & Plate",
  2: "Tahap 2: Frame Cermin & Kaca",
  3: "Tahap 3: Amplas & Lem",
  4: "Tahap 4: Cat & Finishing",
};

const SIX_CORE_SKUS = [
  { sku: "BB-MDF-H-06", short: "MDF 6mm" },
  { sku: "BB-MDF-H-03", short: "MDF 3mm" },
  { sku: "BB-KACA-05", short: "Kaca 5mm" },
  { sku: "BB-LEM", short: "Lem Fox" },
  { sku: "BB-AMPLAS", short: "Amplas (1 pt/hr/op)" },
  { sku: "BB-CAT-HT", short: "Cat Finishing" },
];

export default function StpLini1Page() {
  const confirm = useConfirm();
  const [stps, setStps] = React.useState<StpL1Row[]>([]);
  const [materials, setMaterials] = React.useState<MaterialRow[]>([]);
  const [components, setComponents] = React.useState<ComponentRecommendation[]>([]);
  const [operators, setOperators] = React.useState<OperatorRow[]>([]);
  const [qcPassRatePct, setQcPassRatePct] = React.useState(95);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  // Riwayat filter controls (matching Figma 639:9427)
  const [searchHistory, setSearchHistory] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | "SELESAI" | "AKTIF">("ALL");

  // Detail & Revisi STP Drawer
  const [detailStp, setDetailStp] = React.useState<StpL1Row | null>(null);
  const [revising, setRevising] = React.useState(false);
  const [reviseQtys, setReviseQtys] = React.useState<Record<string, number>>({});
  const [reviseNotes, setReviseNotes] = React.useState("");
  const [savingRevise, setSavingRevise] = React.useState(false);

  // Wizard state
  const [wizardOpen, setWizardOpen] = React.useState(false);
  const [step, setStep] = React.useState(1);
  const [showMatrixDetail, setShowMatrixDetail] = React.useState(true);
  const [weekStart, setWeekStart] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [weekEnd, setWeekEnd] = React.useState(() =>
    new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10)
  );
  const [notes, setNotes] = React.useState("");
  const [draftQty, setDraftQty] = React.useState<Record<string, number>>({});
  const [publishing, setPublishing] = React.useState(false);
  const [requestingProc, setRequestingProc] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/stp-lini-1");
      const json = (await res.json()) as {
        stps: StpL1Row[];
        materials: MaterialRow[];
        components: ComponentRecommendation[];
        operators: OperatorRow[];
        qcPassRatePct?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat data STP Lini 1.");
      setStps(json.stps);
      setMaterials(json.materials);
      setComponents(json.components);
      setOperators(json.operators);
      if (json.qcPassRatePct) setQcPassRatePct(json.qcPassRatePct);

      setDraftQty((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const init: Record<string, number> = {};
        for (const c of json.components) {
          init[c.componentSku] = c.recommendedQty > 0 ? c.recommendedQty : 0;
        }
        return init;
      });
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

  const filteredStps = React.useMemo(() => {
    return stps.filter((s) => {
      if (statusFilter === "SELESAI" && s.status !== "SELESAI") return false;
      if (statusFilter === "AKTIF" && s.status === "SELESAI") return false;
      if (searchHistory.trim()) {
        const hay = `${s.stpCode} ${s.notes ?? ""}`.toLowerCase();
        if (!hay.includes(searchHistory.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [stps, statusFilter, searchHistory]);

  const activePreviewStp = React.useMemo(
    () => stps.find((s) => s.status !== "SELESAI") ?? stps[0] ?? null,
    [stps]
  );

  const openDetailDrawer = (stp: StpL1Row, startRevise = false) => {
    setDetailStp(stp);
    setRevising(startRevise);
    const map: Record<string, number> = {};
    for (const it of stp.items) map[it.id] = it.targetQty;
    setReviseQtys(map);
    setReviseNotes(stp.notes ?? "");
  };

  const handleSaveRevise = async () => {
    const ok = await confirm({ title: "Simpan revisi STP Lini 1?", description: "Target dan catatan revisi STP akan diperbarui.", confirmLabel: "Ya, Simpan Revisi", tone: "warning" });
    if (!ok) return;

    if (!detailStp) return;
    setSavingRevise(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/stp-lini-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: detailStp.id,
          action: "revise",
          notes: reviseNotes,
          items: detailStp.items.map((it) => ({
            id: it.id,
            targetQty: reviseQtys[it.id] ?? it.targetQty,
          })),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menyimpan revisi STP.");
      setNotice(`Revisi target pada ${detailStp.stpCode} berhasil disimpan.`);
      setDetailStp(null);
      setRevising(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan revisi.");
    } finally {
      setSavingRevise(false);
    }
  };

  const selectedComponents = React.useMemo(() => {
    return components
      .map((c) => ({ ...c, targetQty: draftQty[c.componentSku] ?? 0 }))
      .filter((c) => c.targetQty > 0);
  }, [components, draftQty]);

  // Step 3: Full 6-Material Matrix
  const materialValidation = React.useMemo(() => {
    const neededBySku = new Map<string, number>();
    for (const item of selectedComponents) {
      const pts = item.targetQty * item.pointsPerPcs;
      neededBySku.set(
        item.materialSku,
        (neededBySku.get(item.materialSku) ?? 0) + pts
      );
    }
    const activeOpCount = Math.max(4, operators.length);
    const amplasFixedPts = selectedComponents.length > 0 ? activeOpCount * 5 : 0;
    neededBySku.set("BB-AMPLAS", amplasFixedPts);

    return SIX_CORE_SKUS.map((core) => {
      const mat = materials.find((m) => m.sku === core.sku);
      const ptsPerUnit = mat?.pointsPerUnit || 1;
      const neededPoints = neededBySku.get(core.sku) ?? 0;
      const availablePoints = (mat?.stock ?? 0) * ptsPerUnit;
      const diffPoints = availablePoints - neededPoints;
      const shortageUnits =
        diffPoints < 0 ? Math.ceil(Math.abs(diffPoints) / ptsPerUnit) : 0;
      return {
        materialId: mat?.id ?? core.sku,
        sku: core.sku,
        shortLabel: core.short,
        name: mat?.name ?? core.short,
        unit: mat?.unit ?? "unit",
        pointsPerUnit: ptsPerUnit,
        stockUnit: mat?.stock ?? 0,
        neededPoints: Number(neededPoints.toFixed(2)),
        availablePoints: Number(availablePoints.toFixed(2)),
        diffPoints: Number(diffPoints.toFixed(2)),
        neededUnits: Number((neededPoints / ptsPerUnit).toFixed(2)),
        shortageUnits,
        sufficient: diffPoints >= 0,
      };
    });
  }, [selectedComponents, materials, operators.length]);

  const shortageMaterials = materialValidation.filter((m) => !m.sufficient);
  const hasMaterialShortage = shortageMaterials.length > 0;

  const handleRequestShortageProcurement = async () => {
    const ok = await confirm({ title: "Ajukan pengadaan bahan kurang?", description: "Permintaan pengadaan untuk bahan yang kurang akan dibuat.", confirmLabel: "Ya, Ajukan", tone: "warning" });
    if (!ok) return;

    if (shortageMaterials.length === 0) return;
    setRequestingProc(true);
    setError(null);
    setNotice(null);
    try {
      for (const m of shortageMaterials) {
        const res = await fetch("/api/operasional/inventory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create_procurement",
            materialId: m.materialId,
            qtyRequested: Math.max(1, m.shortageUnits),
            urgency: "MENDESAK",
            reason: `Kekurangan bahan STP Lini 1 periode ${weekStart} s.d. ${weekEnd} (${Math.abs(m.diffPoints)} pt)`,
          }),
        });
        if (!res.ok) throw new Error(`Gagal mengajukan pengadaan untuk ${m.name}.`);
      }
      setNotice(
        `${shortageMaterials.length} pengajuan pengadaan bahan kurang berhasil dikirim ke menu Stok & Pengadaan.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengajukan pengadaan.");
    } finally {
      setRequestingProc(false);
    }
  };

  const capacityByStage = React.useMemo(() => {
    const maxMinsPerStage = 2100;
    return [1, 2, 3, 4].map((stage) => {
      const stageItems = selectedComponents.filter((c) => c.operatorStage === stage);
      const totalQty = stageItems.reduce((s, c) => s + c.targetQty, 0);
      const totalMinutes = stageItems.reduce(
        (s, c) => s + c.targetQty * c.minutesPerPcs,
        0
      );
      const totalWage = stageItems.reduce(
        (s, c) => s + c.targetQty * c.wagePerPcs,
        0
      );
      const utilization = Math.round((totalMinutes / maxMinsPerStage) * 100);
      return {
        stage,
        label: STAGE_LABELS[stage],
        totalQty,
        totalMinutes: Math.round(totalMinutes),
        maxMinutes: maxMinsPerStage,
        utilization,
        totalWage,
        overCapacity: totalMinutes > maxMinsPerStage,
      };
    });
  }, [selectedComponents]);

  const dailySchedule = React.useMemo(() => {
    return WORK_DAYS.map((day, dayIdx) => {
      const tasks = selectedComponents.map((c) => {
        const base = Math.floor(c.targetQty / 5);
        const rem = c.targetQty % 5;
        const qty = base + (dayIdx < rem ? 1 : 0);
        return {
          componentSku: c.componentSku,
          componentName: c.componentName,
          qty,
          points: Number((qty * c.pointsPerPcs).toFixed(1)),
        };
      });
      return {
        day,
        totalQty: tasks.reduce((s, t) => s + t.qty, 0),
        totalPoints: Number(tasks.reduce((s, t) => s + t.points, 0).toFixed(1)),
        tasks: tasks.filter((t) => t.qty > 0),
      };
    });
  }, [selectedComponents]);

  const totalDraftQty = selectedComponents.reduce((s, c) => s + c.targetQty, 0);
  const totalDraftPoints = Number(
    selectedComponents
      .reduce((s, c) => s + c.targetQty * c.pointsPerPcs, 0)
      .toFixed(1)
  );
  const totalDraftWage = selectedComponents.reduce(
    (s, c) => s + c.targetQty * c.wagePerPcs,
    0
  );

  const handlePublish = async (targetStatus: "DRAFT" | "TERBIT") => {
    const ok = await confirm({ title: targetStatus === "TERBIT" ? "Terbitkan STP Lini 1?" : "Simpan sebagai Draf STP?", description: targetStatus === "TERBIT" ? "STP akan langsung aktif untuk Koordinator Lini 1." : "Draf dapat diubah nanti.", confirmLabel: targetStatus === "TERBIT" ? "Ya, Terbitkan" : "Ya, Simpan Draf" });
    if (!ok) return;

    if (selectedComponents.length === 0) return;
    setPublishing(true);
    setError(null);
    try {
      const scheduleSummary =
        "Jadwal: " +
        dailySchedule.map((d) => `${d.day} ${d.totalQty} pcs`).join(", ");

      const res = await fetch("/api/operasional/stp-lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekStartDate: weekStart,
          weekEndDate: weekEnd,
          status: targetStatus,
          notes,
          scheduleSummary,
          items: selectedComponents.map((c) => ({
            componentSku: c.componentSku,
            componentName: c.componentName,
            operatorStage: c.operatorStage,
            targetQty: c.targetQty,
            pointsPerPcs: c.pointsPerPcs,
            wagePerPcs: c.wagePerPcs,
          })),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menerbitkan STP Lini 1.");
      setWizardOpen(false);
      setStep(1);
      setNotes("");
      setNotice(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan STP.");
    } finally {
      setPublishing(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: string) => {
    const ok = await confirm({ title: "Ubah status STP Lini 1?", description: `Status STP akan diubah menjadi ${nextStatus}.`, confirmLabel: "Ya, Ubah Status", tone: nextStatus === "DIBATALKAN" ? "danger" : "default" });
    if (!ok) return;

    try {
      const res = await fetch("/api/operasional/stp-lini-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: nextStatus }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status STP.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status.");
    }
  };

  // Exact Figma columns: ID STP | TANGGAL DIBUAT | JUMLAH SKU | STATUS | AKSI
  const columns: ColumnDef<StpL1Row>[] = [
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
      key: "period",
      header: "TANGGAL DIBUAT",
      render: (r) => (
        <span className="whitespace-nowrap text-xs text-text-secondary">
          {formatDate(r.weekStartDate)}
        </span>
      ),
    },
    {
      key: "skuCount",
      header: "JUMLAH SKU",
      align: "right",
      render: (r) => (
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-text-primary">
          {r.items.length} SKU
        </span>
      ),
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
          <Button
            size="sm"
            variant="secondary"
            onClick={() => openDetailDrawer(r, false)}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Detail
          </Button>
          {r.status === "DRAFT" && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => void handleStatusChange(r.id, "TERBIT")}
            >
              Terbitkan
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
          icon={<Wrench className="h-5 w-5" />}
          title="STP Produksi Lini 1"
          subtitle="Perencanaan komponen mingguan berbasis 4-week WMA dan standar 1 point = 30 x 30 cm."
          actions={
            wizardOpen ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setWizardOpen(false);
                  setStep(1);
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Kembali ke Riwayat STP
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setWizardOpen(true);
                  setStep(1);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Buat STP Lini 1
              </Button>
            )
          }
        />

        {error && (
          <div className="rounded-xl border border-status-danger/40 bg-[#FCE8E7] px-4 py-3 text-sm text-[#8B2320]">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-status-success/40 bg-[#E2F3EC] px-4 py-3 text-sm text-[#155339]">
            {notice}
          </div>
        )}

        {!wizardOpen ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <KpiCard
                label="STP Lini 1 Aktif"
                value={stps.filter((s) => s.status !== "SELESAI").length}
                helper={`Total ${stps.length} STP tercatat`}
                emphasis="primary"
                icon={<Wrench className="h-4 w-4" />}
              />
              <KpiCard
                label="QC Pass Rate Historis Lini 1"
                value={qcPassRatePct}
                formatter={(v) => `${Math.round(v)}%`}
                helper="Koreksi otomatis rekomendasi produksi"
              />
              <KpiCard
                label="Rekomendasi Komponen Minggu Ini"
                value={components.reduce((s, c) => s + c.recommendedQty, 0)}
                helper={`${components.length} SKU komponen (4-week WMA)`}
              />
            </div>

            {/* Figma 639:9427 2-Column Split Layout */}
            <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left 8 cols: Riwayat STP Lini 1 Card */}
              <div className="min-w-0 space-y-4 lg:col-span-8">
                <div className="rounded-xl border border-border bg-surface p-4 shadow-card space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-text-primary">
                      Riwayat STP Lini 1
                    </h2>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: "ALL", label: "Semua Status" },
                          { id: "AKTIF", label: "Berjalan" },
                          { id: "SELESAI", label: "Selesai" },
                        ] as const
                      ).map((pill) => (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => setStatusFilter(pill.id)}
                          className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                            statusFilter === pill.id
                              ? "border-brand-dark bg-brand-dark text-white"
                              : "border-border bg-canvas text-text-primary hover:bg-subtle"
                          }`}
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="relative w-full sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                    <input
                      type="search"
                      value={searchHistory}
                      onChange={(e) => setSearchHistory(e.target.value)}
                      placeholder="Cari ID STP atau catatan..."
                      className="h-10 w-full rounded-md border border-border-input bg-surface pl-9 pr-3 text-[15px] sm:text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none"
                    />
                  </div>
                </div>

                <DataTable
                  data={filteredStps}
                  columns={columns}
                  keyExtractor={(r) => r.id}
                  onRowClick={(r) => openDetailDrawer(r, false)}
                  emptyTitle={loading ? "Memuat STP Lini 1..." : "Belum ada STP Lini 1"}
                  emptyDescription="Buat STP mingguan baru menggunakan wizard 6 tahap."
                  emptyAction={
                    <Button size="sm" onClick={() => setWizardOpen(true)}>
                      Buat STP Lini 1
                    </Button>
                  }
                />
              </div>

              {/* Right 4 cols: Active STP SKU Preview Card + Full-width BUAT STP CTA */}
              <aside className="min-w-0 lg:col-span-4">
                <div className="flex flex-col rounded-xl border border-border bg-surface p-5 shadow-card space-y-4">
                  <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                        STP Aktif Minggu Ini
                      </div>
                      <h2 className="mt-0.5 font-mono text-base font-semibold text-text-primary">
                        {activePreviewStp?.stpCode ?? "Belum ada STP"}
                      </h2>
                    </div>
                    {activePreviewStp && (
                      <StatusBadge status={activePreviewStp.status} showDot />
                    )}
                  </div>

                  {activePreviewStp ? (
                    <>
                      <div className="text-xs text-text-secondary">
                        {formatDate(activePreviewStp.weekStartDate)} s.d.{" "}
                        {formatDate(activePreviewStp.weekEndDate)} ·{" "}
                        <strong className="text-text-primary">
                          {formatNumber(activePreviewStp.totalPoints, 1)} pt
                        </strong>
                      </div>
                      <div className="divide-y divide-border/80 rounded-lg border border-border">
                        {activePreviewStp.items.map((it) => {
                          const isDone = it.completedQty >= it.targetQty;
                          return (
                            <div
                              key={it.id}
                              className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-mono font-semibold text-text-primary">
                                  {it.componentSku}
                                </div>
                                <div className="truncate text-text-secondary">
                                  {it.componentName} ({it.completedQty}/{it.targetQty})
                                </div>
                              </div>
                              <StatusBadge
                                status={isDone ? "SELESAI" : "BERJALAN"}
                                label={isDone ? "Selesai" : "Belum"}
                                tone={isDone ? "success" : "warning"}
                              />
                            </div>
                          );
                        })}
                      </div>

                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        onClick={() => openDetailDrawer(activePreviewStp, false)}
                      >
                        Lihat STP & Revisi
                      </Button>
                    </>
                  ) : (
                    <p className="text-xs text-text-secondary">
                      Belum ada STP aktif. Klik tombol di bawah untuk memulai wizard 6 tahap.
                    </p>
                  )}

                  <div className="border-t border-border pt-3">
                    <Button
                      variant="primary"
                      size="lg"
                      className="w-full font-semibold tracking-wide"
                      onClick={() => {
                        setWizardOpen(true);
                        setStep(1);
                      }}
                    >
                      BUAT STP
                    </Button>
                  </div>
                </div>
              </aside>
            </div>
          </>
        ) : (
          <div className="min-w-0 max-w-full space-y-5">
            {/* Figma 687:3181 Dark Teal Pill Stepper Bar */}
            <div className="min-w-0 max-w-full overflow-x-auto">
              <ol className="inline-flex min-w-full items-center justify-between gap-1 rounded-full bg-brand-dark p-1.5 shadow-card">
                {WIZARD_STEPS.map((s) => {
                  const isCurrent = step === s.id;
                  const isDone = step > s.id;
                  return (
                    <li key={s.id} className="shrink-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setStep(s.id)}
                        className={`flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
                          isCurrent
                            ? "bg-surface text-brand-dark font-semibold shadow-card"
                            : isDone
                            ? "bg-[#243F44] text-white"
                            : "text-[#D4E1E3] hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            isCurrent
                              ? "bg-brand-dark text-white"
                              : isDone
                              ? "bg-status-success text-white"
                              : "bg-white/15 text-white"
                          }`}
                        >
                          {isDone ? <Check className="h-3 w-3" /> : s.id}
                        </span>
                        <span>{s.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Step Content */}
            <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface p-5 shadow-card">
              {step === 1 && (
                <div className="min-w-0 space-y-4">
                  <div>
                    <h2 className="text-base font-semibold text-text-primary">
                      Tahap 1: Stok dan Penjualan (4-Week WMA + QC Pass Rate)
                    </h2>
                    <p className="text-xs text-text-secondary">
                      PD = 40% M1 + 30% M2 + 20% M3 + 10% M4 · RP = MAX(0, PD + PP + SP - ST - PS) / QC Pass Rate ({qcPassRatePct}%).
                    </p>
                  </div>
                  <div className="w-full max-w-full overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border bg-subtle/60 text-xs text-text-secondary">
                        <tr>
                          <th className="whitespace-nowrap px-3.5 py-2.5 font-semibold">SKU Komponen</th>
                          <th className="whitespace-nowrap px-3.5 py-2.5 font-semibold">Nama Komponen</th>
                          <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">WMA (PD)</th>
                          <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Order (PP)</th>
                          <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Stok L1 (ST)</th>
                          <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Berjalan (PS)</th>
                          <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Rekomendasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/80">
                        {components.map((c) => (
                          <tr key={c.componentSku}>
                            <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-xs font-semibold">
                              {c.componentSku}
                            </td>
                            <td className="px-3.5 py-2.5 font-medium text-text-primary">
                              {c.componentName}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5 text-right tabular-nums text-text-secondary">
                              {c.predictedDemand} pcs
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5 text-right tabular-nums">
                              {c.unfulfilledDemand} pcs
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5 text-right tabular-nums">
                              {c.stockReady} pcs
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5 text-right tabular-nums text-text-secondary">
                              {c.inProgressQty} pcs
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold tabular-nums text-action-primary">
                              {c.recommendedQty} pcs
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <h2 className="text-base font-semibold text-text-primary">
                        Tahap 2: Draf Target STP Lini 1
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Tentukan periode minggu kerja dan sesuaikan jumlah target tiap komponen.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3 min-w-0 max-w-full">
                      <Input
                        label="Mulai (Senin)"
                        type="date"
                        value={weekStart}
                        onChange={(e) => setWeekStart(e.target.value)}
                      />
                      <Input
                        label="Selesai (Jumat)"
                        type="date"
                        value={weekEnd}
                        onChange={(e) => setWeekEnd(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="w-full max-w-full overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border bg-subtle/60 text-xs text-text-secondary">
                        <tr>
                          <th className="whitespace-nowrap px-3.5 py-2.5 font-semibold">Komponen</th>
                          <th className="whitespace-nowrap px-3.5 py-2.5 font-semibold">Tahap Operator</th>
                          <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Poin/pcs</th>
                          <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Target Qty</th>
                          <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Total Poin</th>
                          <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Estimasi Upah</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/80">
                        {components.map((c) => {
                          const qty = draftQty[c.componentSku] ?? 0;
                          return (
                            <tr key={c.componentSku}>
                              <td className="px-3.5 py-2.5">
                                <div className="font-mono text-xs font-semibold text-text-primary">
                                  {c.componentSku}
                                </div>
                                <div className="text-xs text-text-secondary">
                                  {c.componentName}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-xs text-text-secondary">
                                Tahap {c.operatorStage}
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right tabular-nums">
                                {formatNumber(c.pointsPerPcs, 2)} pt
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  value={qty}
                                  onChange={(e) =>
                                    setDraftQty((prev) => ({
                                      ...prev,
                                      [c.componentSku]: Math.max(
                                        0,
                                        Number(e.target.value) || 0
                                      ),
                                    }))
                                  }
                                  className="h-9 w-24 rounded-md border border-border-input bg-surface px-2.5 text-right text-sm font-semibold tabular-nums text-text-primary focus:border-action-primary focus:outline-none"
                                />
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-medium tabular-nums">
                                {formatNumber(qty * c.pointsPerPcs, 1)} pt
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right tabular-nums text-text-secondary">
                                {formatRupiah(qty * c.wagePerPcs)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-subtle/60 px-4 py-3 text-sm">
                    <span>
                      Total target: <strong>{totalDraftQty} pcs</strong> ({selectedComponents.length} SKU)
                    </span>
                    <span>
                      Total kebutuhan: <strong>{formatNumber(totalDraftPoints, 1)} point</strong> · Estimasi upah:{" "}
                      <strong>{formatRupiah(totalDraftWage)}</strong>
                    </span>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-text-primary">
                        Cek Ketersediaan Bahan Baku (1 pt = 30 x 30 cm)
                      </h2>
                      <p className="text-xs text-text-secondary">
                        6 bahan inti (BB-MDF-H-06, BB-MDF-H-03, BB-KACA-05, BB-LEM, BB-AMPLAS, BB-CAT-HT).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setShowMatrixDetail((v) => !v)}
                      >
                        {showMatrixDetail ? "Ringkas Matriks" : "Lihat Detail"}
                      </Button>
                      {hasMaterialShortage ? (
                        <StatusBadge status="MENDESAK" label="Ada Kekurangan" tone="danger" showDot />
                      ) : (
                        <StatusBadge status="LOLOS" label="Semua 6 Bahan Cukup" tone="success" showDot />
                      )}
                    </div>
                  </div>

                  {/* 6-col compact status summary strip */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                    {materialValidation.map((m) => (
                      <div
                        key={m.sku}
                        className="rounded-lg border border-border bg-canvas/50 p-3 text-xs"
                      >
                        <div className="font-mono font-semibold text-text-primary">
                          {m.shortLabel}
                        </div>
                        <div className="mt-1 tabular-nums text-text-secondary">
                          Butuh {formatNumber(m.neededPoints, 1)} pt
                        </div>
                        <div
                          className={`mt-1 font-semibold tabular-nums ${
                            m.sufficient ? "text-status-success" : "text-status-danger"
                          }`}
                        >
                          {m.sufficient ? "Cukup" : `Kurang ${Math.abs(m.diffPoints)} pt`}
                        </div>
                      </div>
                    ))}
                  </div>

                  {showMatrixDetail && (
                    <div className="w-full max-w-full overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-border bg-subtle/60 text-xs text-text-secondary">
                          <tr>
                            <th className="whitespace-nowrap px-3.5 py-2.5 font-semibold">SKU & Bahan</th>
                            <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Konversi</th>
                            <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Dibutuhkan</th>
                            <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Tersedia</th>
                            <th className="whitespace-nowrap px-3.5 py-2.5 text-right font-semibold">Selisih</th>
                            <th className="whitespace-nowrap px-3.5 py-2.5 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/80">
                          {materialValidation.map((m) => (
                            <tr key={m.sku}>
                              <td className="px-3.5 py-2.5">
                                <div className="font-mono text-xs font-semibold text-text-primary">
                                  {m.sku}
                                </div>
                                <div className="text-xs text-text-secondary">{m.name}</div>
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right text-xs tabular-nums text-text-secondary">
                                {m.pointsPerUnit} pt / {m.unit}
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-medium tabular-nums">
                                {formatNumber(m.neededPoints, 1)} pt
                                <div className="text-xs text-text-secondary">
                                  ({m.neededUnits} {m.unit})
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-medium tabular-nums">
                                {formatNumber(m.availablePoints, 1)} pt
                                <div className="text-xs text-text-secondary">
                                  ({m.stockUnit} {m.unit})
                                </div>
                              </td>
                              <td
                                className={`whitespace-nowrap px-3.5 py-2.5 text-right font-semibold tabular-nums ${
                                  m.sufficient ? "text-status-success" : "text-status-danger"
                                }`}
                              >
                                {m.diffPoints >= 0 ? "+" : ""}
                                {formatNumber(m.diffPoints, 1)} pt
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2.5">
                                <StatusBadge
                                  status={m.sufficient ? "LOLOS" : "REJECT"}
                                  label={m.sufficient ? "Cukup" : "Kurang"}
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {hasMaterialShortage && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DFB984] bg-[#FBF0DF] px-4 py-3 text-xs text-[#784812]">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          Terdapat {shortageMaterials.length} bahan dengan selisih negatif. Kirim pengajuan pengadaan langsung atau kurangi target di Tahap 2.
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="accent"
                        loading={requestingProc}
                        onClick={() => void handleRequestShortageProcurement()}
                      >
                        <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                        Ajukan Pengadaan Bahan Kurang
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {step === 4 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-base font-semibold text-text-primary">
                      Tahap 4: Cek Kapasitas 4 Operator Borongan
                    </h2>
                    <p className="text-xs text-text-secondary">
                      Batas kapasitas standar 2.100 menit efektif per tahap per minggu (5 hari x 7 jam).
                    </p>
                  </div>

                  <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
                    {capacityByStage.map((st) => (
                      <div
                        key={st.stage}
                        className="min-w-0 rounded-lg border border-border bg-canvas/50 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-text-primary">
                            {st.label}
                          </span>
                          <StatusBadge
                            status={st.overCapacity ? "MENDESAK" : "LOLOS"}
                            label={st.overCapacity ? "Melebihi Kapasitas" : "Aman"}
                          />
                        </div>
                        <div className="mt-3 flex items-center justify-between text-xs text-text-secondary">
                          <span>Beban: {st.totalQty} pcs ({st.totalMinutes} / 2.100 mnt)</span>
                          <span className="font-semibold tabular-nums text-text-primary">
                            {st.utilization}%
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-subtle">
                          <div
                            className={`h-full transition-all ${
                              st.overCapacity ? "bg-status-danger" : "bg-action-primary"
                            }`}
                            style={{ width: `${Math.min(100, st.utilization)}%` }}
                          />
                        </div>
                        <div className="mt-2.5 text-xs text-text-secondary">
                          Estimasi upah borongan tahap ini:{" "}
                          <strong className="text-text-primary">
                            {formatRupiah(st.totalWage)}
                          </strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 5 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-base font-semibold text-text-primary">
                      Tahap 5: Jadwal Harian Senin sampai Jumat
                    </h2>
                    <p className="text-xs text-text-secondary">
                      Target mingguan dibagi merata dan disimpan bersama STP untuk dipantau Koordinator Lini 1.
                    </p>
                  </div>

                  <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {dailySchedule.map((day) => (
                      <div
                        key={day.day}
                        className="min-w-0 rounded-lg border border-border bg-canvas/50 p-3.5"
                      >
                        <div className="flex items-center justify-between border-b border-border pb-2">
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-brand-dark">
                            <Calendar className="h-3.5 w-3.5 text-action-primary" />
                            {day.day}
                          </span>
                          <span className="text-xs font-semibold tabular-nums text-action-primary">
                            {day.totalQty} pcs
                          </span>
                        </div>
                        <ul className="mt-2.5 space-y-1.5 text-xs">
                          {day.tasks.map((t) => (
                            <li
                              key={t.componentSku}
                              className="flex items-center justify-between gap-1 text-text-secondary"
                            >
                              <span className="truncate font-mono text-text-primary">
                                {t.componentSku}
                              </span>
                              <span className="shrink-0 tabular-nums">
                                {t.qty} pcs
                              </span>
                            </li>
                          ))}
                        </ul>
                        <div className="mt-3 border-t border-border pt-2 text-xs text-text-secondary">
                          Beban: <strong className="text-text-primary">{day.totalPoints} pt</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 6 && (
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 text-status-success" />
                    <div>
                      <h2 className="text-base font-semibold text-text-primary">
                        Tahap 6: Konfirmasi & Terbitkan STP Lini 1
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Setelah diterbitkan, STP langsung muncul di workspace Koordinator Lini 1.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 rounded-lg border border-border bg-canvas/60 p-4 text-sm">
                    <div className="min-w-0">
                      <div className="text-xs text-text-secondary">Periode</div>
                      <div className="mt-0.5 font-semibold text-text-primary">
                        {formatDate(weekStart)} s.d. {formatDate(weekEnd)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-text-secondary">Total Target</div>
                      <div className="mt-0.5 font-semibold tabular-nums text-text-primary">
                        {totalDraftQty} pcs ({selectedComponents.length} SKU)
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-text-secondary">Total Poin Bahan</div>
                      <div className="mt-0.5 font-semibold tabular-nums text-text-primary">
                        {formatNumber(totalDraftPoints, 1)} pt
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-text-secondary">Estimasi Upah</div>
                      <div className="mt-0.5 font-semibold tabular-nums text-text-primary">
                        {formatRupiah(totalDraftWage)}
                      </div>
                    </div>
                  </div>

                  <Textarea
                    label="Catatan untuk Koordinator Lini 1 (Opsional)"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contoh: Prioritaskan Frame EFRA 29 cm untuk batch Senin-Selasa."
                  />
                </div>
              )}

              {/* Bottom KEMBALI / LANJUTKAN bar */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <Button
                  variant="secondary"
                  size="md"
                  disabled={step === 1}
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  KEMBALI
                </Button>

                {step < 6 ? (
                  <Button
                    variant="primary"
                    size="md"
                    disabled={step === 2 && selectedComponents.length === 0}
                    onClick={() => setStep((s) => Math.min(6, s + 1))}
                  >
                    LANJUTKAN
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="md"
                      loading={publishing}
                      onClick={() => void handlePublish("DRAFT")}
                    >
                      SIMPAN DRAF
                    </Button>
                    <Button
                      variant="primary"
                      size="md"
                      loading={publishing}
                      onClick={() => void handlePublish("TERBIT")}
                    >
                      TERBITKAN STP
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Detail & Revisi STP Lini 1 Drawer */}
        <SlideDrawer
          open={Boolean(detailStp)}
          onClose={() => {
            setDetailStp(null);
            setRevising(false);
          }}
          side="right"
          ariaLabel="Detail dan Revisi STP Lini 1"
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
                    {formatDate(detailStp.weekStartDate)} s.d. {formatDate(detailStp.weekEndDate)} ·{" "}
                    {formatNumber(detailStp.totalPoints, 1)} pt
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDetailStp(null);
                    setRevising(false);
                  }}
                  aria-label="Tutup panel"
                  className="rounded-sm p-1 text-text-secondary hover:bg-subtle"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    {revising ? "Mode Revisi Target Komponen" : "Rincian Target Komponen"}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setRevising((v) => !v)}
                  >
                    {revising ? "Batal Revisi" : "Revisi Target"}
                  </Button>
                </div>

                <div className="divide-y divide-border rounded-lg border border-border">
                  {detailStp.items.map((it) => (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-3 p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-text-primary">
                          {it.componentSku}
                        </div>
                        <div className="text-text-secondary">
                          {it.componentName} · Tahap {it.operatorStage} · {it.pointsPerPcs} pt/pcs
                        </div>
                      </div>
                      {revising ? (
                        <input
                          type="number"
                          min={1}
                          value={reviseQtys[it.id] ?? it.targetQty}
                          onChange={(e) =>
                            setReviseQtys((prev) => ({
                              ...prev,
                              [it.id]: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          className="h-9 w-20 rounded-md border border-border-input bg-surface px-2 text-right font-semibold tabular-nums"
                        />
                      ) : (
                        <div className="text-right tabular-nums">
                          <div className="font-semibold text-text-primary">
                            {it.completedQty} / {it.targetQty} pcs
                          </div>
                          <StatusBadge status={it.qcStatus} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {revising ? (
                  <Textarea
                    label="Catatan Revisi & Jadwal"
                    value={reviseNotes}
                    onChange={(e) => setReviseNotes(e.target.value)}
                    placeholder="Jelaskan alasan revisi target STP..."
                  />
                ) : (
                  detailStp.notes && (
                    <div className="rounded-lg border border-border bg-canvas/60 p-3.5 text-xs text-text-secondary">
                      <div className="font-semibold text-text-primary">Catatan & Jadwal</div>
                      <p className="mt-1">{detailStp.notes}</p>
                    </div>
                  )
                )}
              </div>

              {revising && (
                <div className="flex justify-end gap-2 border-t border-border bg-canvas/60 px-5 py-3">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setRevising(false)}
                  >
                    Batal
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    loading={savingRevise}
                    onClick={() => void handleSaveRevise()}
                  >
                    Simpan Revisi STP
                  </Button>
                </div>
              )}
            </div>
          )}
        </SlideDrawer>
      </PageTransition>
    </AppShell>
  );
}
