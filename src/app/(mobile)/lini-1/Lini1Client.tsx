"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  AlertTriangle,
  ClipboardCheck,
  Package,
  Users,
  Plus,
  RefreshCw,
  Calendar,
  Wrench,
  Send,
  PackageCheck,
  FileText,
  History,
} from "lucide-react";
import { MobileShell } from "@/components/layout";
import {
  Button,
  Input,
  Select,
  Textarea,
  StatusBadge,
  Tabs,
  Modal,
  EmptyState,
  AnimatedNumber,
  STUDIO_EASE,
} from "@/components/ui";
import type { SessionUser } from "@/lib/auth";
import { cn, formatDate, formatDateTime, formatNumber } from "@/lib/utils";

type Lini1Tab = "dashboard" | "stp" | "qc" | "stok" | "lainnya";
type Lini1MoreSub = "produk" | "po" | "persediaan" | "absensi" | "aktivitas" | "arsip";

const DAYS = ["SENIN", "SELASA", "RABU", "KAMIS", "JUMAT"] as const;
const STAGE_LABELS: Record<number, { title: string; role: string }> = {
  1: { title: "Tahap 1 · Frame Jam & Plate", role: "Operator 1 (Potong)" },
  2: { title: "Tahap 2 · Frame Cermin & Kaca", role: "Operator 2 (Cermin)" },
  3: { title: "Tahap 3 · Amplas & Lem", role: "Operator 3 (Amplas)" },
  4: { title: "Tahap 4 · Finishing & Cat", role: "Operator 4 (Cat)" },
};

interface StpL1Item {
  id: string;
  stpId: string;
  componentSku: string;
  componentName: string;
  operatorStage: number;
  targetQty: number;
  completedQty: number;
  defectQty: number;
  qcPassedQty: number;
  stockSynced: boolean;
  pointsPerPcs: number;
  qcStatus: string;
}

interface DailyLog {
  id: string;
  logDate: string;
  dayOfWeek: string;
  operatorName: string;
  operatorStage: number;
  qtyDone: number;
  qtyDefect: number;
  pointsUsed: number;
  notes: string | null;
  stp?: { stpCode: string };
  stpItem?: { componentSku: string; componentName: string };
}

interface StpL1 {
  id: string;
  stpCode: string;
  weekStartDate: string;
  weekEndDate: string;
  status: string;
  totalPoints: number;
  notes: string | null;
  items: StpL1Item[];
  dailyLogs: DailyLog[];
}

interface MaterialItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  stock: number;
  minStock: number;
  pointsPerUnit: number;
  supplierName: string | null;
}

interface ProcurementItem {
  id: string;
  requestCode: string;
  qtyRequested: number;
  urgency: string;
  status: string;
  reason: string | null;
  createdAt: string;
  material: { sku: string; name: string; unit: string };
}

interface PoL1Row {
  id: string;
  poCode: string;
  supplierName: string;
  status: string;
  receivedDate: string | null;
  procurement: {
    qtyRequested: number;
    material: { id: string; sku: string; name: string; unit: string };
  } | null;
}

interface ProductRef {
  id: string;
  sku: string;
  name: string;
  category: string;
  type: string;
  size: string | null;
  color: string | null;
  bomItems: {
    componentSku: string;
    componentName: string;
    stage: number;
    pointsRequired: number;
  }[];
}

interface InventoryReportRow {
  id: string;
  reportCode: string;
  reporterName: string;
  status: string;
  notes: string | null;
  createdAt: string;
}

interface ActivityLogRow {
  id: string;
  actorName: string;
  action: string;
  targetCode: string | null;
  details: string | null;
  createdAt: string;
}

interface EmployeeItem {
  id: string;
  empCode: string;
  name: string;
  position: string;
  todayAttendance: {
    id: string;
    status: string;
  } | null;
}

interface Lini1Payload {
  activeStp: StpL1 | null;
  stps: StpL1[];
  materials: MaterialItem[];
  procurements: ProcurementItem[];
  purchaseOrders: PoL1Row[];
  products: ProductRef[];
  inventoryReports: InventoryReportRow[];
  activityLogs: ActivityLogRow[];
  employees: EmployeeItem[];
  recentLogs: DailyLog[];
  kpis: {
    totalTarget: number;
    totalCompleted: number;
    totalDefect: number;
    qcLolosQty: number;
    reworkCount: number;
    lowStockCount: number;
    presentCount: number;
    totalEmployees: number;
    totalPoints: number;
  };
}

