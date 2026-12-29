"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Edit3,
  Plus,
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
} from "@/components/ui";
import { formatDate, formatNumber, formatRupiah } from "@/lib/utils";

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
  { id: 1, label: "Stok & Penjualan" },
  { id: 2, label: "Draft STP" },
  { id: 3, label: "Cek 6 Bahan (Point)" },
  { id: 4, label: "Cek Kapasitas" },
  { id: 5, label: "Jadwal Senin-Jumat" },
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
  const [stps, setStps] = React.useState<StpL1Row[]>([]);
  const [materials, setMaterials] = React.useState<MaterialRow[]>([]);
  const [components, setComponents] = React.useState<ComponentRecommendation[]>([]);
  const [operators, setOperators] = React.useState<OperatorRow[]>([]);
  const [qcPassRatePct, setQcPassRatePct] = React.useState(95);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  // Detail & Revisi STP Drawer
  const [detailStp, setDetailStp] = React.useState<StpL1Row | null>(null);
  const [revising, setRevising] = React.useState(false);
  const [reviseQtys, setReviseQtys] = React.useState<Record<string, number>>({});
  const [reviseNotes, setReviseNotes] = React.useState("");
  const [savingRevise, setSavingRevise] = React.useState(false);

  // Wizard state
  const [wizardOpen, setWizardOpen] = React.useState(false);
  const [step, setStep] = React.useState(1);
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

  // Step 3: Full 6-Material Matrix (MDF6 | MDF3 | KACA | LEM | AMPLAS [fixed 1pt/hr/op = 20pt] | CAT)
  const materialValidation = React.useMemo(() => {
    const neededBySku = new Map<string, number>();
    for (const item of selectedComponents) {
      const pts = item.targetQty * item.pointsPerPcs;
      neededBySku.set(
        item.materialSku,
        (neededBySku.get(item.materialSku) ?? 0) + pts
      );
    }

    // Rule from PDF: Amplas fixed 1 point/hari/operator (4 operator x 5 hari = 20 point/minggu)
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

  // Step 4: Capacity check across all 4 operator stages (2,100 mins/week per operator)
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

  // Step 5: Daily Mon-Fri distribution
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

  const columns: ColumnDef<StpL1Row>[] = [
    {
      key: "stpCode",
      header: "Kode STP",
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
      header: "Periode Kerja",
      render: (r) => (
        <span className="whitespace-nowrap text-xs text-text-secondary">
          {formatDate(r.weekStartDate)} s.d. {formatDate(r.weekEndDate)}
        </span>
      ),
    },
    {
      key: "components",
      header: "Progres",
      render: (r) => {
        const target = r.items.reduce((s, i) => s + i.targetQty, 0);
        const done = r.items.reduce((s, i) => s + i.completedQty, 0);
        return (
          <div className="whitespace-nowrap text-sm">
            <span className="font-semibold tabular-nums text-text-primary">
              {done}/{target} pcs
            </span>
          </div>
        );
      },
    },
    {
      key: "totalPoints",
      header: "Poin",
      align: "right",
      render: (r) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatNumber(r.totalPoints, 1)} pt
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} showDot />,
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (r) => (
        <div
          className="flex flex-wrap justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openDetailDrawer(r, true)}
          >
            Revisi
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
          {r.status === "TERBIT" && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleStatusChange(r.id, "BERJALAN")}
            >
              Mulai
            </Button>
          )}
          {r.status === "BERJALAN" && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleStatusChange(r.id, "SELESAI")}
            >
              Selesai
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <AppShell
      role="ADMIN_OPERASIONAL"
      title="STP Produksi Lini 1"
      subtitle="Perencanaan komponen mingguan 4-week WMA, matriks 6 bahan (1 pt = 30 x 30 cm), dan revisi STP."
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
            Kembali ke Daftar STP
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
            Buat STP Mingguan (6 Tahap)
          </Button>
        )
      }
    >
      <PageTransition className="min-w-0 max-w-full space-y-6">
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
                helper="Dipakai untuk koreksi rekomendasi produksi"
              />
              <KpiCard
                label="Rekomendasi Komponen Minggu Ini"
                value={components.reduce((s, c) => s + c.recommendedQty, 0)}
                helper={`${components.length} SKU komponen (4-week WMA)`}
              />
            </div>

            {/* Figma 2-Column Split Layout: Riwayat STP (Left 8 cols) + Active STP Preview Card (Right 4 cols) */}
            <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-8">
                <DataTable
                  data={stps}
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

              <aside className="min-w-0 lg:col-span-4">
                <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4">
                  <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                        Pratinjau STP Aktif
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
                        Periode: {formatDate(activePreviewStp.weekStartDate)} s.d.{" "}
                        {formatDate(activePreviewStp.weekEndDate)} ·{" "}
                        <strong className="text-text-primary">
                          {formatNumber(activePreviewStp.totalPoints, 1)} pt
                        </strong>
                      </div>
                      <div className="divide-y divide-border/80 rounded-lg border border-border">
                        {activePreviewStp.items.slice(0, 6).map((it) => (
                          <div
                            key={it.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-semibold text-text-primary">
                                {it.componentSku}
                              </div>
                              <div className="truncate text-text-secondary">
                                {it.componentName}
                              </div>
                            </div>
                            <span className="shrink-0 font-semibold tabular-nums text-text-primary">
                              {it.completedQty}/{it.targetQty}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="flex-1"
                          onClick={() => openDetailDrawer(activePreviewStp, false)}
                        >
                          Detail STP
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          className="flex-1"
                          onClick={() => openDetailDrawer(activePreviewStp, true)}
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          Revisi Target
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-text-secondary">
                      Buat STP mingguan baru untuk melihat rincian target komponen di sini.
                    </p>
                  )}
                </div>
              </aside>
            </div>
          </>
        ) : (
          <div className="min-w-0 max-w-full space-y-5">
            {/* Stepper Header */}
            <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface p-4 shadow-card">
              <ol className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {WIZARD_STEPS.map((s) => {
                  const isCurrent = step === s.id;
                  const isDone = step > s.id;
                  return (
                    <li key={s.id} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setStep(s.id)}
                        className={`flex w-full items-center gap-2 rounded-md border px-3 py-2.5 text-left text-xs transition-colors ${
                          isCurrent
                            ? "border-action-primary bg-[#E3F0F2] font-semibold text-[#1D4B53]"
                            : isDone
                            ? "border-status-success/40 bg-[#E2F3EC] text-[#155339]"
                            : "border-border bg-canvas/50 text-text-secondary hover:bg-subtle/60"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-sm text-xs font-semibold ${
                            isCurrent
                              ? "bg-action-primary text-white"
                              : isDone
                              ? "bg-status-success text-white"
                              : "bg-subtle text-text-secondary"
                          }`}
                        >
                          {isDone ? <Check className="h-3.5 w-3.5" /> : s.id}
                        </span>
                        <span className="truncate">{s.label}</span>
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-text-primary">
                        Tahap 1: Rekomendasi Produksi (4-Week WMA + QC Pass Rate)
                      </h2>
                      <p className="text-xs text-text-secondary">
                        PD = 40% M1 + 30% M2 + 20% M3 + 10% M4 · RP = MAX(0, PD + PP + SP - ST - PS) / QC Pass Rate ({qcPassRatePct}%).
                      </p>
                    </div>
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
                        Tahap 2: Susun Draft Target STP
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
                        Tahap 3: Matriks 6 Bahan Baku (1 pt = 30 x 30 cm)
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Cek 6 bahan inti (MDF 6mm, MDF 3mm, Kaca 5mm, Lem Fox, Amplas tetap 1 pt/hari/operator, Cat).
                      </p>
                    </div>
                    {hasMaterialShortage ? (
                      <StatusBadge status="MENDESAK" label="Ada Kekurangan Bahan" tone="danger" showDot />
                    ) : (
                      <StatusBadge status="LOLOS" label="Semua 6 Bahan Cukup" tone="success" showDot />
                    )}
                  </div>

                  <div className="w-full max-w-full overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border bg-subtle/60 text-xs text-text-secondary">
                        <tr>
                          <th className="whitespace-nowrap px-3.5 py-2.5 font-semibold">Bahan Inti (6 Matriks)</th>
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
                                {m.sku} · {m.shortLabel}
                              </div>
                              <div className="text-xs text-text-secondary">
                                {m.name}
                              </div>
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
                      Tahap 5: Distribusi Jadwal Harian Senin sampai Jumat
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

              {/* Wizard Navigation Footer */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={step === 1}
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Sebelumnya
                </Button>

                {step < 6 ? (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={step === 2 && selectedComponents.length === 0}
                    onClick={() => setStep((s) => Math.min(6, s + 1))}
                  >
                    Lanjut ke Tahap {step + 1}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={publishing}
                      onClick={() => void handlePublish("DRAFT")}
                    >
                      Simpan Draf
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      loading={publishing}
                      onClick={() => void handlePublish("TERBIT")}
                    >
                      Terbitkan STP Lini 1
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
                    {revising ? "Batal Revisi" : "Ubah Target"}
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
