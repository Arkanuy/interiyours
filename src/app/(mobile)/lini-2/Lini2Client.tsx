"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock,
  CheckCircle2,
  RotateCcw,
  RefreshCw,
  ClipboardList,
  PackageCheck,
  Play,
  ShieldCheck,
  Send,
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
  ChannelTag,
  Tabs,
  Modal,
  EmptyState,
  AnimatedNumber,
  STUDIO_EASE,
} from "@/components/ui";
import type { SessionUser } from "@/lib/auth";
import { cn, formatDate, formatDateTime, formatRupiah } from "@/lib/utils";

type Lini2Tab = "dashboard" | "stp" | "qc" | "stok" | "lainnya";
type Lini2MoreSub = "produk" | "pengadaan" | "persediaan" | "absensi" | "aktivitas" | "riwayat";

interface OrderItemSummary {
  id: string;
  productName: string;
  variantSku: string | null;
  qty: number;
  customNotes: string | null;
}

interface StpL2OrderRow {
  id: string;
  stpL2Id: string;
  orderId: string;
  priority: number;
  assemblyStatus: string;
  targetQty: number;
  assembledQty: number;
  notes: string | null;
  order: {
    id: string;
    orderCode: string;
    customerName: string;
    channel: string;
    status: string;
    notes: string | null;
    items: OrderItemSummary[];
  };
}

interface QcCheckRow {
  id: string;
  stpL2Id: string;
  orderId: string;
  itemSku: string;
  clockTestStartedAt: string | null;
  clockTestPassed: boolean;
  visualCheckPassed: boolean;
  result: string;
  reworkNotes: string | null;
  reworkCount: number;
  checkedBy: string | null;
  checkedAt: string | null;
  order: {
    orderCode: string;
    customerName: string;
    channel: string;
  };
}

interface StpL2Batch {
  id: string;
  stpCode: string;
  productionDate: string;
  batch: string;
  status: string;
  notes: string | null;
  orders: StpL2OrderRow[];
  qcChecks: QcCheckRow[];
}

interface MaterialL2 {
  id: string;
  sku: string;
  name: string;
  unit: string;
  stock: number;
  minStock: number;
  supplierName: string | null;
}

interface PurchaseOrderRow {
  id: string;
  poCode: string;
  supplierName: string;
  totalAmount: number;
  status: string;
  expectedDate: string | null;
  receivedDate: string | null;
  procurement: {
    qtyRequested: number;
    material: { sku: string; name: string; unit: string };
  } | null;
}