export function Lini1Client({ user }: { user: SessionUser | null }) {
  const [tab, setTab] = React.useState<Lini1Tab>("dashboard");
  const [moreSub, setMoreSub] = React.useState<Lini1MoreSub>("produk");
  const [data, setData] = React.useState<Lini1Payload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const [selectedDay, setSelectedDay] = React.useState<(typeof DAYS)[number]>("SENIN");

  // Modal: Daily Production Log
  const [logModalOpen, setLogModalOpen] = React.useState(false);
  const [logItemId, setLogItemId] = React.useState("");
  const [logEmployeeId, setLogEmployeeId] = React.useState("");
  const [logQtyDone, setLogQtyDone] = React.useState("5");
  const [logQtyDefect, setLogQtyDefect] = React.useState("0");
  const [logNotes, setLogNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  // Modal: Partial QC Lini 1
  const [qcModalItem, setQcModalItem] = React.useState<StpL1Item | null>(null);
  const [qcLolos, setQcLolos] = React.useState("0");
  const [qcRework, setQcRework] = React.useState("0");
  const [qcGagal, setQcGagal] = React.useState("0");

  // Modal: Procurement Request
  const [procModalOpen, setProcModalOpen] = React.useState(false);
  const [procMaterialId, setProcMaterialId] = React.useState("");
  const [procQty, setProcQty] = React.useState("10");
  const [procUrgency, setProcUrgency] = React.useState("NORMAL");
  const [procReason, setProcReason] = React.useState("");

  // Modal: Inventory Report (LS-L1)
  const [stockModalMat, setStockModalMat] = React.useState<MaterialItem | null>(null);
  const [physicalStock, setPhysicalStock] = React.useState("");
  const [stockNotes, setStockNotes] = React.useState("");

  // Modal: Receive PO L1
  const [poModal, setPoModal] = React.useState<PoL1Row | null>(null);
  const [poGoodQty, setPoGoodQty] = React.useState("0");
  const [poDamagedQty, setPoDamagedQty] = React.useState("0");
  const [poDamageNotes, setPoDamageNotes] = React.useState("");

  const fetchData = React.useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/produksi/lini-1", { cache: "no-store" });
      const json = (await res.json()) as Lini1Payload & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat data Lini 1.");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 4000);
  };

  const openLogModal = (item?: StpL1Item) => {
    const firstItem = item ?? data?.activeStp?.items[0];
    setLogItemId(firstItem?.id ?? "");
    const stageIdx = (firstItem?.operatorStage ?? 1) - 1;
    const emp = data?.employees[stageIdx] ?? data?.employees[0];
    setLogEmployeeId(emp?.id ?? "");
    const rem = firstItem ? Math.max(1, firstItem.targetQty - firstItem.completedQty) : 5;
    setLogQtyDone(String(Math.min(5, rem)));
    setLogQtyDefect("0");
    setLogNotes("");
    setLogModalOpen(true);
  };

  const handleSubmitLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.activeStp || !logItemId) return;
    setSubmitting(true);
    setError(null);
    try {
      const selectedEmp = data.employees.find((emp) => emp.id === logEmployeeId);
      const res = await fetch("/api/produksi/lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "log_daily",
          stpId: data.activeStp.id,
          stpItemId: logItemId,
          dayOfWeek: selectedDay,
          employeeId: selectedEmp?.id ?? null,
          operatorName: selectedEmp?.name ?? "Operator Lini 1",
          qtyDone: Number(logQtyDone),
          qtyDefect: Number(logQtyDefect),
          notes: logNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menyimpan laporan harian.");
      setLogModalOpen(false);
      showNotice("Laporan produksi harian tersimpan & pemakaian bahan baku terpotong.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan laporan.");
    } finally {
      setSubmitting(false);
    }
  };

  const openQcModal = (item: StpL1Item) => {
    setQcModalItem(item);
    setQcLolos(String(item.qcPassedQty || item.completedQty));
    setQcRework(String(item.defectQty || 0));
    setQcGagal("0");
  };

  const handleSubmitQc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qcModalItem) return;
    setSubmitting(true);
    setError(null);
    try {
      const lolosNum = Math.max(0, Number(qcLolos));
      const reworkNum = Math.max(0, Number(qcRework));
      const gagalNum = Math.max(0, Number(qcGagal));
      const qcStatus =
        reworkNum > 0
          ? "REWORK"
          : gagalNum > 0 && lolosNum === 0
            ? "REJECT"
            : "LOLOS";

      const res = await fetch("/api/produksi/lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "qc_update",
          stpItemId: qcModalItem.id,
          qcStatus,
          qtyLolos: lolosNum,
          qtyRework: reworkNum,
          qtyGagal: gagalNum,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memperbarui QC.");
      setQcModalItem(null);
      showNotice("Hasil QC tercatat & stok komponen setengah jadi disinkronkan.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui QC.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitProcurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!procMaterialId) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_procurement",
          materialId: procMaterialId,
          qtyRequested: Number(procQty),
          urgency: procUrgency,
          reason: procReason,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengajukan pengadaan.");
      setProcModalOpen(false);
      setProcReason("");
      showNotice("Pengajuan pengadaan bahan dikirim ke Admin Operasional.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim pengajuan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitInventoryReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalMat) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_inventory_report",
          materialId: stockModalMat.id,
          stock: Number(physicalStock),
          notes: stockNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengirim laporan persediaan.");
      setStockModalMat(null);
      setStockNotes("");
      showNotice("Laporan Persediaan Fisik (LS-L1) dikirim ke Admin Operasional untuk verifikasi.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim laporan persediaan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReceivePo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poModal) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "receive_po",
          poId: poModal.id,
          receivedGoodQty: Number(poGoodQty),
          receivedDamagedQty: Number(poDamagedQty),
          damageNotes: poDamageNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencatat penerimaan PO.");
      setPoModal(null);
      showNotice("Penerimaan PO bahan baku Lini 1 tercatat & stok diperbarui.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat penerimaan PO.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAttendance = async (employeeId: string, status: string) => {
    setBusyId(employeeId);
    try {
      const res = await fetch("/api/produksi/lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "record_attendance", employeeId, status }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencatat absensi.");
      showNotice("Absensi harian tim Lini 1 tersimpan.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat absensi.");
    } finally {
      setBusyId(null);
    }
  };

  const activeStp = data?.activeStp ?? null;
  const kpis = data?.kpis;
  const progressPct =
    kpis && kpis.totalTarget > 0
      ? Math.min(100, Math.round((kpis.totalCompleted / kpis.totalTarget) * 100))
      : 0;

  return (
    <MobileShell
      role="KOORDINATOR_LINI_1"
      user={user}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Lini1Tab)}
      title="Produksi Lini 1"
      subtitle={
        activeStp
          ? `${activeStp.stpCode} · 4 Operator (Potong, Cermin, Amplas, Cat)`
          : "Workshop Komponen Lini 1"
      }
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openLogModal()}
            disabled={!activeStp}
            className="hidden lg:inline-flex h-10 items-center gap-1.5 rounded-md bg-action-primary px-4 text-xs font-semibold text-white hover:bg-action-primary-hover disabled:opacity-50 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Catat Hasil Harian
          </button>
          <button
            type="button"
            onClick={() => void fetchData()}
            aria-label="Muat ulang data Lini 1"
            className="inline-flex h-9 w-9 lg:h-10 lg:w-10 items-center justify-center rounded-md border border-white/25 bg-white/10 text-white hover:bg-white/20 lg:border-border-input lg:bg-surface lg:text-text-primary lg:hover:bg-subtle transition-colors"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </button>
        </div>
      }
    >
      {/* 6 Compact KPI Tiles (ZERO rupiah wage info!) */}
      <section
        aria-label="Ringkasan Lini 1"
        className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6 lg:gap-4 min-w-0"
      >
        <div className="min-w-0 rounded-xl border border-border bg-surface p-3.5 sm:p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Target Mingguan</p>
          <p className="mt-1.5 text-xl font-semibold text-text-primary tabular-nums truncate">
            <AnimatedNumber value={kpis?.totalTarget ?? 0} />{" "}
            <span className="text-xs font-normal text-text-secondary">pcs</span>
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-action-primary/40 bg-[#F4F9F9] p-3.5 sm:p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Hasil Tercatat</p>
          <p className="mt-1.5 text-xl font-semibold text-action-primary tabular-nums truncate">
            <AnimatedNumber value={kpis?.totalCompleted ?? 0} />{" "}
            <span className="text-xs font-normal text-text-secondary">pcs</span>
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface p-3.5 sm:p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Lolos QC</p>
          <p className="mt-1.5 text-xl font-semibold text-status-success tabular-nums truncate">
            <AnimatedNumber value={kpis?.qcLolosQty ?? 0} />{" "}
            <span className="text-xs font-normal text-text-secondary">pcs</span>
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface p-3.5 sm:p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Perlu Rework</p>
          <p className="mt-1.5 text-xl font-semibold text-action-accent tabular-nums truncate">
            <AnimatedNumber value={kpis?.reworkCount ?? 0} />{" "}
            <span className="text-xs font-normal text-text-secondary">item</span>
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface p-3.5 sm:p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Poin Bahan STP</p>
          <p className="mt-1.5 text-xl font-semibold text-text-primary tabular-nums truncate">
            <AnimatedNumber value={Math.round(kpis?.totalPoints ?? 0)} />{" "}
            <span className="text-xs font-normal text-text-secondary">pt</span>
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface p-3.5 sm:p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Kehadiran Tim</p>
          <p className="mt-1.5 text-xl font-semibold text-text-primary tabular-nums truncate">
            {kpis?.presentCount ?? 0}/{kpis?.totalEmployees ?? 4}
            <span className="ml-1 text-xs font-normal text-text-secondary">org</span>
          </p>
        </div>
      </section>

      {feedback && (
        <div className="mb-4 rounded-lg border border-[#B0DAC7] bg-[#E2F3EC] px-4 py-2.5 text-xs font-medium text-[#155339]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-lg border border-[#EAB8B5] bg-[#FCEAEA] px-4 py-2.5 text-xs font-medium text-[#8F2623]">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-xl bg-subtle lg:col-span-8" />
          <div className="h-64 animate-pulse rounded-xl bg-subtle lg:col-span-4" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start min-w-0 max-w-full">
          <div className="min-w-0 max-w-full lg:col-span-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: STUDIO_EASE }}
                className="space-y-5"
              >
                {/* ==================== TAB 1: DASHBOARD ==================== */}
                {tab === "dashboard" && (
                  <>
                    {activeStp ? (
                      <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono text-sm font-semibold text-brand-dark">
                              {activeStp.stpCode}
                            </p>
                            <p className="text-xs text-text-secondary">
                              Periode {formatDate(activeStp.weekStartDate)} –{" "}
                              {formatDate(activeStp.weekEndDate)} · {activeStp.totalPoints} poin bahan
                            </p>
                          </div>
                          <StatusBadge status={activeStp.status} showDot />
                        </div>

                        <div className="mt-4">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-text-secondary">Progres STP Mingguan</span>
                            <span className="font-semibold text-text-primary tabular-nums">
                              {progressPct}% ({kpis?.totalCompleted ?? 0}/{kpis?.totalTarget ?? 0} pcs)
                            </span>
                          </div>
                          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${progressPct}%` }}
                              transition={{ duration: 0.5, ease: STUDIO_EASE }}
                              className="h-full rounded-full bg-action-primary"
                            />
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <Button
                            size="md"
                            variant="primary"
                            className="flex-1 sm:flex-none min-h-[44px]"
                            onClick={() => openLogModal()}
                          >
                            <Plus className="h-4 w-4" />
                            Catat Hasil Harian
                          </Button>
                          <Button
                            size="md"
                            variant="secondary"
                            className="min-h-[44px]"
                            onClick={() => setTab("qc")}
                          >
                            Buka Pemeriksaan QC
                          </Button>
                        </div>
                      </section>
                    ) : (
                      <EmptyState
                        icon={<Wrench className="h-5 w-5" />}
                        title="Belum ada STP Lini 1 aktif"
                        description="Tunggu Admin Operasional menerbitkan STP mingguan untuk mulai mencatat produksi."
                      />
                    )}

                    {activeStp && (
                      <section>
                        <div className="mb-3 flex items-center justify-between">
                          <h2 className="text-sm font-semibold text-text-primary">
                            Tugas Komponen Aktif ({activeStp.items.length})
                          </h2>
                          <button
                            type="button"
                            onClick={() => setTab("stp")}
                            className="text-xs font-semibold text-action-primary hover:underline"
                          >
                            Lihat Jadwal 4 Tahap
                          </button>
                        </div>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {activeStp.items.map((item) => {
                            const pct =
                              item.targetQty > 0
                                ? Math.min(100, Math.round((item.completedQty / item.targetQty) * 100))
                                : 0;
                            return (
                              <div
                                key={item.id}
                                className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-text-primary">
                                      {item.componentName}
                                    </p>
                                    <p className="mt-0.5 font-mono text-xs text-text-secondary">
                                      {item.componentSku} · Tahap {item.operatorStage} ·{" "}
                                      {item.pointsPerPcs} pt/pcs
                                    </p>
                                  </div>
                                  <StatusBadge status={item.qcStatus} />
                                </div>
                                <div className="mt-3 flex items-center justify-between gap-3 text-xs">
                                  <div className="flex-1">
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                                      <div
                                        className="h-full rounded-full bg-action-primary"
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </div>
                                  <span className="shrink-0 font-mono text-xs text-text-secondary tabular-nums">
                                    {item.completedQty}/{item.targetQty}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={item.completedQty >= item.targetQty}
                                    onClick={() => openLogModal(item)}
                                    className="min-h-[36px] shrink-0 rounded-md border border-border-input bg-canvas px-3 text-xs font-medium text-text-primary hover:bg-subtle disabled:opacity-50"
                                  >
                                    + Catat
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </>
                )}

                {/* ==================== TAB 2: STP & KALENDER SENIN-JUMAT ==================== */}
                {tab === "stp" && (
                  <>
                    <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                          <Calendar className="h-4 w-4 text-action-primary" />
                          Kalender Kerja Senin – Jumat
                        </div>
                        {activeStp && (
                          <span className="font-mono text-xs text-text-secondary">
                            {activeStp.totalPoints} poin
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-5 gap-1.5 sm:gap-2 min-w-0">
                        {DAYS.map((day) => {
                          const dayLogs =
                            activeStp?.dailyLogs.filter((l) => l.dayOfWeek === day) ?? [];
                          const dayQty = dayLogs.reduce((acc, l) => acc + l.qtyDone, 0);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => setSelectedDay(day)}
                              className={cn(
                                "min-w-0 flex min-h-[60px] flex-col items-center justify-center rounded-lg border px-1 sm:px-2 py-2 text-center transition-colors",
                                selectedDay === day
                                  ? "border-action-primary bg-action-primary text-white"
                                  : "border-border-input bg-canvas text-text-primary hover:bg-subtle"
                              )}
                            >
                              <span className="text-xs font-semibold">{day.slice(0, 3)}</span>
                              <span
                                className={cn(
                                  "mt-0.5 font-mono text-xs truncate max-w-full",
                                  selectedDay === day ? "text-white" : "text-text-secondary"
                                )}
                              >
                                {dayQty}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    {activeStp ? (
                      <section className="space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-semibold text-text-primary">
                            Target 4 Operator Lini 1 · {selectedDay}
                          </h2>
                          <Button size="sm" onClick={() => openLogModal()}>
                            <Plus className="h-3.5 w-3.5" />
                            Input Harian
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          {[1, 2, 3, 4].map((stage) => {
                            const stageItems = activeStp.items.filter(
                              (i) => i.operatorStage === stage
                            );
                            const meta = STAGE_LABELS[stage];
                            return (
                              <div
                                key={stage}
                                className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card"
                              >
                                <div className="mb-3 border-b border-border pb-2.5">
                                  <p className="text-xs font-semibold text-brand-dark">
                                    {meta.title}
                                  </p>
                                  <p className="text-xs text-text-secondary">{meta.role}</p>
                                </div>
                                {stageItems.length > 0 ? (
                                  <div className="space-y-2.5">
                                    {stageItems.map((item) => (
                                      <div
                                        key={item.id}
                                        className="flex items-center justify-between gap-2"
                                      >
                                        <div className="min-w-0">
                                          <p className="truncate text-xs font-medium text-text-primary">
                                            {item.componentName}
                                          </p>
                                          <p className="font-mono text-xs text-text-secondary">
                                            {item.componentSku} · {item.completedQty}/{item.targetQty} pcs
                                          </p>
                                        </div>
                                        <Button
                                          size="sm"
                                          variant="secondary"
                                          disabled={item.completedQty >= item.targetQty}
                                          className="min-h-[38px] shrink-0"
                                          onClick={() => openLogModal(item)}
                                        >
                                          Catat
                                        </Button>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-xs text-text-secondary">
                                    Belum ada target khusus di tahap ini pada STP aktif.
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    ) : (
                      <EmptyState
                        title="Tidak ada STP aktif"
                        description="STP mingguan yang diterbitkan Admin Operasional akan muncul di sini."
                      />
                    )}
                  </>
                )}

                {/* ==================== TAB 3: QC & REWORK (PARSIAL) ==================== */}
                {tab === "qc" && (
                  <section className="space-y-4">
                    <div className="rounded-xl border border-border bg-surface p-4 shadow-card">
                      <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                        <ClipboardCheck className="h-4 w-4 text-action-primary" />
                        Pemeriksaan QC & Rework Lini 1
                      </div>
                      <p className="mt-1 text-xs text-text-secondary">
                        Catat jumlah Lolos, Rework, atau Gagal per komponen. Jumlah Lolos otomatis menambah stok setengah jadi.
                      </p>
                    </div>

                    {activeStp && activeStp.items.length > 0 ? (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {activeStp.items.map((item) => (
                          <div
                            key={item.id}
                            className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-text-primary">
                                  {item.componentName}
                                </p>
                                <p className="font-mono text-xs text-text-secondary">
                                  {item.componentSku} · Tahap {item.operatorStage}
                                </p>
                              </div>
                              <StatusBadge status={item.qcStatus} showDot />
                            </div>

                            <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-canvas px-3 py-2 text-center">
                              <div>
                                <p className="text-xs text-text-secondary">Selesai</p>
                                <p className="font-mono text-xs font-semibold text-text-primary">
                                  {item.completedQty}/{item.targetQty}
                                </p>
                              </div>
                              <div>
                                <p className="text-xs text-text-secondary">Lolos QC</p>
                                <p className="font-mono text-xs font-semibold text-status-success">
                                  {item.qcPassedQty}
                                </p>
                              </div>
                              <div>
                                <p className="text-xs text-text-secondary">Rework/Gagal</p>
                                <p className="font-mono text-xs font-semibold text-action-accent">
                                  {item.defectQty}
                                </p>
                              </div>
                            </div>

                            <Button
                              size="sm"
                              variant="primary"
                              className="mt-3 w-full min-h-[42px]"
                              onClick={() => openQcModal(item)}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Catat Hasil QC Parsial
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        title="Belum ada komponen untuk QC"
                        description="Komponen dari STP mingguan aktif akan muncul di sini."
                      />
                    )}
                  </section>
                )}

                {/* ==================== TAB 4: STOK BAHAN BAKU & PENGADAAN ==================== */}
                {tab === "stok" && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-semibold text-text-primary">
                          Stok Bahan Baku Lini 1
                        </h2>
                        <p className="text-xs text-text-secondary">
                          Konversi standar 1 poin = 30 x 30 cm · Kirim Laporan Persediaan (LS-L1) untuk selisih fisik.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="accent"
                        className="min-h-[40px]"
                        onClick={() => {
                          setProcMaterialId(data?.materials[0]?.id ?? "");
                          setProcModalOpen(true);
                        }}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Ajukan Pengadaan
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {data?.materials.map((mat) => {
                        const isLow = mat.stock <= mat.minStock;
                        const totalPts = Math.round(mat.stock * mat.pointsPerUnit);
                        return (
                          <div
                            key={mat.id}
                            className={cn(
                              "min-w-0 rounded-xl border bg-surface p-4 shadow-card",
                              isLow ? "border-[#E3C29B] bg-[#FBF8F3]" : "border-border"
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-text-primary">
                                  {mat.name}
                                </p>
                                <p className="font-mono text-xs text-text-secondary">
                                  {mat.sku} · {formatNumber(totalPts)} poin
                                </p>
                              </div>
                              {isLow ? (
                                <StatusBadge status="MENDESAK" label="Menipis" />
                              ) : (
                                <StatusBadge status="LOLOS" label="Aman" />
                              )}
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <div className="text-xs text-text-secondary">
                                Stok:{" "}
                                <span className="font-semibold text-text-primary tabular-nums">
                                  {mat.stock} {mat.unit}
                                </span>{" "}
                                (Min {mat.minStock})
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setStockModalMat(mat);
                                  setPhysicalStock(String(mat.stock));
                                  setStockNotes("");
                                }}
                                className="min-h-[36px] rounded-md border border-border-input bg-canvas px-3 text-xs font-medium text-text-primary hover:bg-subtle"
                              >
                                Lapor Fisik
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <section>
                      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                        Riwayat Pengajuan Pengadaan
                      </h3>
                      {data?.procurements && data.procurements.length > 0 ? (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {data.procurements.map((pr) => (
                            <div
                              key={pr.id}
                              className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs font-semibold text-brand-dark">
                                  {pr.requestCode}
                                </span>
                                <StatusBadge status={pr.status} />
                              </div>
                              <p className="mt-1.5 text-sm font-medium text-text-primary">
                                {pr.material.name} ({pr.qtyRequested} {pr.material.unit})
                              </p>
                              <p className="mt-0.5 text-xs text-text-secondary">
                                {pr.reason ?? "Stok menipis"}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <EmptyState
                          icon={<Package className="h-5 w-5" />}
                          title="Belum ada pengajuan pengadaan"
                          description="Ajukan pengadaan bahan baku saat stok mendekati batas minimum."
                        />
                      )}
                    </section>
                  </div>
                )}

                {/* ==================== TAB 5: LAINNYA (PRODUK, PO, LS-L1, ABSENSI, AKTIVITAS, ARSIP) ==================== */}
                {tab === "lainnya" && (
                  <div className="space-y-4">
                    <div className="w-full max-w-full overflow-x-auto pb-0.5">
                      <Tabs
                        layoutId="lini1-more-tabs"
                        activeId={moreSub}
                        onChange={(id) => setMoreSub(id as Lini1MoreSub)}
                        items={[
                          { id: "produk", label: "Produk Referensi" },
                          { id: "po", label: "Penerimaan PO" },
                          { id: "persediaan", label: "Laporan LS-L1" },
                          { id: "absensi", label: "Absensi" },
                          { id: "aktivitas", label: "Riwayat Aktivitas" },
                          { id: "arsip", label: "Arsip STP" },
                        ]}
                      />
                    </div>

                    {moreSub === "produk" && (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {(data?.products ?? []).map((p) => (
                          <div
                            key={p.id}
                            className="rounded-xl border border-border bg-surface p-4 shadow-card"
                          >
                            <p className="font-mono text-xs font-semibold text-brand-dark">
                              {p.sku}
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-text-primary">
                              {p.name}
                            </p>
                            <p className="text-xs text-text-secondary">
                              {p.category} · {p.type}
                              {p.size ? ` · ${p.size}` : ""}
                            </p>
                            {p.bomItems.length > 0 && (
                              <div className="mt-2 border-t border-border pt-2 space-y-1">
                                {p.bomItems.map((b, idx) => (
                                  <p key={idx} className="font-mono text-xs text-text-secondary">
                                    T{b.stage} {b.componentSku} ({b.pointsRequired} pt)
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {moreSub === "po" && (
                      <div className="space-y-3">
                        {data?.purchaseOrders && data.purchaseOrders.length > 0 ? (
                          data.purchaseOrders.map((po) => (
                            <div
                              key={po.id}
                              className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-card sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-brand-dark">
                                    {po.poCode}
                                  </span>
                                  <StatusBadge status={po.status} showDot />
                                </div>
                                <p className="mt-1 text-sm font-semibold text-text-primary">
                                  {po.procurement?.material.name ?? po.supplierName}
                                </p>
                                <p className="text-xs text-text-secondary">
                                  {po.supplierName} ·{" "}
                                  {po.procurement?.qtyRequested ?? 0}{" "}
                                  {po.procurement?.material.unit ?? "unit"}
                                </p>
                              </div>
                              {po.status !== "SELESAI" && po.status !== "DIBATALKAN" && (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={() => {
                                    setPoModal(po);
                                    setPoGoodQty(String(po.procurement?.qtyRequested ?? 0));
                                    setPoDamagedQty("0");
                                    setPoDamageNotes("");
                                  }}
                                >
                                  <PackageCheck className="h-4 w-4" />
                                  Terima PO
                                </Button>
                              )}
                            </div>
                          ))
                        ) : (
                          <EmptyState
                            title="Belum ada PO Lini 1"
                            description="PO bahan baku yang dikirim supplier untuk Lini 1 akan muncul di sini."
                          />
                        )}
                      </div>
                    )}

                    {moreSub === "persediaan" && (
                      <div className="space-y-3">
                        {data?.inventoryReports && data.inventoryReports.length > 0 ? (
                          data.inventoryReports.map((rep) => (
                            <div
                              key={rep.id}
                              className="rounded-xl border border-border bg-surface p-4 shadow-card"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs font-semibold text-brand-dark">
                                  {rep.reportCode}
                                </span>
                                <StatusBadge status={rep.status} showDot />
                              </div>
                              <p className="mt-1.5 text-xs text-text-primary">{rep.notes}</p>
                              <p className="mt-1 text-xs text-text-secondary">
                                {rep.reporterName} · {formatDateTime(rep.createdAt)}
                              </p>
                            </div>
                          ))
                        ) : (
                          <EmptyState
                            icon={<FileText className="h-5 w-5" />}
                            title="Belum ada Laporan Persediaan (LS-L1)"
                            description="Gunakan tombol Lapor Fisik di menu Stok untuk mengirim laporan selisih stok."
                          />
                        )}
                      </div>
                    )}

                    {moreSub === "absensi" && (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {data?.employees.map((emp) => {
                          const currentStatus = emp.todayAttendance?.status ?? "";
                          return (
                            <div
                              key={emp.id}
                              className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-text-primary">
                                    {emp.name}
                                  </p>
                                  <p className="text-xs text-text-secondary">
                                    {emp.position} · {emp.empCode}
                                  </p>
                                </div>
                                {currentStatus ? (
                                  <StatusBadge status={currentStatus} showDot />
                                ) : (
                                  <StatusBadge status="PENDING" label="Belum Absen" />
                                )}
                              </div>
                              <div className="mt-3 grid grid-cols-4 gap-1.5">
                                {(["HADIR", "TERLAMBAT", "IZIN", "SAKIT"] as const).map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    disabled={busyId === emp.id}
                                    onClick={() => void handleAttendance(emp.id, st)}
                                    className={cn(
                                      "min-h-[40px] rounded-md border text-xs font-medium transition-colors",
                                      currentStatus === st
                                        ? "border-action-primary bg-action-primary text-white font-semibold"
                                        : "border-border-input bg-canvas text-text-primary hover:bg-subtle"
                                    )}
                                  >
                                    {st === "TERLAMBAT"
                                      ? "Telat"
                                      : st[0] + st.slice(1).toLowerCase()}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {moreSub === "aktivitas" && (
                      <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
                        {data?.activityLogs && data.activityLogs.length > 0 ? (
                          <div className="divide-y divide-border">
                            {data.activityLogs.map((a) => (
                              <div key={a.id} className="py-3">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-semibold text-text-primary">
                                    {a.action} {a.targetCode ? `· ${a.targetCode}` : ""}
                                  </p>
                                  <span className="text-xs text-text-secondary">
                                    {formatDateTime(a.createdAt)}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs text-text-secondary">
                                  {a.actorName} {a.details ? `— ${a.details}` : ""}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <EmptyState
                            icon={<History className="h-5 w-5" />}
                            title="Belum ada log aktivitas"
                            description="Setiap pencatatan produksi, QC, dan laporan stok akan terekam di sini."
                          />
                        )}
                      </div>
                    )}

                    {moreSub === "arsip" && (
                      <div className="space-y-3">
                        {(data?.stps ?? []).map((stp) => (
                          <div
                            key={stp.id}
                            className="rounded-xl border border-border bg-surface p-4 shadow-card"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-brand-dark">
                                {stp.stpCode}
                              </span>
                              <StatusBadge status={stp.status} showDot />
                            </div>
                            <p className="mt-1 text-xs text-text-secondary">
                              {formatDate(stp.weekStartDate)} – {formatDate(stp.weekEndDate)} ·{" "}
                              {stp.items.length} komponen · {stp.totalPoints} poin
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Right Context Rail */}
          <aside className="hidden lg:block lg:col-span-4 min-w-0 max-w-full space-y-4">
            <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-text-primary">
                  Aktivitas Produksi Terbaru
                </h2>
                <span className="font-mono text-xs text-text-secondary">
                  {data?.recentLogs.length ?? 0} log
                </span>
              </div>
              {data?.recentLogs && data.recentLogs.length > 0 ? (
                <div className="mt-3 divide-y divide-border border-t border-border">
                  {data.recentLogs.slice(0, 5).map((log) => (
                    <div key={log.id} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-text-primary">
                          {log.operatorName}
                        </p>
                        <span className="shrink-0 font-mono text-xs font-semibold text-status-success">
                          +{log.qtyDone} pcs
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-text-secondary">
                        {log.stpItem?.componentName ?? "Komponen"} · {log.dayOfWeek}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-text-secondary">
                  Belum ada catatan produksi harian.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-text-primary">
                  Status Bahan Baku Lini 1
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setProcMaterialId(data?.materials[0]?.id ?? "");
                    setProcModalOpen(true);
                  }}
                  className="text-xs font-semibold text-action-accent hover:underline"
                >
                  + Ajukan PO
                </button>
              </div>
              <div className="mt-3 divide-y divide-border border-t border-border">
                {data?.materials.slice(0, 5).map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-text-primary">{m.name}</p>
                      <p className="font-mono text-xs text-text-secondary">{m.sku}</p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 font-mono font-semibold",
                        m.stock <= m.minStock ? "text-status-danger" : "text-brand-dark"
                      )}
                    >
                      {m.stock} {m.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Modal: Form Laporan Produksi Harian */}
      <Modal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title="Laporan Produksi Harian"
        description={`Catat hasil kerja operator untuk hari ${selectedDay} (tidak melebihi target STP).`}
      >
        <form onSubmit={handleSubmitLog} className="space-y-3">
          <Select
            label="Komponen STP"
            value={logItemId}
            onChange={(e) => setLogItemId(e.target.value)}
            required
          >
            {activeStp?.items.map((it) => (
              <option key={it.id} value={it.id}>
                T{it.operatorStage} · {it.componentSku} — {it.componentName} ({it.completedQty}/
                {it.targetQty})
              </option>
            ))}
          </Select>

          <Select
            label="Operator Pelaksana"
            value={logEmployeeId}
            onChange={(e) => setLogEmployeeId(e.target.value)}
          >
            {(data?.employees ?? []).map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} ({emp.position})
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Jumlah Selesai (pcs)"
              type="number"
              min={0}
              value={logQtyDone}
              onChange={(e) => setLogQtyDone(e.target.value)}
              required
            />
            <Input
              label="Cacat / Rework (pcs)"
              type="number"
              min={0}
              value={logQtyDefect}
              onChange={(e) => setLogQtyDefect(e.target.value)}
            />
          </div>

          <Textarea
            label="Catatan Produksi (opsional)"
            placeholder="Contoh: Selesai potong & amplas halus"
            value={logNotes}
            onChange={(e) => setLogNotes(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setLogModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Simpan Laporan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: QC Parsial */}
      <Modal
        open={Boolean(qcModalItem)}
        onClose={() => setQcModalItem(null)}
        title="Catat Hasil QC Parsial"
        description={
          qcModalItem
            ? `${qcModalItem.componentSku} · Selesai ${qcModalItem.completedQty} pcs`
            : undefined
        }
      >
        <form onSubmit={handleSubmitQc} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Lolos QC"
              type="number"
              min={0}
              max={qcModalItem?.completedQty ?? 999}
              value={qcLolos}
              onChange={(e) => setQcLolos(e.target.value)}
              required
            />
            <Input
              label="Perlu Rework"
              type="number"
              min={0}
              value={qcRework}
              onChange={(e) => setQcRework(e.target.value)}
            />
            <Input
              label="Gagal / Reject"
              type="number"
              min={0}
              value={qcGagal}
              onChange={(e) => setQcGagal(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setQcModalItem(null)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Simpan QC
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Pengajuan Pengadaan */}
      <Modal
        open={procModalOpen}
        onClose={() => setProcModalOpen(false)}
        title="Ajukan Pengadaan Bahan"
        description="Permintaan diteruskan ke Admin Operasional untuk penerbitan PO."
      >
        <form onSubmit={handleSubmitProcurement} className="space-y-3">
          <Select
            label="Bahan Baku"
            value={procMaterialId}
            onChange={(e) => setProcMaterialId(e.target.value)}
            required
          >
            {data?.materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.sku} — {m.name} (Sisa {m.stock} {m.unit})
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Jumlah Diajukan"
              type="number"
              min={1}
              step="0.5"
              value={procQty}
              onChange={(e) => setProcQty(e.target.value)}
              required
            />
            <Select
              label="Prioritas"
              value={procUrgency}
              onChange={(e) => setProcUrgency(e.target.value)}
            >
              <option value="NORMAL">Normal</option>
              <option value="MENDESAK">Mendesak</option>
            </Select>
          </div>

          <Textarea
            label="Alasan Pengajuan"
            placeholder="Contoh: Stok MDF 6mm menipis untuk target minggu depan"
            value={procReason}
            onChange={(e) => setProcReason(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setProcModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="accent" loading={submitting}>
              Kirim Pengajuan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Laporan Persediaan Fisik (LS-L1) */}
      <Modal
        open={Boolean(stockModalMat)}
        onClose={() => setStockModalMat(null)}
        title="Kirim Laporan Persediaan Fisik (LS-L1)"
        description={
          stockModalMat
            ? `${stockModalMat.sku} · Stok sistem: ${stockModalMat.stock} ${stockModalMat.unit}`
            : undefined
        }
      >
        <form onSubmit={handleSubmitInventoryReport} className="space-y-3">
          <Input
            label={`Jumlah Fisik Aktual (${stockModalMat?.unit ?? "unit"})`}
            type="number"
            min={0}
            step="0.5"
            value={physicalStock}
            onChange={(e) => setPhysicalStock(e.target.value)}
            required
          />
          <Textarea
            label="Catatan Pemeriksaan"
            placeholder="Contoh: Selisih karena potongan sisa sudut"
            value={stockNotes}
            onChange={(e) => setStockNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setStockModalMat(null)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Kirim Laporan LS-L1
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Terima PO Lini 1 */}
      <Modal
        open={Boolean(poModal)}
        onClose={() => setPoModal(null)}
        title="Penerimaan PO Bahan Lini 1"
        description={poModal ? `${poModal.poCode} · ${poModal.supplierName}` : undefined}
      >
        <form onSubmit={handleReceivePo} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Jumlah Baik"
              type="number"
              min={0}
              step="0.5"
              value={poGoodQty}
              onChange={(e) => setPoGoodQty(e.target.value)}
              required
            />
            <Input
              label="Jumlah Rusak"
              type="number"
              min={0}
              step="0.5"
              value={poDamagedQty}
              onChange={(e) => setPoDamagedQty(e.target.value)}
            />
          </div>
          <Textarea
            label="Catatan Kondisi (opsional)"
            value={poDamageNotes}
            onChange={(e) => setPoDamageNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPoModal(null)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Konfirmasi Terima
            </Button>
          </div>
        </form>
      </Modal>
    </MobileShell>
  );
}
