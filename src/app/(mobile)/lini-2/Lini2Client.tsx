"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ChevronRight,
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
  AlertTriangle,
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
  useConfirm,
} from "@/components/ui";
import type { SessionUser } from "@/lib/auth";
import { cn, formatDate, formatDateTime, formatRupiah } from "@/lib/utils";

type Lini2Tab = "dashboard" | "stp" | "qc" | "stok" | "lainnya";
type StpListMode = "aktif" | "riwayat";
type StpFlowStep =
  | "list"
  | "detail"
  | "record_production"
  | "qc_inspect"
  | "qc_result"
  | "rework"
  | "completed"
  | "history_detail";
type Lini2MoreSub = "produk" | "pengadaan" | "persediaan" | "absensi" | "aktivitas";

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

const BATCH_GROUPS: { key: "B01" | "B02" | "T01"; title: string; subtitle: string }[] = [
  { key: "B01", title: "Batch 1", subtitle: "12.00 – 07.00 WIB" },
  { key: "B02", title: "Batch 2", subtitle: "07.00 – 12.00 WIB" },
  { key: "T01", title: "Tambahan", subtitle: "Di luar batch reguler" },
];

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
  const confirm = useConfirm();
  const [tab, setTab] = React.useState<Lini2Tab>("dashboard");
  const [stpMode, setStpMode] = React.useState<StpListMode>("aktif");
  const [flowStep, setFlowStep] = React.useState<StpFlowStep>("list");
  const [moreSub, setMoreSub] = React.useState<Lini2MoreSub>("produk");
  const [data, setData] = React.useState<Lini2Payload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [selectedStpId, setSelectedStpId] = React.useState<string>("");
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState<number>(() => Date.now());
  const [submitting, setSubmitting] = React.useState(false);

  // Linear Flow Form States (Catat Hasil Produksi, Pemeriksaan QC, Rework)
  const [prodInputs, setProdInputs] = React.useState<Record<string, number>>({});
  const [prodNotes, setProdNotes] = React.useState("");

  const [qcInputs, setQcInputs] = React.useState<
    Record<string, { checked: number; passed: number; rework: number }>
  >({});
  const [qcNotes, setQcNotes] = React.useState("");

  const [reworkInputs, setReworkInputs] = React.useState<
    Record<string, { rechecked: number; passed: number; stillRework: number }>
  >({});
  const [reworkNotes, setReworkNotes] = React.useState("");

  // Standalone QC modal (from QC tab)
  const [qcModalRow, setQcModalRow] = React.useState<QcCheckRow | null>(null);
  const [clockPassed, setClockPassed] = React.useState(true);
  const [visualPassed, setVisualPassed] = React.useState(true);
  const [modalReworkNotes, setModalReworkNotes] = React.useState("");

  // Receive PO Modal
  const [poModal, setPoModal] = React.useState<PurchaseOrderRow | null>(null);
  const [poGoodQty, setPoGoodQty] = React.useState("0");
  const [poDamagedQty, setPoDamagedQty] = React.useState("0");
  const [poDamageNotes, setPoDamageNotes] = React.useState("");

  // Lainnya: Procurement & Inventory Report
  const [procMaterialId, setProcMaterialId] = React.useState("");
  const [procQty, setProcQty] = React.useState("50");
  const [procReason, setProcReason] = React.useState("");
  const [repMatId, setRepMatId] = React.useState("");
  const [repStock, setRepStock] = React.useState("");
  const [repNotes, setRepNotes] = React.useState("");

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

  const handleTabChange = (next: string) => {
    setTab(next as Lini2Tab);
    if (next === "stp") setFlowStep("list");
  };

  const allStps = React.useMemo(
    () => [...(data?.activeStps ?? []), ...(data?.historyStps ?? [])],
    [data]
  );

  const selectedStp =
    allStps.find((s) => s.id === selectedStpId) ?? data?.activeStps[0] ?? data?.historyStps[0] ?? null;

  const openStpDetail = (stp: StpL2Batch, isHistory = false) => {
    setSelectedStpId(stp.id);
    setTab("stp");
    setFlowStep(isHistory ? "history_detail" : "detail");
  };

  const enterRecordProduction = (stp: StpL2Batch) => {
    const initial: Record<string, number> = {};
    for (const o of stp.orders) {
      initial[o.id] = o.assembledQty > 0 ? o.assembledQty : o.targetQty;
    }
    setProdInputs(initial);
    setProdNotes("");
    setFlowStep("record_production");
  };

  const handleSaveProductionAndNextQc = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Simpan hasil produksi & lanjut QC?", description: "Hasil perakitan Lini 2 akan dicatat dan lanjut ke tahap pemeriksaan QC.", confirmLabel: "Ya, Simpan & Lanjut" });
    if (!ok) return;

    if (!selectedStp) return;
    setSubmitting(true);
    setError(null);
    try {
      for (const row of selectedStp.orders) {
        const qty = prodInputs[row.id] ?? row.targetQty;
        const res = await fetch("/api/produksi/lini-2", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "record_assembly",
            stpL2OrderId: row.id,
            assembledQty: qty,
            notes: prodNotes || null,
          }),
        });
        if (!res.ok) {
          const j = (await res.json()) as { error?: string };
          throw new Error(j.error ?? "Gagal menyimpan hasil produksi.");
        }
      }
      await fetchData();
      // Initialize QC inspection counts
      const initQc: Record<string, { checked: number; passed: number; rework: number }> = {};
      for (const row of selectedStp.orders) {
        const qty = prodInputs[row.id] ?? row.targetQty;
        initQc[row.orderId] = { checked: qty, passed: qty, rework: 0 };
      }
      setQcInputs(initQc);
      setQcNotes("");
      showNotice("Hasil produksi tim tersimpan. Lanjut ke Pemeriksaan QC.");
      setFlowStep("qc_inspect");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan hasil produksi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveQcInspect = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Simpan hasil pemeriksaan QC?", description: "Unit yang lolos akan siap diteruskan ke antrean Packing.", confirmLabel: "Ya, Simpan QC", tone: "warning" });
    if (!ok) return;

    if (!selectedStp) return;
    setSubmitting(true);
    setError(null);
    try {
      for (const qc of selectedStp.qcChecks) {
        const entry = qcInputs[qc.orderId] ?? { checked: 1, passed: 1, rework: 0 };
        const result = entry.rework > 0 ? "REWORK" : "LOLOS";
        const res = await fetch("/api/produksi/lini-2", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "submit_qc",
            qcCheckId: qc.id,
            result,
            clockTestPassed: result === "LOLOS",
            visualCheckPassed: result === "LOLOS",
            reworkNotes: result === "REWORK" ? qcNotes || "Perlu penyetelan ulang" : null,
            checkedBy: user?.name ?? "Agus Wijaya",
          }),
        });
        if (!res.ok) {
          const j = (await res.json()) as { error?: string };
          throw new Error(j.error ?? "Gagal menyimpan hasil QC.");
        }
      }
      await fetchData();
      showNotice("Hasil Pemeriksaan QC berhasil disimpan.");
      setFlowStep("qc_result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan hasil QC.");
    } finally {
      setSubmitting(false);
    }
  };

  const enterReworkStep = (stp: StpL2Batch) => {
    const init: Record<string, { rechecked: number; passed: number; stillRework: number }> = {};
    for (const qc of stp.qcChecks.filter((q) => q.result === "REWORK")) {
      init[qc.id] = { rechecked: 1, passed: 1, stillRework: 0 };
    }
    setReworkInputs(init);
    setReworkNotes("");
    setFlowStep("rework");
  };

  const handleSaveReworkQc = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Simpan hasil QC ulang rework?", description: "Status unit hasil perbaikan akan diperbarui.", confirmLabel: "Ya, Simpan" });
    if (!ok) return;

    if (!selectedStp) return;
    setSubmitting(true);
    setError(null);
    try {
      const reworkQcs = selectedStp.qcChecks.filter((q) => q.result === "REWORK");
      for (const qc of reworkQcs) {
        const entry = reworkInputs[qc.id] ?? { rechecked: 1, passed: 1, stillRework: 0 };
        const result = entry.stillRework > 0 ? "REWORK" : "LOLOS";
        await fetch("/api/produksi/lini-2", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "submit_qc",
            qcCheckId: qc.id,
            result,
            clockTestPassed: result === "LOLOS",
            visualCheckPassed: result === "LOLOS",
            reworkNotes: result === "REWORK" ? reworkNotes || "Masih perlu perbaikan" : null,
            checkedBy: user?.name ?? "Agus Wijaya",
          }),
        });
      }
      await fetchData();
      showNotice("Hasil QC Ulang tersimpan.");
      setFlowStep("qc_result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan QC Ulang.");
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
      if (!res.ok) throw new Error("Gagal memulai timer QC.");
      showNotice("Timer uji mesin jam 10 menit dimulai.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memulai timer.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitModalQc = async (result: "LOLOS" | "REWORK") => {
    if (!qcModalRow) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/lini-2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_qc",
          qcCheckId: qcModalRow.id,
          result,
          clockTestPassed: result === "LOLOS" ? true : clockPassed,
          visualCheckPassed: result === "LOLOS" ? true : visualPassed,
          reworkNotes: result === "REWORK" ? modalReworkNotes || "Perlu perbaikan perakitan" : null,
          checkedBy: user?.name ?? "Agus Wijaya",
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan hasil QC.");
      setQcModalRow(null);
      showNotice(
        result === "LOLOS"
          ? "Lolos QC! Pesanan diteruskan ke antrean Tim Packing."
          : "Ditandai Perlu Rework."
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
    const ok = await confirm({ title: "Konfirmasi penerimaan PO?", description: "Stok komponen akan ditambah sesuai barang baik.", confirmLabel: "Ya, Konfirmasi", tone: "warning" });
    if (!ok) return;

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
      if (!res.ok) throw new Error("Gagal menerima barang PO.");
      setPoModal(null);
      showNotice("PO diterima, stok bertambah & tagihan (Bill prorata) dibuat di Keuangan.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses PO.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitProcurement = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Ajukan pengadaan komponen?", description: "Permintaan akan dikirim ke Admin Operasional.", confirmLabel: "Ya, Ajukan" });
    if (!ok) return;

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
      if (!res.ok) throw new Error("Gagal mengajukan pengadaan.");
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
    const ok = await confirm({ title: "Kirim laporan stok fisik?", description: "Laporan LP-STOK-L2 akan dikirim untuk verifikasi Admin.", confirmLabel: "Ya, Kirim" });
    if (!ok) return;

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
      if (!res.ok) throw new Error("Gagal mengirim laporan persediaan.");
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
    const ok = await confirm({ title: "Perbarui absensi tim Lini 2?", description: `Status kehadiran akan diubah menjadi ${status}.`, confirmLabel: "Ya, Simpan" });
    if (!ok) return;

    setBusyId(employeeId);
    try {
      const res = await fetch("/api/produksi/lini-2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "record_attendance", employeeId, status }),
      });
      if (!res.ok) throw new Error("Gagal mencatat absensi.");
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

  const BackBar = ({ title, onBack }: { title: string; onBack: () => void }) => (
    <div className="mb-4 flex items-center justify-between gap-2">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-border-input bg-surface px-3 text-xs font-semibold text-text-primary hover:bg-subtle"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali
      </button>
      <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
      <div className="w-16" />
    </div>
  );

  return (
    <MobileShell
      role="KOORDINATOR_LINI_2"
      user={user}
      activeTab={tab}
      onTabChange={handleTabChange}
      title="Produksi Lini 2"
      subtitle="Alur STP Batch Koordinator & Pemeriksaan QC 10 Menit"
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
          <p className="mt-1 text-xs text-text-secondary truncate">Diteruskan ke Packing</p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Perlu Rework</p>
          <p className="mt-1.5 text-2xl font-semibold text-action-accent tabular-nums">
            <AnimatedNumber value={data?.kpis.qcReworkCount ?? 0} />
          </p>
          <p className="mt-1 text-xs text-text-secondary truncate">
            {data?.kpis.qcPendingCount ?? 0} menunggu QC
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
        <div className="h-64 animate-pulse rounded-xl bg-subtle" />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={`${tab}-${flowStep}-${stpMode}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: STUDIO_EASE }}
            className="space-y-5 min-w-0 max-w-full"
          >
            {/* ==================== TAB 1: DASHBOARD ==================== */}
            {tab === "dashboard" && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start min-w-0">
                <div className="space-y-4 min-w-0 lg:col-span-8">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-text-primary">
                      STP Batch Berjalan
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setTab("stp");
                        setFlowStep("list");
                      }}
                      className="text-xs font-semibold text-action-primary hover:underline"
                    >
                      Lihat Semua Batch
                    </button>
                  </div>

                  {data?.activeStps && data.activeStps.length > 0 ? (
                    <div className="space-y-3">
                      {data.activeStps.map((stp) => {
                        const target = stp.orders.reduce((s, o) => s + o.targetQty, 0);
                        const done = stp.orders.reduce((s, o) => s + o.assembledQty, 0);
                        const passed = stp.qcChecks.filter((q) => q.result === "LOLOS").length;
                        return (
                          <div
                            key={stp.id}
                            className="rounded-xl border border-border bg-surface p-5 shadow-card"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-mono text-sm font-semibold text-brand-dark">
                                  {stp.stpCode}
                                </p>
                                <p className="text-xs text-text-secondary">
                                  Batch {stp.batch} · {stp.orders.length} pesanan ·{" "}
                                  {formatDate(stp.productionDate)}
                                </p>
                              </div>
                              <StatusBadge status={stp.status} showDot />
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-canvas p-3 text-xs">
                              <div>
                                <span className="text-text-secondary block">Perakitan</span>
                                <strong className="font-mono text-sm text-text-primary">
                                  {done}/{target} unit
                                </strong>
                              </div>
                              <div>
                                <span className="text-text-secondary block">QC Lolos</span>
                                <strong className="font-mono text-sm text-status-success">
                                  {passed}/{stp.orders.length} pesanan
                                </strong>
                              </div>
                            </div>
                            <Button
                              className="mt-4 w-full min-h-[44px]"
                              onClick={() => openStpDetail(stp)}
                            >
                              Buka Detail STP & Alur QC
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <EmptyState
                      icon={<ClipboardList className="h-5 w-5" />}
                      title="Semua batch STP selesai"
                      description="Tunggu Admin Operasional menerbitkan STP Batch 1 / Batch 2 baru."
                    />
                  )}
                </div>

                <aside className="min-w-0 lg:col-span-4 space-y-4">
                  <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
                    <h3 className="text-sm font-semibold text-text-primary">
                      Stok Komponen Perakitan
                    </h3>
                    <div className="mt-3 divide-y divide-border border-t border-border">
                      {(data?.materials ?? []).map((m) => (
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
                </aside>
              </div>
            )}

            {/* ==================== TAB 2: STP LINI 2 — ALUR KOORDINATOR (10 SCREENS) ==================== */}
            {tab === "stp" && (
              <>
                {/* STEP 0: STP Aktif (Grouped Batch 1 / Batch 2 / Tambahan) | Riwayat STP */}
                {flowStep === "list" && (
                  <div className="space-y-4">
                    <Tabs
                      layoutId="l2-stp-mode"
                      activeId={stpMode}
                      onChange={(id) => setStpMode(id as StpListMode)}
                      items={[
                        { id: "aktif", label: "STP Aktif", count: data?.activeStps.length ?? 0 },
                        {
                          id: "riwayat",
                          label: "Riwayat STP",
                          count: data?.historyStps.length ?? 0,
                        },
                      ]}
                    />

                    {stpMode === "aktif" ? (
                      <div className="space-y-5">
                        {BATCH_GROUPS.map((grp) => {
                          const groupStps = (data?.activeStps ?? []).filter(
                            (s) => s.batch === grp.key
                          );
                          return (
                            <section key={grp.key} className="space-y-2.5">
                              <div className="flex items-baseline justify-between gap-2">
                                <h2 className="text-sm font-semibold text-text-primary">
                                  {grp.title}
                                </h2>
                                <span className="text-xs text-text-secondary">{grp.subtitle}</span>
                              </div>
                              {groupStps.length > 0 ? (
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                  {groupStps.map((stp) => {
                                    const target = stp.orders.reduce((s, o) => s + o.targetQty, 0);
                                    const done = stp.orders.reduce((s, o) => s + o.assembledQty, 0);
                                    return (
                                      <button
                                        key={stp.id}
                                        type="button"
                                        onClick={() => openStpDetail(stp)}
                                        className="flex min-h-[84px] w-full items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 text-left shadow-card hover:bg-canvas transition-colors"
                                      >
                                        <div className="min-w-0">
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono text-xs font-semibold text-brand-dark">
                                              {stp.stpCode}
                                            </span>
                                            <StatusBadge status={stp.status} showDot />
                                          </div>
                                          <p className="mt-1 text-xs text-text-secondary">
                                            {stp.orders.length} pesanan · Progres {done}/{target}{" "}
                                            unit
                                          </p>
                                        </div>
                                        <ChevronRight className="h-4 w-4 shrink-0 text-text-secondary" />
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="rounded-xl border border-dashed border-border bg-surface/60 px-4 py-3 text-xs text-text-secondary">
                                  Tidak ada STP aktif pada {grp.title} ({grp.subtitle}).
                                </div>
                              )}
                            </section>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                        {(data?.historyStps ?? []).length > 0 ? (
                          data!.historyStps.map((stp) => (
                            <button
                              key={stp.id}
                              type="button"
                              onClick={() => openStpDetail(stp, true)}
                              className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-canvas"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-brand-dark">
                                    {stp.stpCode}
                                  </span>
                                  <StatusBadge status={stp.status} />
                                </div>
                                <p className="mt-1 text-xs text-text-secondary">
                                  {formatDate(stp.productionDate)} · {stp.orders.length} pesanan ·
                                  QC Lolos:{" "}
                                  {stp.qcChecks.filter((q) => q.result === "LOLOS").length}
                                </p>
                              </div>
                              <ChevronRight className="h-4 w-4 shrink-0 text-text-secondary" />
                            </button>
                          ))
                        ) : (
                          <div className="p-4">
                            <EmptyState
                              title="Belum ada riwayat STP"
                              description="STP Batch yang telah selesai seluruh QC akan masuk ke sini."
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* STEP 1: Detail STP */}
                {flowStep === "detail" && selectedStp && (
                  <div className="space-y-4">
                    <BackBar title="Detail STP" onBack={() => setFlowStep("list")} />
                    <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-sm font-semibold text-brand-dark">
                            {selectedStp.stpCode}
                          </p>
                          <p className="text-xs text-text-secondary">
                            Terbit: {formatDateTime(selectedStp.productionDate)} · Batch{" "}
                            {selectedStp.batch}
                          </p>
                        </div>
                        <StatusBadge status={selectedStp.status} showDot />
                      </div>

                      {/* Daftar Pesanan */}
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary mb-2">
                          Daftar pesanan ({selectedStp.orders.length})
                        </h3>
                        <div className="divide-y divide-border rounded-lg border border-border">
                          {selectedStp.orders.map((row) => (
                            <div
                              key={row.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-semibold text-brand-dark">
                                    {row.order.orderCode}
                                  </span>
                                  <ChannelTag channel={row.order.channel} />
                                </div>
                                <p className="text-text-secondary">
                                  {row.order.customerName} ·{" "}
                                  {row.order.items
                                    .map((i) => `${i.variantSku ?? i.productName} ×${i.qty}`)
                                    .join(", ")}
                                </p>
                              </div>
                              <span className="font-mono font-semibold text-text-primary">
                                {row.targetQty} unit
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Target Produksi Table */}
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary mb-2">
                          Target produksi
                        </h3>
                        <div className="w-full max-w-full overflow-x-auto rounded-lg border border-border">
                          <table className="w-full border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-border bg-subtle/60 text-text-secondary">
                                <th className="px-3 py-2 font-semibold">Produk</th>
                                <th className="px-3 py-2 font-semibold">Kode</th>
                                <th className="px-3 py-2 text-right font-semibold">Target</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {selectedStp.orders.flatMap((o) =>
                                o.order.items.map((it) => (
                                  <tr key={`${o.id}-${it.id}`}>
                                    <td className="px-3 py-2 font-medium text-text-primary">
                                      {it.productName}
                                    </td>
                                    <td className="px-3 py-2 font-mono text-text-secondary">
                                      {it.variantSku ?? o.order.orderCode}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono font-semibold text-text-primary">
                                      {it.qty} pcs
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Kebutuhan Bahan Table */}
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary mb-2">
                          Kebutuhan bahan
                        </h3>
                        <div className="w-full max-w-full overflow-x-auto rounded-lg border border-border">
                          <table className="w-full border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-border bg-subtle/60 text-text-secondary">
                                <th className="px-3 py-2 font-semibold">Bahan</th>
                                <th className="px-3 py-2 text-right font-semibold">Kebutuhan</th>
                                <th className="px-3 py-2 text-right font-semibold">Stok</th>
                                <th className="px-3 py-2 font-semibold">Satuan</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {(data?.materials ?? []).map((m) => {
                                const need = selectedStp.orders.reduce(
                                  (s, o) => s + o.targetQty,
                                  0
                                );
                                return (
                                  <tr key={m.id}>
                                    <td className="px-3 py-2 font-medium text-text-primary">
                                      {m.name}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono text-text-primary">
                                      {need}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono font-semibold text-action-primary">
                                      {m.stock}
                                    </td>
                                    <td className="px-3 py-2 text-text-secondary">{m.unit}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <Button
                        className="w-full min-h-[46px]"
                        onClick={() => enterRecordProduction(selectedStp)}
                      >
                        Selesaikan Produksi
                      </Button>
                    </div>
                  </div>
                )}

                {/* STEP 2: Catat Hasil Produksi */}
                {flowStep === "record_production" && selectedStp && (
                  <div className="space-y-4">
                    <BackBar
                      title="Catat Hasil Produksi"
                      onBack={() => setFlowStep("detail")}
                    />
                    <form
                      onSubmit={handleSaveProductionAndNextQc}
                      className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4"
                    >
                      <div className="rounded-lg bg-[#F4F9F9] border border-action-primary/30 px-3.5 py-2.5 text-xs text-brand-dark">
                        Hasil produksi dicatat sebagai capaian tim Lini 2 bersama (4 anggota) untuk{" "}
                        <strong className="font-mono">{selectedStp.stpCode}</strong>.
                      </div>

                      <div className="space-y-3">
                        {selectedStp.orders.map((row) => (
                          <div
                            key={row.id}
                            className="flex flex-col gap-2 rounded-lg border border-border bg-canvas p-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-semibold text-brand-dark">
                                {row.order.orderCode}
                              </p>
                              <p className="truncate text-sm font-medium text-text-primary">
                                {row.order.items.map((i) => i.productName).join(", ")}
                              </p>
                              <p className="text-xs text-text-secondary">
                                Target STP: {row.targetQty} unit
                              </p>
                            </div>
                            <div className="w-full sm:w-32">
                              <Input
                                label="Hasil aktual"
                                type="number"
                                min={0}
                                max={row.targetQty}
                                value={String(prodInputs[row.id] ?? row.targetQty)}
                                onChange={(e) =>
                                  setProdInputs((prev) => ({
                                    ...prev,
                                    [row.id]: Math.max(0, Number(e.target.value)),
                                  }))
                                }
                                required
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-3 rounded-lg bg-subtle/60 p-3 text-center text-xs">
                        <div>
                          <p className="text-text-secondary">Target STP</p>
                          <p className="mt-0.5 font-mono text-base font-semibold text-text-primary">
                            {selectedStp.orders.reduce((s, o) => s + o.targetQty, 0)} unit
                          </p>
                        </div>
                        <div>
                          <p className="text-text-secondary">Hasil tim</p>
                          <p className="mt-0.5 font-mono text-base font-semibold text-action-primary">
                            {selectedStp.orders.reduce(
                              (s, o) => s + (prodInputs[o.id] ?? o.targetQty),
                              0
                            )}{" "}
                            unit
                          </p>
                        </div>
                      </div>

                      <Textarea
                        label="Catatan produksi"
                        placeholder="Contoh: Semua mesin jam sweep & jarum terpasang rapi"
                        value={prodNotes}
                        onChange={(e) => setProdNotes(e.target.value)}
                      />

                      <Button
                        type="submit"
                        className="w-full min-h-[46px]"
                        loading={submitting}
                      >
                        Simpan Hasil Produksi dan Lanjut QC
                      </Button>
                    </form>
                  </div>
                )}

                {/* STEP 3: Pemeriksaan QC */}
                {flowStep === "qc_inspect" && selectedStp && (
                  <div className="space-y-4">
                    <BackBar
                      title="Pemeriksaan QC"
                      onBack={() => setFlowStep("record_production")}
                    />
                    <form
                      onSubmit={handleSaveQcInspect}
                      className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4"
                    >
                      <div className="space-y-3">
                        {selectedStp.orders.map((row) => {
                          const entry = qcInputs[row.orderId] ?? {
                            checked: row.targetQty,
                            passed: row.targetQty,
                            rework: 0,
                          };
                          return (
                            <div
                              key={row.id}
                              className="rounded-lg border border-border bg-canvas p-3.5 space-y-2.5"
                            >
                              <div>
                                <p className="font-mono text-xs font-semibold text-brand-dark">
                                  {row.order.orderCode} · {row.order.customerName}
                                </p>
                                <p className="text-xs text-text-secondary">
                                  {row.order.items.map((i) => i.productName).join(", ")}
                                </p>
                              </div>
                              <div className="grid grid-cols-3 gap-2">
                                <Input
                                  label="Diperiksa"
                                  type="number"
                                  min={0}
                                  value={String(entry.checked)}
                                  onChange={(e) =>
                                    setQcInputs((prev) => ({
                                      ...prev,
                                      [row.orderId]: {
                                        ...entry,
                                        checked: Math.max(0, Number(e.target.value)),
                                      },
                                    }))
                                  }
                                />
                                <Input
                                  label="Lolos"
                                  type="number"
                                  min={0}
                                  value={String(entry.passed)}
                                  onChange={(e) =>
                                    setQcInputs((prev) => ({
                                      ...prev,
                                      [row.orderId]: {
                                        ...entry,
                                        passed: Math.max(0, Number(e.target.value)),
                                      },
                                    }))
                                  }
                                />
                                <Input
                                  label="Perlu rework"
                                  type="number"
                                  min={0}
                                  value={String(entry.rework)}
                                  onChange={(e) =>
                                    setQcInputs((prev) => ({
                                      ...prev,
                                      [row.orderId]: {
                                        ...entry,
                                        rework: Math.max(0, Number(e.target.value)),
                                      },
                                    }))
                                  }
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-lg bg-subtle/60 p-3 text-center text-xs">
                        <div>
                          <p className="text-text-secondary">Diperiksa</p>
                          <p className="font-mono text-base font-semibold text-text-primary">
                            {Object.values(qcInputs).reduce((s, v) => s + v.checked, 0)}
                          </p>
                        </div>
                        <div>
                          <p className="text-text-secondary">Lolos QC</p>
                          <p className="font-mono text-base font-semibold text-status-success">
                            {Object.values(qcInputs).reduce((s, v) => s + v.passed, 0)}
                          </p>
                        </div>
                        <div>
                          <p className="text-text-secondary">Rework</p>
                          <p className="font-mono text-base font-semibold text-action-accent">
                            {Object.values(qcInputs).reduce((s, v) => s + v.rework, 0)}
                          </p>
                        </div>
                      </div>

                      <Textarea
                        label="Catatan QC"
                        placeholder="Contoh: Uji mesin jam 10 menit akurat"
                        value={qcNotes}
                        onChange={(e) => setQcNotes(e.target.value)}
                      />

                      <Button
                        type="submit"
                        className="w-full min-h-[46px]"
                        loading={submitting}
                      >
                        Simpan Hasil QC
                      </Button>
                    </form>
                  </div>
                )}

                {/* STEP 4: Hasil QC (Amber Rework vs Green 100% Lolos) */}
                {flowStep === "qc_result" && selectedStp && (() => {
                  const totalQc = Math.max(1, selectedStp.qcChecks.length);
                  const passedCount = selectedStp.qcChecks.filter(
                    (q) => q.result === "LOLOS"
                  ).length;
                  const reworkCount = selectedStp.qcChecks.filter(
                    (q) => q.result === "REWORK"
                  ).length;
                  const passPct = Math.round((passedCount / totalQc) * 100);

                  return (
                    <div className="space-y-4">
                      <BackBar title="Hasil QC" onBack={() => setFlowStep("detail")} />
                      <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4">
                        {reworkCount > 0 ? (
                          <div className="flex items-start gap-2.5 rounded-lg border border-[#E3C29B] bg-[#FBF1E3] p-3.5 text-xs text-[#6C4212]">
                            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-semibold">
                                {reworkCount} pesanan/unit perlu diperbaiki (Rework)
                              </p>
                              <p className="mt-0.5">
                                Lakukan perbaikan dan QC ulang sebelum menyelesaikan STP.
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start gap-2.5 rounded-lg border border-[#B0DAC7] bg-[#E2F3EC] p-3.5 text-xs text-[#155339]">
                            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-semibold">Semua unit sudah lolos QC</p>
                              <p className="mt-0.5">
                                Pesanan otomatis diteruskan ke antrean Tim Packing.
                              </p>
                            </div>
                          </div>
                        )}

                        <div>
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-text-secondary">Kelulusan QC</span>
                            <span className="font-mono text-brand-dark">{passPct}%</span>
                          </div>
                          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                reworkCount > 0 ? "bg-action-accent" : "bg-status-success"
                              )}
                              style={{ width: `${passPct}%` }}
                            />
                          </div>
                        </div>

                        <div className="w-full max-w-full overflow-x-auto rounded-lg border border-border">
                          <table className="w-full border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-border bg-subtle/60 text-text-secondary">
                                <th className="px-3 py-2 font-semibold">Pesanan / SKU</th>
                                <th className="px-3 py-2 font-semibold">Status QC</th>
                                <th className="px-3 py-2 font-semibold">Catatan</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {selectedStp.qcChecks.map((qc) => (
                                <tr key={qc.id}>
                                  <td className="px-3 py-2 font-mono font-semibold text-brand-dark">
                                    {qc.order.orderCode} · {qc.itemSku}
                                  </td>
                                  <td className="px-3 py-2">
                                    <StatusBadge status={qc.result} showDot />
                                  </td>
                                  <td className="px-3 py-2 text-text-secondary">
                                    {qc.reworkNotes ?? "Lolos standar"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {reworkCount > 0 ? (
                          <Button
                            variant="accent"
                            className="w-full min-h-[46px]"
                            onClick={() => enterReworkStep(selectedStp)}
                          >
                            Lihat Rework dan QC Ulang
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            className="w-full min-h-[46px]"
                            onClick={() => setFlowStep("completed")}
                          >
                            Selesaikan STP
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* STEP 5: Rework dan QC Ulang */}
                {flowStep === "rework" && selectedStp && (
                  <div className="space-y-4">
                    <BackBar
                      title="Rework dan QC Ulang"
                      onBack={() => setFlowStep("qc_result")}
                    />
                    <form
                      onSubmit={handleSaveReworkQc}
                      className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4"
                    >
                      {selectedStp.qcChecks
                        .filter((q) => q.result === "REWORK")
                        .map((qc) => {
                          const entry = reworkInputs[qc.id] ?? {
                            rechecked: 1,
                            passed: 1,
                            stillRework: 0,
                          };
                          return (
                            <div
                              key={qc.id}
                              className="rounded-lg border border-border bg-canvas p-3.5 space-y-2.5"
                            >
                              <p className="font-mono text-xs font-semibold text-brand-dark">
                                {qc.order.orderCode} · {qc.itemSku}
                              </p>
                              {qc.reworkNotes && (
                                <p className="text-xs text-[#6C4212]">
                                  Kendala awal: {qc.reworkNotes}
                                </p>
                              )}
                              <div className="grid grid-cols-3 gap-2">
                                <Input
                                  label="Diperiksa ulang"
                                  type="number"
                                  min={0}
                                  value={String(entry.rechecked)}
                                  onChange={(e) =>
                                    setReworkInputs((prev) => ({
                                      ...prev,
                                      [qc.id]: {
                                        ...entry,
                                        rechecked: Math.max(0, Number(e.target.value)),
                                      },
                                    }))
                                  }
                                />
                                <Input
                                  label="Lolos"
                                  type="number"
                                  min={0}
                                  value={String(entry.passed)}
                                  onChange={(e) =>
                                    setReworkInputs((prev) => ({
                                      ...prev,
                                      [qc.id]: {
                                        ...entry,
                                        passed: Math.max(0, Number(e.target.value)),
                                      },
                                    }))
                                  }
                                />
                                <Input
                                  label="Masih rework"
                                  type="number"
                                  min={0}
                                  value={String(entry.stillRework)}
                                  onChange={(e) =>
                                    setReworkInputs((prev) => ({
                                      ...prev,
                                      [qc.id]: {
                                        ...entry,
                                        stillRework: Math.max(0, Number(e.target.value)),
                                      },
                                    }))
                                  }
                                />
                              </div>
                            </div>
                          );
                        })}

                      <Textarea
                        label="Catatan QC ulang"
                        placeholder="Contoh: Jarum sudah disetel ulang dan lolos uji 10 menit"
                        value={reworkNotes}
                        onChange={(e) => setReworkNotes(e.target.value)}
                      />

                      <Button
                        type="submit"
                        className="w-full min-h-[46px]"
                        loading={submitting}
                      >
                        Simpan Hasil QC Ulang
                      </Button>
                    </form>
                  </div>
                )}

                {/* STEP 6: STP Selesai */}
                {flowStep === "completed" && selectedStp && (
                  <div className="rounded-xl border border-border bg-surface p-6 text-center shadow-card space-y-4">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E2F3EC] text-status-success">
                      <CheckCircle2 className="h-8 w-8" />
                    </div>
                    <div>
                      <p className="font-mono text-xs font-semibold text-brand-dark">
                        {selectedStp.stpCode}
                      </p>
                      <h2 className="mt-1 text-lg font-semibold text-text-primary">
                        STP Selesai · Seluruh produk lolos QC
                      </h2>
                      <p className="mt-1 text-xs text-text-secondary">
                        Seluruh pesanan telah otomatis diteruskan ke antrean Tim Packing.
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 rounded-lg bg-canvas p-3 text-xs">
                      <div>
                        <p className="text-text-secondary">Total pesanan</p>
                        <p className="mt-0.5 font-mono text-base font-semibold text-text-primary">
                          {selectedStp.orders.length}
                        </p>
                      </div>
                      <div>
                        <p className="text-text-secondary">Diproduksi</p>
                        <p className="mt-0.5 font-mono text-base font-semibold text-action-primary">
                          {selectedStp.orders.reduce((s, o) => s + o.assembledQty, 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-text-secondary">Lolos QC</p>
                        <p className="mt-0.5 font-mono text-base font-semibold text-status-success">
                          {selectedStp.qcChecks.filter((q) => q.result === "LOLOS").length}
                        </p>
                      </div>
                    </div>
                    <Button
                      className="w-full min-h-[46px]"
                      onClick={() => {
                        setStpMode("riwayat");
                        setFlowStep("list");
                      }}
                    >
                      Lihat Riwayat STP
                    </Button>
                  </div>
                )}

                {/* STEP 7: Detail Riwayat STP */}
                {flowStep === "history_detail" && selectedStp && (
                  <div className="space-y-4">
                    <BackBar
                      title="Detail Riwayat STP"
                      onBack={() => setFlowStep("list")}
                    />
                    <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-sm font-semibold text-brand-dark">
                            {selectedStp.stpCode}
                          </p>
                          <p className="text-xs text-text-secondary">
                            {formatDate(selectedStp.productionDate)} · {selectedStp.orders.length}{" "}
                            pesanan
                          </p>
                        </div>
                        <StatusBadge status={selectedStp.status} showDot />
                      </div>
                      <div className="divide-y divide-border border-t border-border text-xs">
                        {selectedStp.qcChecks.map((qc) => (
                          <div key={qc.id} className="py-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-brand-dark">
                                {qc.order.orderCode} · {qc.itemSku}
                              </span>
                              <StatusBadge status={qc.result} />
                            </div>
                            <p className="mt-1 text-text-secondary">
                              Pemeriksa: {qc.checkedBy ?? "Agus Wijaya"} · Rework: {qc.reworkCount}x{" "}
                              {qc.checkedAt ? `· ${formatDateTime(qc.checkedAt)}` : ""}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ==================== TAB 3: QC 10 MENIT ==================== */}
            {tab === "qc" && (
              <section className="space-y-4">
                <div className="rounded-xl border border-border bg-surface p-4 shadow-card">
                  <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                    <ShieldCheck className="h-4 w-4 text-action-primary" />
                    Uji Mesin Jam 10 Menit & Rework
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">
                    Jalankan timer 10 menit sebelum meloloskan pesanan ke antrean Packing.
                  </p>
                </div>

                {allActiveQc.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {allActiveQc.map((qc) => {
                      const timer = formatCountdown(qc.clockTestStartedAt, nowMs);
                      return (
                        <div
                          key={qc.id}
                          className="rounded-xl border border-border bg-surface p-4 shadow-card"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-semibold text-text-primary">
                                {qc.order.orderCode} · {qc.itemSku}
                              </p>
                              <p className="truncate text-xs text-text-secondary">
                                {qc.order.customerName}
                              </p>
                            </div>
                            <StatusBadge status={qc.result} showDot />
                          </div>

                          <div className="mt-3 flex items-center justify-between rounded-lg border border-border bg-canvas px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4 text-action-primary" />
                              <div>
                                <p className="text-xs text-text-secondary">Uji 10 Menit</p>
                                <p className="font-mono text-sm font-semibold text-text-primary">
                                  {timer.label}
                                </p>
                              </div>
                            </div>
                            {qc.result !== "LOLOS" && !qc.clockTestStartedAt && (
                              <Button
                                size="sm"
                                variant="secondary"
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
                              className="mt-3 w-full min-h-[42px]"
                              onClick={() => {
                                setQcModalRow(qc);
                                setClockPassed(true);
                                setVisualPassed(true);
                                setModalReworkNotes(qc.reworkNotes ?? "");
                              }}
                            >
                              Keputusan QC
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    title="Belum ada antrean QC"
                    description="Catat hasil perakitan di menu STP agar pesanan masuk ke QC."
                  />
                )}
              </section>
            )}

            {/* ==================== TAB 4: STOK & PO ==================== */}
            {tab === "stok" && (
              <div className="space-y-5">
                <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {(data?.materials ?? []).map((mat) => (
                    <div
                      key={mat.id}
                      className="rounded-xl border border-border bg-surface p-4 shadow-card flex items-start justify-between gap-2"
                    >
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
                  ))}
                </section>

                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-text-primary">
                    Penerimaan PO Bahan Perakitan
                  </h2>
                  {(data?.purchaseOrders ?? []).length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {data!.purchaseOrders.map((po) => (
                        <div
                          key={po.id}
                          className="rounded-xl border border-border bg-surface p-4 shadow-card"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-semibold text-brand-dark">
                                {po.poCode}
                              </p>
                              <p className="truncate text-xs text-text-secondary">
                                {po.supplierName} · {formatRupiah(po.totalAmount)}
                              </p>
                            </div>
                            <StatusBadge status={po.status} />
                          </div>
                          {po.status !== "SELESAI" && po.status !== "DIBATALKAN" && (
                            <Button
                              size="sm"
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
                      description="PO bahan perakitan yang dikirim supplier akan tampil di sini."
                    />
                  )}
                </section>
              </div>
            )}

            {/* ==================== TAB 5: LAINNYA ==================== */}
            {tab === "lainnya" && (
              <div className="space-y-4">
                <div className="w-full max-w-full overflow-x-auto pb-0.5">
                  <Tabs
                    layoutId="l2-more-tabs"
                    activeId={moreSub}
                    onChange={(id) => setMoreSub(id as Lini2MoreSub)}
                    items={[
                      { id: "produk", label: "Produk" },
                      { id: "pengadaan", label: "Ajukan Pengadaan" },
                      { id: "persediaan", label: "LP-STOK-L2" },
                      { id: "absensi", label: "Absensi" },
                      { id: "aktivitas", label: "Aktivitas" },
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
                        label="Catatan"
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
                        className="rounded-xl border border-border bg-surface p-4 shadow-card text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-brand-dark">
                            {rep.reportCode}
                          </span>
                          <StatusBadge status={rep.status} />
                        </div>
                        <p className="mt-1 text-text-primary">{rep.notes}</p>
                      </div>
                    ))}
                  </div>
                )}

                {moreSub === "absensi" && (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {(data?.employees ?? []).map((emp) => {
                      const cur = emp.todayAttendance?.status ?? "";
                      return (
                        <div
                          key={emp.id}
                          className="rounded-xl border border-border bg-surface p-4 shadow-card"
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
                            <StatusBadge
                              status={cur || "PENDING"}
                              label={cur ? undefined : "Belum Absen"}
                              showDot
                            />
                          </div>
                          <div className="mt-3 grid grid-cols-4 gap-1.5">
                            {(["HADIR", "TERLAMBAT", "IZIN", "SAKIT"] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                disabled={busyId === emp.id}
                                onClick={() => void handleAttendance(emp.id, st)}
                                className={cn(
                                  "min-h-[40px] rounded-md border text-xs font-medium",
                                  cur === st
                                    ? "border-action-primary bg-action-primary text-white font-semibold"
                                    : "border-border-input bg-canvas text-text-primary hover:bg-subtle"
                                )}
                              >
                                {st === "TERLAMBAT" ? "Telat" : st[0] + st.slice(1).toLowerCase()}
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
                    {(data?.activityLogs ?? []).length > 0 ? (
                      <div className="divide-y divide-border">
                        {data!.activityLogs.map((a) => (
                          <div key={a.id} className="py-3 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-semibold text-text-primary">
                                {a.action} {a.targetCode ? `· ${a.targetCode}` : ""}
                              </p>
                              <span className="text-text-secondary">
                                {formatDateTime(a.createdAt)}
                              </span>
                            </div>
                            <p className="mt-0.5 text-text-secondary">
                              {a.actorName} {a.details ? `— ${a.details}` : ""}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        icon={<History className="h-5 w-5" />}
                        title="Belum ada aktivitas Lini 2"
                        description="Log perakitan & QC akan tampil di sini."
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      )}

      {/* Modal: QC 10 Menit (from QC tab) */}
      <Modal
        open={Boolean(qcModalRow)}
        onClose={() => setQcModalRow(null)}
        title="Pemeriksaan QC 10 Menit"
        description={qcModalRow ? `${qcModalRow.order.orderCode} · ${qcModalRow.itemSku}` : undefined}
      >
        <div className="space-y-3">
          <label className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-medium text-text-primary">
            <input
              type="checkbox"
              checked={clockPassed}
              onChange={(e) => setClockPassed(e.target.checked)}
              className="h-4 w-4 accent-action-primary"
            />
            Uji jalan mesin jam 10 menit akurat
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
            label="Catatan Rework"
            value={modalReworkNotes}
            onChange={(e) => setModalReworkNotes(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2 pt-2">
            <Button
              variant="accent"
              className="min-h-[44px]"
              loading={submitting}
              onClick={() => void handleSubmitModalQc("REWORK")}
            >
              <RotateCcw className="h-4 w-4" />
              Perlu Rework
            </Button>
            <Button
              variant="primary"
              className="min-h-[44px]"
              loading={submitting}
              onClick={() => void handleSubmitModalQc("LOLOS")}
            >
              <CheckCircle2 className="h-4 w-4" />
              Lolos QC
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: Terima PO */}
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
            label="Catatan Kerusakan"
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