interface ProductRef {
  id: string;
  sku: string;
  name: string;
  category: string;
  type: string;
  size: string | null;
  stockReady: number;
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

interface EmployeeL2 {
  id: string;
  empCode: string;
  name: string;
  position: string;
  todayAttendance: { status: string } | null;
}

interface Lini2Payload {
  activeStps: StpL2Batch[];
  historyStps: StpL2Batch[];
  materials: MaterialL2[];
  purchaseOrders: PurchaseOrderRow[];
  products: ProductRef[];
  inventoryReports: InventoryReportRow[];
  activityLogs: ActivityLogRow[];
  employees: EmployeeL2[];
  kpis: {
    activeBatchCount: number;
    totalTargetUnits: number;
    totalAssembledUnits: number;
    qcPassedCount: number;
    qcReworkCount: number;
    qcPendingCount: number;
    presentCount: number;
    totalEmployees: number;
  };
}

function formatCountdown(startedAt: string | null, nowMs: number): {
  label: string;
  done: boolean;
  running: boolean;
} {
  if (!startedAt) return { label: "10:00", done: false, running: false };
  const elapsedSec = Math.floor((nowMs - new Date(startedAt).getTime()) / 1000);
  const remaining = Math.max(0, 600 - elapsedSec);
  const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");
  return { label: `${mins}:${secs}`, done: remaining === 0, running: remaining > 0 };
}

export function Lini2Client({ user }: { user: SessionUser | null }) {
  const [tab, setTab] = React.useState<Lini2Tab>("dashboard");
  const [moreSub, setMoreSub] = React.useState<Lini2MoreSub>("produk");
  const [data, setData] = React.useState<Lini2Payload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [selectedStpId, setSelectedStpId] = React.useState<string>("");
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState<number>(() => Date.now());

  // Assembly Modal
  const [assemblyRow, setAssemblyRow] = React.useState<StpL2OrderRow | null>(null);
  const [assembledQty, setAssembledQty] = React.useState("1");
  const [assemblyNotes, setAssemblyNotes] = React.useState("");

  // QC 10-Minute Modal
  const [qcRow, setQcRow] = React.useState<QcCheckRow | null>(null);
  const [clockPassed, setClockPassed] = React.useState(true);
  const [visualPassed, setVisualPassed] = React.useState(true);
  const [reworkNotes, setReworkNotes] = React.useState("");

  // Receive PO Modal (supports partial GR + damaged qty)
  const [poModal, setPoModal] = React.useState<PurchaseOrderRow | null>(null);
  const [poGoodQty, setPoGoodQty] = React.useState("0");
  const [poDamagedQty, setPoDamagedQty] = React.useState("0");
  const [poDamageNotes, setPoDamageNotes] = React.useState("");

  // Procurement & Inventory Report Modals
  const [procMaterialId, setProcMaterialId] = React.useState("");
  const [procQty, setProcQty] = React.useState("50");
  const [procReason, setProcReason] = React.useState("");
  const [repMatId, setRepMatId] = React.useState("");
  const [repStock, setRepStock] = React.useState("");
  const [repNotes, setRepNotes] = React.useState("");

  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const fetchData = React.useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/produksi/lini-2", { cache: "no-store" });
      const json = (await res.json()) as Lini2Payload & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat data Lini 2.");
      setData(json);
      setSelectedStpId((prev) =>
        prev && json.activeStps.some((s) => s.id === prev)
          ? prev
          : json.activeStps[0]?.id ?? ""
      );
      if (json.materials[0]) {
        setProcMaterialId((cur) => cur || json.materials[0].id);
        setRepMatId((cur) => cur || json.materials[0].id);
      }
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

  const selectedStp =
    data?.activeStps.find((s) => s.id === selectedStpId) ?? data?.activeStps[0] ?? null;

  const handleSaveAssembly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assemblyRow) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/lini-2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "record_assembly",
          stpL2OrderId: assemblyRow.id,
          assembledQty: Number(assembledQty),
          notes: assemblyNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menyimpan hasil perakitan.");
      setAssemblyRow(null);
      showNotice("Hasil perakitan tercatat & stok komponen Lini 1 + Lini 2 terpotong.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan perakitan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartTimer = async (qcId: string) => {
    setBusyId(qcId);
    try {
      const res = await fetch("/api/produksi/lini-2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start_qc_timer", qcCheckId: qcId }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memulai timer QC.");
      showNotice("Timer uji mesin jam 10 menit dimulai.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memulai timer.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitQc = async (result: "LOLOS" | "REWORK") => {
    if (!qcRow) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/lini-2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_qc",
          qcCheckId: qcRow.id,
          result,
          clockTestPassed: result === "LOLOS" ? true : clockPassed,
          visualCheckPassed: result === "LOLOS" ? true : visualPassed,
          reworkNotes: result === "REWORK" ? reworkNotes || "Perlu perbaikan perakitan" : null,
          checkedBy: user?.name ?? "Agus Wijaya",
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menyimpan hasil QC.");
      setQcRow(null);
      showNotice(
        result === "LOLOS"
          ? "Lolos QC! Pesanan otomatis masuk antrean Tim Packing."
          : "Ditandai Perlu Rework. Silakan perbaiki lalu QC ulang."
      );
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan hasil QC.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReceivePo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poModal) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/lini-2", {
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
      if (!res.ok) throw new Error(json.error ?? "Gagal menerima barang PO.");
      setPoModal(null);
      showNotice("PO diterima, stok bertambah & tagihan (Bill prorata) otomatis dibuat di Keuangan.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses PO.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitProcurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!procMaterialId) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/lini-2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_procurement",
          materialId: procMaterialId,
          qtyRequested: Number(procQty),
          reason: procReason,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengajukan pengadaan.");
      setProcReason("");
      showNotice("Pengajuan pengadaan bahan perakitan dikirim ke Admin Operasional.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim pengajuan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitInvReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repMatId || repStock === "") return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/lini-2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_inventory_report",
          materialId: repMatId,
          stock: Number(repStock),
          notes: repNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengirim laporan persediaan.");
      setRepStock("");
      setRepNotes("");
      showNotice("Laporan Persediaan (LP-STOK-L2) tercatat.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim laporan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAttendance = async (employeeId: string, status: string) => {
    setBusyId(employeeId);
    try {
      const res = await fetch("/api/produksi/lini-2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "record_attendance", employeeId, status }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencatat absensi.");
      showNotice("Absensi tim Lini 2 tersimpan.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat absensi.");
    } finally {
      setBusyId(null);
    }
  };

  const allActiveQc = React.useMemo(
    () => (data?.activeStps ?? []).flatMap((s) => s.qcChecks),
    [data]
  );

  const batchCols =
    (data?.activeStps.length ?? 0) >= 2 ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1";
  const historyCols =
    (data?.historyStps.length ?? 0) >= 2 ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1";

  return (
    <MobileShell
      role="KOORDINATOR_LINI_2"
      user={user}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Lini2Tab)}
      title="Produksi Lini 2"
      subtitle="Perakitan Batch (B01 / B02 / Tambahan) & Uji Mesin Jam QC 10 Menit"
      headerRight={
        <button
          type="button"
          onClick={() => void fetchData()}
          aria-label="Muat ulang data Lini 2"
          className="inline-flex h-9 w-9 lg:h-10 lg:w-auto lg:px-3.5 items-center justify-center gap-2 rounded-md border border-white/25 bg-white/10 text-white hover:bg-white/20 lg:border-border-input lg:bg-surface lg:text-text-primary lg:hover:bg-subtle text-xs font-medium transition-colors"
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          <span className="hidden lg:inline">Muat Ulang</span>
        </button>
      }
    >
      {/* 4-Column KPI Strip */}
      <section
        aria-label="Ringkasan Lini 2"
        className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4 min-w-0"
      >
        <div className="min-w-0 rounded-xl border border-action-primary/40 bg-[#F4F9F9] p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Batch STP Aktif</p>
          <p className="mt-1.5 text-2xl font-semibold text-action-primary tabular-nums">
            <AnimatedNumber value={data?.kpis.activeBatchCount ?? 0} />
          </p>
          <p className="mt-1 text-xs text-text-secondary truncate">Berjalan bersamaan</p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Unit Dirakit</p>
          <p className="mt-1.5 text-2xl font-semibold text-text-primary tabular-nums">
            {data?.kpis.totalAssembledUnits ?? 0}/{data?.kpis.totalTargetUnits ?? 0}
          </p>
          <p className="mt-1 text-xs text-text-secondary truncate">Hasil kerja tim (4 org)</p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">QC Lolos</p>
          <p className="mt-1.5 text-2xl font-semibold text-status-success tabular-nums">
            <AnimatedNumber value={data?.kpis.qcPassedCount ?? 0} />
          </p>
          <p className="mt-1 text-xs text-text-secondary truncate">Otomatis masuk Packing</p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Perlu Rework</p>
          <p className="mt-1.5 text-2xl font-semibold text-action-accent tabular-nums">
            <AnimatedNumber value={data?.kpis.qcReworkCount ?? 0} />
          </p>
          <p className="mt-1 text-xs text-text-secondary truncate">
            {data?.kpis.qcPendingCount ?? 0} menunggu uji 10m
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
                  <section className="space-y-3">
                    <h2 className="text-sm font-semibold text-text-primary">
                      STP Batch Berjalan
                    </h2>
                    {data?.activeStps && data.activeStps.length > 0 ? (
                      <div className={cn("grid gap-4", batchCols)}>
                        {data.activeStps.map((stp) => {
                          const totalTarget = stp.orders.reduce((s, o) => s + o.targetQty, 0);
                          const totalAssembled = stp.orders.reduce((s, o) => s + o.assembledQty, 0);
                          const passedQc = stp.qcChecks.filter((q) => q.result === "LOLOS").length;
                          return (
                            <div
                              key={stp.id}
                              className="min-w-0 flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-card"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-mono text-sm font-semibold text-brand-dark">
                                      {stp.stpCode}
                                    </p>
                                    <p className="mt-0.5 text-xs text-text-secondary">
                                      Batch {stp.batch} · {stp.orders.length} pesanan ·{" "}
                                      {formatDate(stp.productionDate)}
                                    </p>
                                  </div>
                                  <StatusBadge status={stp.status} showDot />
                                </div>

                                <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-canvas p-3 text-xs">
                                  <div>
                                    <span className="text-text-secondary block">Perakitan</span>
                                    <strong className="font-mono text-sm text-text-primary">
                                      {totalAssembled}/{totalTarget} unit
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="text-text-secondary block">QC 10 Menit</span>
                                    <strong className="font-mono text-sm text-status-success">
                                      {passedQc}/{stp.orders.length} lolos
                                    </strong>
                                  </div>
                                </div>
                              </div>

                              <Button
                                size="md"
                                variant="primary"
                                className="mt-4 w-full min-h-[44px]"
                                onClick={() => {
                                  setSelectedStpId(stp.id);
                                  setTab("stp");
                                }}
                              >
                                Buka Alur Batch & Perakitan
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <EmptyState
                        icon={<ClipboardList className="h-5 w-5" />}
                        title="Semua batch STP selesai"
                        description="Belum ada STP Batch Lini 2 yang menunggu perakitan saat ini."
                      />
                    )}
                  </section>
                )}

                {/* ==================== TAB 2: STP BATCH ==================== */}
                {tab === "stp" && (
                  <>
                    {data?.activeStps && data.activeStps.length > 1 && (
                      <div className="flex w-full max-w-full gap-2 overflow-x-auto pb-1">
                        {data.activeStps.map((stp) => (
                          <button
                            key={stp.id}
                            type="button"
                            onClick={() => setSelectedStpId(stp.id)}
                            className={cn(
                              "min-h-[40px] shrink-0 rounded-md border px-3.5 text-xs font-medium",
                              selectedStp?.id === stp.id
                                ? "border-action-primary bg-action-primary text-white"
                                : "border-border-input bg-surface text-text-primary"
                            )}
                          >
                            {stp.batch} · {stp.stpCode}
                          </button>
                        ))}
                      </div>
                    )}

                    {selectedStp ? (
                      <div className="space-y-4">
                        <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-mono text-sm font-semibold text-brand-dark">
                                {selectedStp.stpCode}
                              </p>
                              <p className="mt-0.5 text-xs text-text-secondary">
                                Tim Lini 2 (4 anggota kerja bersama) · Batch {selectedStp.batch}
                              </p>
                            </div>
                            <StatusBadge status={selectedStp.status} showDot />
                          </div>
                          {selectedStp.notes && (
                            <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-xs text-text-secondary">
                              {selectedStp.notes}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {selectedStp.orders.map((row) => (
                            <div
                              key={row.id}
                              className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-xs font-semibold text-text-primary">
                                      {row.order.orderCode}
                                    </span>
                                    <ChannelTag channel={row.order.channel} />
                                  </div>
                                  <p className="mt-1 truncate text-sm font-medium text-text-primary">
                                    {row.order.customerName}
                                  </p>
                                  <p className="truncate text-xs text-text-secondary">
                                    {row.order.items
                                      .map((i) => `${i.productName} (${i.qty})`)
                                      .join(", ")}
                                  </p>
                                </div>
                                <StatusBadge status={row.assemblyStatus} />
                              </div>

                              <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
                                <span className="font-mono text-xs text-text-secondary">
                                  Dirakit:{" "}
                                  <strong className="text-text-primary">
                                    {row.assembledQty}/{row.targetQty}
                                  </strong>{" "}
                                  unit
                                </span>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  className="min-h-[40px]"
                                  onClick={() => {
                                    setAssemblyRow(row);
                                    setAssembledQty(String(row.assembledQty || row.targetQty));
                                    setAssemblyNotes(row.notes ?? "");
                                  }}
                                >
                                  Catat Hasil
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <EmptyState
                        title="Tidak ada batch aktif"
                        description="Pilih batch dari Dashboard atau tunggu penerbitan STP Lini 2 baru."
                      />
                    )}
                  </>
                )}

                {/* ==================== TAB 3: QC 10 MENIT & REWORK ==================== */}
                {tab === "qc" && (
                  <section className="space-y-4">
                    <div className="rounded-xl border border-border bg-surface p-4 shadow-card">
                      <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                        <ShieldCheck className="h-4 w-4 text-action-primary" />
                        Pemeriksaan QC 10 Menit & Rework
                      </div>
                      <p className="mt-1 text-xs text-text-secondary">
                        Jalankan uji mesin jam 10 menit sebelum meloloskan unit ke antrean Packing.
                      </p>
                    </div>

                    {allActiveQc.length > 0 ? (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {allActiveQc.map((qc) => {
                          const timer = formatCountdown(qc.clockTestStartedAt, nowMs);
                          return (
                            <div
                              key={qc.id}
                              className={cn(
                                "min-w-0 rounded-xl border bg-surface p-4 shadow-card",
                                qc.result === "REWORK"
                                  ? "border-[#E3C29B] bg-[#FBF8F3]"
                                  : "border-border"
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-mono text-xs font-semibold text-text-primary">
                                    {qc.order.orderCode} · {qc.itemSku}
                                  </p>
                                  <p className="truncate text-xs text-text-secondary">
                                    {qc.order.customerName}
                                    {qc.reworkCount > 0 ? ` · Rework ke-${qc.reworkCount}` : ""}
                                  </p>
                                </div>
                                <StatusBadge status={qc.result} showDot />
                              </div>

                              {qc.reworkNotes && (
                                <p className="mt-2.5 rounded-lg bg-[#FBF1E3] px-3 py-2 text-xs text-[#6C4212]">
                                  Catatan Rework: {qc.reworkNotes}
                                </p>
                              )}

                              <div className="mt-3 flex items-center justify-between rounded-lg border border-border bg-canvas px-3 py-2.5">
                                <div className="flex items-center gap-2">
                                  <Clock className="h-4 w-4 text-action-primary" />
                                  <div>
                                    <p className="text-xs text-text-secondary">
                                      Uji Mesin Jam (10 Menit)
                                    </p>
                                    <p className="font-mono text-sm font-semibold text-text-primary tabular-nums">
                                      {timer.label}
                                      {timer.done
                                        ? " · Selesai"
                                        : timer.running
                                          ? " · Berjalan"
                                          : ""}
                                    </p>
                                  </div>
                                </div>
                                {qc.result !== "LOLOS" && !qc.clockTestStartedAt && (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    className="min-h-[38px]"
                                    loading={busyId === qc.id}
                                    onClick={() => void handleStartTimer(qc.id)}
                                  >
                                    <Play className="h-3.5 w-3.5" />
                                    Mulai
                                  </Button>
                                )}
                              </div>

                              {qc.result !== "LOLOS" && (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  className="mt-3 w-full min-h-[44px]"
                                  onClick={() => {
                                    setQcRow(qc);
                                    setClockPassed(true);
                                    setVisualPassed(true);
                                    setReworkNotes(qc.reworkNotes ?? "");
                                  }}
                                >
                                  <ShieldCheck className="h-4 w-4" />
                                  {qc.result === "REWORK" ? "QC Ulang" : "Keputusan QC"}
                                </Button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <EmptyState
                        title="Belum ada antrean QC"
                        description="Catat hasil perakitan di menu STP agar pesanan masuk ke pemeriksaan QC 10 menit."
                      />
                    )}
                  </section>
                )}

                {/* ==================== TAB 4: STOK & PENERIMAAN PO ==================== */}
                {tab === "stok" && (
                  <div className="space-y-5">
                    <section className="space-y-3">
                      <h2 className="text-sm font-semibold text-text-primary">
                        Stok Bahan Perakitan Lini 2
                      </h2>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {data?.materials.map((mat) => (
                          <div
                            key={mat.id}
                            className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-text-primary">
                                  {mat.name}
                                </p>
                                <p className="font-mono text-xs text-text-secondary">{mat.sku}</p>
                              </div>
                              <span className="shrink-0 font-mono text-sm font-semibold text-brand-dark">
                                {mat.stock} {mat.unit}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="space-y-3">
                      <h2 className="text-sm font-semibold text-text-primary">
                        Penerimaan Purchase Order (PO)
                      </h2>
                      {data?.purchaseOrders && data.purchaseOrders.length > 0 ? (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {data.purchaseOrders.map((po) => (
                            <div
                              key={po.id}
                              className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-mono text-xs font-semibold text-brand-dark">
                                    {po.poCode}
                                  </p>
                                  <p className="truncate text-xs text-text-secondary">
                                    {po.supplierName} · {formatRupiah(po.totalAmount)}
                                  </p>
                                  {po.procurement && (
                                    <p className="mt-1 text-xs font-medium text-text-primary">
                                      {po.procurement.material.name} ({po.procurement.qtyRequested}{" "}
                                      {po.procurement.material.unit})
                                    </p>
                                  )}
                                </div>
                                <StatusBadge status={po.status} />
                              </div>

                              {po.status !== "SELESAI" && po.status !== "DIBATALKAN" && (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  className="mt-3 w-full min-h-[42px]"
                                  onClick={() => {
                                    setPoModal(po);
                                    setPoGoodQty(String(po.procurement?.qtyRequested ?? 0));
                                    setPoDamagedQty("0");
                                    setPoDamageNotes("");
                                  }}
                                >
                                  <PackageCheck className="h-4 w-4" />
                                  Periksa & Terima PO
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <EmptyState
                          title="Belum ada PO masuk"
                          description="PO bahan perakitan yang dikirim supplier akan muncul di sini."
                        />
                      )}
                    </section>
                  </div>
                )}

                {/* ==================== TAB 5: LAINNYA (PRODUK, PENGADAAN, LP-STOK-L2, ABSENSI, AKTIVITAS, RIWAYAT) ==================== */}
                {tab === "lainnya" && (
                  <div className="space-y-4">
                    <div className="w-full max-w-full overflow-x-auto pb-0.5">
                      <Tabs
                        layoutId="lini2-more-tabs"
                        activeId={moreSub}
                        onChange={(id) => setMoreSub(id as Lini2MoreSub)}
                        items={[
                          { id: "produk", label: "Produk" },
                          { id: "pengadaan", label: "Ajukan Pengadaan" },
                          { id: "persediaan", label: "LP-STOK-L2" },
                          { id: "absensi", label: "Absensi" },
                          { id: "aktivitas", label: "Aktivitas" },
                          { id: "riwayat", label: "Riwayat STP" },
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
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-brand-dark">
                                {p.sku}
                              </span>
                              <span className="font-mono text-xs text-text-secondary">
                                Stok Jadi: {p.stockReady}
                              </span>
                            </div>
                            <p className="mt-1 text-sm font-semibold text-text-primary">{p.name}</p>
                            <p className="text-xs text-text-secondary">
                              {p.category} · {p.type}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {moreSub === "pengadaan" && (
                      <form
                        onSubmit={handleSubmitProcurement}
                        className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3"
                      >
                        <h3 className="text-sm font-semibold text-text-primary">
                          Pengajuan Pengadaan Bahan Lini 2
                        </h3>
                        <Select
                          label="Bahan Perakitan"
                          value={procMaterialId}
                          onChange={(e) => setProcMaterialId(e.target.value)}
                          required
                        >
                          {(data?.materials ?? []).map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.sku} — {m.name} (Sisa {m.stock} {m.unit})
                            </option>
                          ))}
                        </Select>
                        <Input
                          label="Jumlah Diajukan"
                          type="number"
                          min={1}
                          value={procQty}
                          onChange={(e) => setProcQty(e.target.value)}
                          required
                        />
                        <Textarea
                          label="Alasan Pengajuan"
                          placeholder="Contoh: Stok mesin jam sweep menipis untuk batch minggu ini"
                          value={procReason}
                          onChange={(e) => setProcReason(e.target.value)}
                        />
                        <Button type="submit" variant="accent" loading={submitting}>
                          <Send className="h-4 w-4" />
                          Kirim Pengajuan
                        </Button>
                      </form>
                    )}

                    {moreSub === "persediaan" && (
                      <div className="space-y-4">
                        <form
                          onSubmit={handleSubmitInvReport}
                          className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3"
                        >
                          <h3 className="text-sm font-semibold text-text-primary">
                            Kirim Laporan Persediaan Fisik (LP-STOK-L2)
                          </h3>
                          <Select
                            label="Bahan Perakitan"
                            value={repMatId}
                            onChange={(e) => setRepMatId(e.target.value)}
                            required
                          >
                            {(data?.materials ?? []).map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.sku} — {m.name} (Sistem: {m.stock} {m.unit})
                              </option>
                            ))}
                          </Select>
                          <Input
                            label="Stok Fisik Aktual"
                            type="number"
                            min={0}
                            value={repStock}
                            onChange={(e) => setRepStock(e.target.value)}
                            required
                          />
                          <Textarea
                            label="Catatan Pemeriksaan"
                            value={repNotes}
                            onChange={(e) => setRepNotes(e.target.value)}
                          />
                          <Button type="submit" loading={submitting}>
                            <FileText className="h-4 w-4" />
                            Kirim LP-STOK-L2
                          </Button>
                        </form>

                        {(data?.inventoryReports ?? []).map((rep) => (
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
                            <p className="mt-1 text-xs text-text-primary">{rep.notes}</p>
                            <p className="mt-1 text-xs text-text-secondary">
                              {formatDateTime(rep.createdAt)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {moreSub === "absensi" && (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {data?.employees.map((emp) => {
                          const cur = emp.todayAttendance?.status ?? "";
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
                                {cur ? (
                                  <StatusBadge status={cur} showDot />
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
                                      cur === st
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
                            title="Belum ada aktivitas Lini 2"
                            description="Riwayat perakitan, QC 10 menit, dan penerimaan PO akan tercatat di sini."
                          />
                        )}
                      </div>
                    )}

                    {moreSub === "riwayat" && (
                      <div className={cn("grid gap-4", historyCols)}>
                        {(data?.historyStps ?? []).map((stp) => (
                          <div
                            key={stp.id}
                            className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-mono text-sm font-semibold text-brand-dark">
                                  {stp.stpCode}
                                </p>
                                <p className="text-xs text-text-secondary">
                                  {formatDate(stp.productionDate)} · {stp.orders.length} pesanan
                                </p>
                              </div>
                              <StatusBadge status={stp.status} />
                            </div>
                            <p className="mt-3 text-xs text-text-secondary">
                              QC Lolos: {stp.qcChecks.filter((q) => q.result === "LOLOS").length} ·
                              Total Rework: {stp.qcChecks.reduce((s, q) => s + q.reworkCount, 0)}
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

          {/* Right Context Panel */}
          <aside className="hidden lg:block lg:col-span-4 min-w-0 max-w-full space-y-4">
            <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
              <h2 className="text-sm font-semibold text-text-primary">
                Stok Komponen Perakitan
              </h2>
              <p className="mt-1 text-xs text-text-secondary">
                Mesin jam, jarum, dan gantungan untuk perakitan batch Lini 2.
              </p>
              <div className="mt-3 divide-y divide-border border-t border-border">
                {data?.materials.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-text-primary">{m.name}</p>
                      <p className="font-mono text-xs text-text-secondary">{m.sku}</p>
                    </div>
                    <span className="shrink-0 font-mono font-semibold text-brand-dark">
                      {m.stock} {m.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-text-primary">
                  Kehadiran Tim Lini 2
                </h3>
                <span className="font-mono text-xs font-semibold text-action-primary">
                  {data?.kpis.presentCount ?? 0}/{data?.kpis.totalEmployees ?? 4} hadir
                </span>
              </div>
              <div className="mt-3 divide-y divide-border border-t border-border">
                {data?.employees.map((emp) => (
                  <div
                    key={emp.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <span className="truncate font-medium text-text-primary">{emp.name}</span>
                    <StatusBadge
                      status={emp.todayAttendance?.status ?? "PENDING"}
                      label={emp.todayAttendance?.status ? undefined : "Belum Absen"}
                    />
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Modal: Form Pencatatan Hasil Perakitan */}
      <Modal
        open={Boolean(assemblyRow)}
        onClose={() => setAssemblyRow(null)}
        title="Catat Hasil Perakitan"
        description={
          assemblyRow
            ? `${assemblyRow.order.orderCode} · ${assemblyRow.order.customerName}`
            : undefined
        }
      >
        <form onSubmit={handleSaveAssembly} className="space-y-3">
          <Input
            label={`Jumlah Unit Dirakit (Target: ${assemblyRow?.targetQty ?? 1})`}
            type="number"
            min={0}
            max={assemblyRow?.targetQty ?? 99}
            value={assembledQty}
            onChange={(e) => setAssembledQty(e.target.value)}
            required
          />
          <Textarea
            label="Catatan Perakitan"
            placeholder="Contoh: Mesin sweep & jarum terpasang rapi"
            value={assemblyNotes}
            onChange={(e) => setAssemblyNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAssemblyRow(null)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Simpan Perakitan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Keputusan QC 10 Menit */}
      <Modal
        open={Boolean(qcRow)}
        onClose={() => setQcRow(null)}
        title="Pemeriksaan QC 10 Menit"
        description={qcRow ? `${qcRow.order.orderCode} · ${qcRow.itemSku}` : undefined}
      >
        <div className="space-y-3">
          <label className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-medium text-text-primary">
            <input
              type="checkbox"
              checked={clockPassed}
              onChange={(e) => setClockPassed(e.target.checked)}
              className="h-4 w-4 accent-action-primary"
            />
            Uji jalan mesin jam 10 menit akurat (tidak macet)
          </label>
          <label className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-medium text-text-primary">
            <input
              type="checkbox"
              checked={visualPassed}
              onChange={(e) => setVisualPassed(e.target.checked)}
              className="h-4 w-4 accent-action-primary"
            />
            Cek visual frame, kaca/dial, dan gantungan bersih
          </label>
          <Textarea
            label="Catatan Rework (wajib jika Perlu Rework)"
            placeholder="Contoh: Jarum detik menyentuh kaca, perlu penyetelan ulang"
            value={reworkNotes}
            onChange={(e) => setReworkNotes(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2 pt-2">
            <Button
              variant="accent"
              className="min-h-[44px]"
              loading={submitting}
              onClick={() => void handleSubmitQc("REWORK")}
            >
              <RotateCcw className="h-4 w-4" />
              Perlu Rework
            </Button>
            <Button
              variant="primary"
              className="min-h-[44px]"
              loading={submitting}
              onClick={() => void handleSubmitQc("LOLOS")}
            >
              <CheckCircle2 className="h-4 w-4" />
              Lolos QC
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: Terima PO Lini 2 (Partial GR + Prorated Bill) */}
      <Modal
        open={Boolean(poModal)}
        onClose={() => setPoModal(null)}
        title="Penerimaan PO Bahan Perakitan"
        description={poModal ? `${poModal.poCode} · ${poModal.supplierName}` : undefined}
      >
        <form onSubmit={handleReceivePo} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Jumlah Baik"
              type="number"
              min={0}
              value={poGoodQty}
              onChange={(e) => setPoGoodQty(e.target.value)}
              required
            />
            <Input
              label="Jumlah Rusak"
              type="number"
              min={0}
              value={poDamagedQty}
              onChange={(e) => setPoDamagedQty(e.target.value)}
            />
          </div>
          <Textarea
            label="Catatan Kerusakan (jika ada)"
            placeholder="Tagihan akan otomatis diprorata sesuai jumlah baik."
            value={poDamageNotes}
            onChange={(e) => setPoDamageNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPoModal(null)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Konfirmasi Terima PO
            </Button>
          </div>
        </form>
      </Modal>
    </MobileShell>
  );
}
