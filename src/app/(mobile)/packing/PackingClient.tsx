"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Box,
  Truck,
  CheckCircle2,
  RefreshCw,
  PackageCheck,
  ShieldCheck,
  FileText,
  History,
  Printer,
  Users,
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
} from "@/components/ui";
import type { SessionUser } from "@/lib/auth";
import { cn, formatDate, formatDateTime, formatRupiah } from "@/lib/utils";

type PackingTab = "dashboard" | "antrean" | "resi" | "lainnya";
type PackingMoreSub = "bahan" | "absensi" | "riwayat" | "aktivitas" | "ringkasan";
const COURIERS = ["SPX", "JNE", "J&T"] as const;

interface PackingItemRow {
  id: string;
  itemName: string;
  sku: string;
  qty: number;
  packed: boolean;
  bubbleWrapUsed: boolean;
  boxType: string | null;
}

interface PackingTaskRow {
  id: string;
  orderId: string;
  status: string;
  packageCount: number;
  courier: string | null;
  trackingNumber: string | null;
  resiPrinted: boolean;
  resiPrintedAt: string | null;
  dropOffAt: string | null;
  dropOffLocation: string | null;
  notes: string | null;
  createdAt: string;
  needsWoodenCrate: boolean;
  sourceType: "LINI_2" | "STOK_JADI" | "GABUNGAN";
  order: {
    orderCode: string;
    marketplaceOrderNo: string | null;
    channel: string;
    customerName: string;
    shippingAddress: string | null;
    notes: string | null;
  };
  items: PackingItemRow[];
}

interface PackingMaterialCheck {
  id: string;
  sku: string;
  name: string;
  unit: string;
  rawRolls?: number;
  metersPerRoll?: number;
  needed: number;
  available: number;
  diff: number;
  sufficient: boolean;
}

interface PackingPoRow {
  id: string;
  poCode: string;
  supplierName: string;
  totalAmount: number;
  status: string;
  expectedDate: string | null;
  receivedDate: string | null;
  receivedGoodQty: number | null;
  receivedDamagedQty: number | null;
  procurement: {
    qtyRequested: number;
    material: { id: string; sku: string; name: string; unit: string; stock: number };
  } | null;
}

interface PackingEmployeeRow {
  id: string;
  empCode: string;
  name: string;
  position: string;
  todayAttendance: {
    id: string;
    status: string;
    checkIn: string | null;
  } | null;
}

interface AttendanceLogRow {
  id: string;
  date: string;
  status: string;
  checkIn: string | null;
  employee: { name: string; empCode: string; position: string };
}

interface ActivityLogRow {
  id: string;
  actorName: string;
  action: string;
  targetCode: string | null;
  details: string | null;
  createdAt: string;
}

interface PackingPayload {
  activeQueue: PackingTaskRow[];
  readyDropOff: PackingTaskRow[];
  history: PackingTaskRow[];
  materialValidation: PackingMaterialCheck[];
  packingPOs: PackingPoRow[];
  activityLogs: ActivityLogRow[];
  employees: PackingEmployeeRow[];
  recentAttendances: AttendanceLogRow[];
  dailySummary: {
    todayShippedCount: number;
    woodenCrateQueueCount: number;
    printedTotalCount: number;
  };
  kpis: {
    queueCount: number;
    readyDropOffCount: number;
    shippedCount: number;
    totalPendingUnits: number;
    unprintedResiCount: number;
    openPoCount: number;
  };
}

const SOURCE_LABELS: Record<PackingTaskRow["sourceType"], string> = {
  LINI_2: "Sumber: Lini 2",
  STOK_JADI: "Sumber: Stok Jadi",
  GABUNGAN: "Sumber: Gabungan",
};

export function PackingClient({ user }: { user: SessionUser | null }) {
  const [tab, setTab] = React.useState<PackingTab>("dashboard");
  const [moreSub, setMoreSub] = React.useState<PackingMoreSub>("bahan");
  const [data, setData] = React.useState<PackingPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  // Confirm Packing Modal
  const [packTask, setPackTask] = React.useState<PackingTaskRow | null>(null);
  const [conditionOk, setConditionOk] = React.useState(true);
  const [customResiSeparate, setCustomResiSeparate] = React.useState(false);
  const [packCourier, setPackCourier] = React.useState("SPX");
  const [packResi, setPackResi] = React.useState("");
  const [packCount, setPackCount] = React.useState("1");
  const [packNotes, setPackNotes] = React.useState("");

  // Confirm Drop-Off Modal
  const [dropTask, setDropTask] = React.useState<PackingTaskRow | null>(null);
  const [dropCourier, setDropCourier] = React.useState("SPX");
  const [dropResi, setDropResi] = React.useState("");
  const [dropLocation, setDropLocation] = React.useState("Agen SPX Buah Batu");
  const [handoverNote, setHandoverNote] = React.useState("");

  // Resi & Cetak
  const [selectedResiIds, setSelectedResiIds] = React.useState<string[]>([]);
  const [printPreviewTasks, setPrintPreviewTasks] = React.useState<PackingTaskRow[]>([]);

  // Receive PO Kemasan Modal
  const [poModal, setPoModal] = React.useState<PackingPoRow | null>(null);
  const [poGoodQty, setPoGoodQty] = React.useState("0");
  const [poDamagedQty, setPoDamagedQty] = React.useState("0");
  const [poDamageNotes, setPoDamageNotes] = React.useState("");

  const [submitting, setSubmitting] = React.useState(false);

  const fetchData = React.useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/produksi/packing", { cache: "no-store" });
      const json = (await res.json()) as PackingPayload & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat data Packing.");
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

  const handleToggleItem = async (itemId: string, nextPacked: boolean) => {
    setBusyId(itemId);
    try {
      const res = await fetch("/api/produksi/packing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_item",
          packingItemId: itemId,
          packed: nextPacked,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memperbarui checklist item.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui item.");
    } finally {
      setBusyId(null);
    }
  };

  const openPackModal = (task: PackingTaskRow) => {
    setPackTask(task);
    setConditionOk(true);
    setCustomResiSeparate(Boolean(task.order.notes?.toLowerCase().includes("custom")));
    setPackCourier(task.courier ?? "SPX");
    setPackResi(task.trackingNumber ?? "");
    setPackCount(String(task.packageCount || 1));
    setPackNotes(task.needsWoodenCrate ? "Gunakan Packing Kayu untuk Cermin" : "");
  };

  const handleConfirmPacked = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!packTask) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/packing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_packed",
          packingTaskId: packTask.id,
          courier: packCourier,
          trackingNumber: packResi,
          packageCount: Number(packCount),
          customResiSeparate,
          notes: packNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal konfirmasi kemas.");
      setPackTask(null);
      showNotice("Paket siap drop-off & stok Kardus, Bubble Wrap (meter), Busa Sudut terpotong.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal konfirmasi kemas.");
    } finally {
      setSubmitting(false);
    }
  };

  const openDropModal = (task: PackingTaskRow) => {
    const c = task.courier ?? "SPX";
    setDropTask(task);
    setDropCourier(c);
    setDropResi(task.trackingNumber ?? "");
    setDropLocation(
      c === "JNE"
        ? "Counter JNE Soekarno Hatta"
        : c === "J&T"
          ? "Drop Point J&T Buah Batu"
          : "Agen SPX Express Bandung"
    );
    setHandoverNote("");
  };

  const handleConfirmDropOff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dropTask) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/packing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_dropoff",
          packingTaskId: dropTask.id,
          courier: dropCourier,
          trackingNumber: dropResi,
          dropOffLocation: dropLocation,
          handoverNote,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        trackingNumber?: string;
        settledDirectly?: boolean;
      };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencatat drop-off.");
      setDropTask(null);
      showNotice(
        json.settledDirectly
          ? `Drop-off ${dropCourier} selesai · Pemasukan langsung tercatat di Keuangan.`
          : `Drop-off ${dropCourier} selesai · Resi ${json.trackingNumber ?? "tercatat"}.`
      );
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat drop-off.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPrintResi = async () => {
    if (printPreviewTasks.length === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/packing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_resi_printed",
          packingTaskIds: printPreviewTasks.map((t) => t.id),
        }),
      });
      const json = (await res.json()) as { error?: string; printedCount?: number };
      if (!res.ok) throw new Error(json.error ?? "Gagal menandai resi tercetak.");
      if (typeof window !== "undefined") {
        window.print();
      }
      setPrintPreviewTasks([]);
      setSelectedResiIds([]);
      showNotice(`${json.printedCount ?? 1} label resi ditandai Resi Dicetak.`);
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencetak resi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReceivePo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poModal) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/packing", {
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
      if (!res.ok) throw new Error(json.error ?? "Gagal menerima PO kemasan.");
      setPoModal(null);
      showNotice("PO kemasan diterima, stok bertambah & tagihan prorata otomatis dibuat di Keuangan.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses PO kemasan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAttendance = async (employeeId: string, status: string) => {
    setBusyId(employeeId);
    try {
      const res = await fetch("/api/produksi/packing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "record_attendance", employeeId, status }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencatat absensi.");
      showNotice("Absensi staf Packing tersimpan.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat absensi.");
    } finally {
      setBusyId(null);
    }
  };

  const printableTasks = React.useMemo(
    () => [...(data?.activeQueue ?? []), ...(data?.readyDropOff ?? [])],
    [data]
  );

  const toggleSelectResi = (id: string) => {
    setSelectedResiIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const queueCols =
    (data?.activeQueue.length ?? 0) >= 2 ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1";
  const dropCols =
    (data?.readyDropOff.length ?? 0) >= 2 ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1";
  const historyCols =
    (data?.history.length ?? 0) >= 2 ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1";

  return (
    <MobileShell
      role="PACKING"
      user={user}
      activeTab={tab}
      onTabChange={(id) => setTab(id as PackingTab)}
      title="Tim Packing & Pengiriman"
      subtitle="Dashboard packing, antrean kemas, cetak resi satuan/massal, dan bahan kemasan"
      headerRight={
        <button
          type="button"
          onClick={() => void fetchData()}
          aria-label="Muat ulang data Packing"
          className="inline-flex h-9 w-9 lg:h-10 lg:w-auto lg:px-3.5 items-center justify-center gap-2 rounded-md border border-white/25 bg-white/10 text-white hover:bg-white/20 lg:border-border-input lg:bg-surface lg:text-text-primary lg:hover:bg-subtle text-xs font-medium transition-colors"
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          <span className="hidden lg:inline">Muat Ulang</span>
        </button>
      }
    >
      {/* 4-Column Responsive KPI Strip */}
      <section
        aria-label="Ringkasan Packing"
        className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4 min-w-0"
      >
        <div className="min-w-0 rounded-xl border border-action-primary/40 bg-[#F4F9F9] p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Antrean Kemas</p>
          <p className="mt-1.5 text-2xl font-semibold text-action-primary tabular-nums">
            <AnimatedNumber value={data?.kpis.queueCount ?? 0} />
          </p>
          <p className="mt-1 text-xs text-text-secondary truncate">
            {data?.kpis.totalPendingUnits ?? 0} unit perlu dikemas
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Resi Belum Dicetak</p>
          <p className="mt-1.5 text-2xl font-semibold text-text-primary tabular-nums">
            <AnimatedNumber value={data?.kpis.unprintedResiCount ?? 0} />
          </p>
          <p className="mt-1 text-xs text-text-secondary truncate">Siap cetak satuan/massal</p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Siap Drop-Off</p>
          <p className="mt-1.5 text-2xl font-semibold text-action-accent tabular-nums">
            <AnimatedNumber value={data?.kpis.readyDropOffCount ?? 0} />
          </p>
          <p className="mt-1 text-xs text-text-secondary truncate">Menunggu serah kurir</p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card">
          <p className="text-xs font-medium text-text-secondary truncate">Drop-Off Selesai</p>
          <p className="mt-1.5 text-2xl font-semibold text-status-success tabular-nums">
            <AnimatedNumber value={data?.kpis.shippedCount ?? 0} />
          </p>
          <p className="mt-1 text-xs text-text-secondary truncate">Tercatat dengan resi</p>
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            {[1, 2].map((n) => (
              <div key={n} className="h-44 animate-pulse rounded-xl bg-subtle" />
            ))}
          </div>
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
                {/* ==================== TAB 1: DASHBOARD PACKING ==================== */}
                {tab === "dashboard" && (
                  <>
                    <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
                      <h2 className="text-base font-semibold text-text-primary">
                        Ringkasan Operasional Packing Hari Ini
                      </h2>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        Pantau antrean lulus QC, paket cermin (Packing Kayu), dan pengiriman kurir mandiri.
                      </p>

                      {(data?.dailySummary.woodenCrateQueueCount ?? 0) > 0 && (
                        <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#E3C29B] bg-[#FBF1E3] px-3 py-2.5 text-xs font-medium text-[#6C4212]">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          <span>
                            {data?.dailySummary.woodenCrateQueueCount} pesanan cermin dalam antrean memerlukan{" "}
                            <strong>Packing Kayu</strong>.
                          </span>
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button size="md" variant="primary" onClick={() => setTab("antrean")}>
                          <Box className="h-4 w-4" />
                          Buka Antrean Kemas ({data?.kpis.queueCount ?? 0})
                        </Button>
                        <Button size="md" variant="secondary" onClick={() => setTab("resi")}>
                          <Printer className="h-4 w-4" />
                          Cetak Resi ({data?.kpis.unprintedResiCount ?? 0})
                        </Button>
                        <Button
                          size="md"
                          variant="secondary"
                          onClick={() => {
                            setMoreSub("bahan");
                            setTab("lainnya");
                          }}
                        >
                          Bahan & PO ({data?.kpis.openPoCount ?? 0})
                        </Button>
                      </div>
                    </section>

                    {/* Quick preview of active queue */}
                    {data?.activeQueue && data.activeQueue.length > 0 && (
                      <section className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-text-primary">
                            Prioritas Antrean Kemas
                          </h3>
                          <button
                            type="button"
                            onClick={() => setTab("antrean")}
                            className="text-xs font-semibold text-action-primary hover:underline"
                          >
                            Lihat Semua
                          </button>
                        </div>
                        <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                          {data.activeQueue.slice(0, 4).map((t) => (
                            <div
                              key={t.id}
                              className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-brand-dark">
                                    {t.order.orderCode}
                                  </span>
                                  <ChannelTag channel={t.order.channel} />
                                  <StatusBadge status="INFO" label={SOURCE_LABELS[t.sourceType]} />
                                  {t.needsWoodenCrate && (
                                    <StatusBadge status="MENDESAK" label="Packing Kayu" />
                                  )}
                                </div>
                                <p className="mt-1 truncate text-sm font-medium text-text-primary">
                                  {t.order.customerName}
                                </p>
                              </div>
                              <Button
                                size="sm"
                                variant="primary"
                                className="shrink-0"
                                onClick={() => openPackModal(t)}
                              >
                                Kemas
                              </Button>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                )}

                {/* ==================== TAB 2: ANTREAN KEMAS & DROP-OFF ==================== */}
                {tab === "antrean" && (
                  <>
                    <section className="space-y-3">
                      <h2 className="text-sm font-semibold text-text-primary">
                        Antrean Kemas ({data?.activeQueue.length ?? 0})
                      </h2>
                      {data?.activeQueue && data.activeQueue.length > 0 ? (
                        <div className={cn("grid gap-4", queueCols)}>
                          {data.activeQueue.map((task) => {
                            const packedCount = task.items.filter((i) => i.packed).length;
                            return (
                              <div
                                key={task.id}
                                className="min-w-0 flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-card"
                              >
                                <div>
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-mono text-xs font-semibold text-brand-dark">
                                          {task.order.orderCode}
                                        </span>
                                        <ChannelTag channel={task.order.channel} />
                                        <StatusBadge
                                          status="INFO"
                                          label={SOURCE_LABELS[task.sourceType]}
                                        />
                                        {task.needsWoodenCrate && (
                                          <StatusBadge status="MENDESAK" label="Packing Kayu" />
                                        )}
                                      </div>
                                      <p className="mt-1 truncate text-sm font-semibold text-text-primary">
                                        {task.order.customerName}
                                      </p>
                                    </div>
                                    <StatusBadge status={task.status} showDot />
                                  </div>

                                  {task.order.notes && (
                                    <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#FBF1E3] px-3 py-2 text-xs text-[#6C4212]">
                                      <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                      <span>Catatan: {task.order.notes}</span>
                                    </div>
                                  )}

                                  <div className="mt-3 divide-y divide-border border-y border-border">
                                    {task.items.map((item) => (
                                      <label
                                        key={item.id}
                                        className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 py-2.5 hover:bg-canvas/70 transition-colors"
                                      >
                                        <div className="flex min-w-0 items-center gap-2.5">
                                          <input
                                            type="checkbox"
                                            disabled={busyId === item.id}
                                            checked={item.packed}
                                            onChange={(e) =>
                                              void handleToggleItem(item.id, e.target.checked)
                                            }
                                            className="h-4 w-4 shrink-0 accent-action-primary"
                                          />
                                          <div className="min-w-0">
                                            <p
                                              className={cn(
                                                "truncate text-sm font-medium",
                                                item.packed
                                                  ? "line-through text-text-secondary"
                                                  : "text-text-primary"
                                              )}
                                            >
                                              {item.itemName}
                                            </p>
                                            <p className="font-mono text-xs text-text-secondary">
                                              {item.sku} · {item.qty} pcs ·{" "}
                                              {task.needsWoodenCrate
                                                ? "Packing Kayu"
                                                : item.boxType ?? "Dus 32x32"}
                                            </p>
                                          </div>
                                        </div>
                                      </label>
                                    ))}
                                  </div>
                                </div>

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs text-text-secondary">
                                    Tercek:{" "}
                                    <strong className="text-text-primary">
                                      {packedCount}/{task.items.length}
                                    </strong>{" "}
                                    item
                                  </span>
                                  <Button
                                    size="sm"
                                    variant="primary"
                                    className="min-h-[42px]"
                                    onClick={() => openPackModal(task)}
                                  >
                                    <PackageCheck className="h-4 w-4" />
                                    Konfirmasi Kemas
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <EmptyState
                          icon={<Box className="h-5 w-5" />}
                          title="Antrean kemas kosong"
                          description="Pesanan dari Lini 2 yang lulus QC 10 menit akan otomatis masuk ke antrean ini."
                        />
                      )}
                    </section>

                    {data?.readyDropOff && data.readyDropOff.length > 0 && (
                      <section className="space-y-3">
                        <h2 className="text-sm font-semibold text-text-primary">
                          Siap Drop-Off Kurir Mandiri ({data.readyDropOff.length})
                        </h2>
                        <div className={cn("grid gap-4", dropCols)}>
                          {data.readyDropOff.map((task) => (
                            <div
                              key={task.id}
                              className="min-w-0 flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-card"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-xs font-semibold text-brand-dark">
                                        {task.order.orderCode}
                                      </span>
                                      <ChannelTag channel={task.order.channel} />
                                    </div>
                                    <p className="mt-1 truncate text-sm font-semibold text-text-primary">
                                      {task.order.customerName}
                                    </p>
                                    <p className="mt-1 font-mono text-xs text-text-secondary">
                                      Kurir: {task.courier ?? "SPX"} · {task.packageCount} koli
                                      {task.trackingNumber ? ` · ${task.trackingNumber}` : ""}
                                    </p>
                                  </div>
                                  <StatusBadge status={task.status} />
                                </div>
                              </div>
                              <Button
                                size="md"
                                variant="accent"
                                className="mt-4 w-full min-h-[44px]"
                                onClick={() => openDropModal(task)}
                              >
                                <Truck className="h-4 w-4" />
                                Konfirmasi Drop-Off ({task.courier ?? "SPX"})
                              </Button>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                )}

                {/* ==================== TAB 3: RESI & CETAK ==================== */}
                {tab === "resi" && (
                  <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-sm font-semibold text-text-primary">
                          Daftar Resi & Cetak Label Pengiriman
                        </h2>
                        <p className="mt-0.5 text-xs text-text-secondary">
                          Pilih satu atau beberapa paket untuk cetak resi satuan maupun massal.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={selectedResiIds.length === 0}
                        onClick={() =>
                          setPrintPreviewTasks(
                            printableTasks.filter((t) => selectedResiIds.includes(t.id))
                          )
                        }
                      >
                        <Printer className="h-4 w-4" />
                        Cetak Massal ({selectedResiIds.length})
                      </Button>
                    </div>

                    {printableTasks.length > 0 ? (
                      <div className="mt-4 divide-y divide-border border-t border-border">
                        {printableTasks.map((task) => {
                          const checked = selectedResiIds.includes(task.id);
                          return (
                            <div
                              key={task.id}
                              className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <label className="flex min-w-0 cursor-pointer items-start gap-3">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleSelectResi(task.id)}
                                  className="mt-1 h-4 w-4 shrink-0 accent-action-primary"
                                />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-semibold text-brand-dark">
                                      {task.order.orderCode}
                                    </span>
                                    <ChannelTag channel={task.order.channel} />
                                    <StatusBadge
                                      status={task.resiPrinted ? "LOLOS" : "PENGAJUAN"}
                                      label={
                                        task.resiPrinted ? "Resi Dicetak" : "Belum Dicetak"
                                      }
                                    />
                                  </div>
                                  <p className="mt-1 truncate text-sm font-semibold text-text-primary">
                                    {task.order.customerName}
                                  </p>
                                  <p className="font-mono text-xs text-text-secondary">
                                    Kurir: {task.courier ?? "SPX"} · Resi:{" "}
                                    {task.trackingNumber ?? "Menunggu cetak"}
                                  </p>
                                </div>
                              </label>

                              <Button
                                size="sm"
                                variant="secondary"
                                className="shrink-0 min-h-[40px]"
                                onClick={() => setPrintPreviewTasks([task])}
                              >
                                <Printer className="h-4 w-4" />
                                Cetak Satuan
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="mt-4">
                        <EmptyState
                          icon={<Printer className="h-5 w-5" />}
                          title="Tidak ada paket aktif untuk cetak resi"
                          description="Paket yang masuk antrean kemas atau siap drop-off akan muncul di sini."
                        />
                      </div>
                    )}
                  </section>
                )}

                {/* ==================== TAB 4: LAINNYA (BAHAN & PO, ABSENSI, RIWAYAT, AKTIVITAS, RINGKASAN HARIAN) ==================== */}
                {tab === "lainnya" && (
                  <div className="space-y-4">
                    <div className="w-full max-w-full overflow-x-auto pb-0.5">
                      <Tabs
                        layoutId="packing-more-tabs"
                        activeId={moreSub}
                        onChange={(id) => setMoreSub(id as PackingMoreSub)}
                        items={[
                          { id: "bahan", label: "Bahan & PO", count: data?.kpis.openPoCount },
                          { id: "absensi", label: "Absensi" },
                          { id: "riwayat", label: "Riwayat Packing", count: data?.kpis.shippedCount },
                          { id: "aktivitas", label: "Aktivitas" },
                          { id: "ringkasan", label: "Ringkasan Harian" },
                        ]}
                      />
                    </div>

                    {moreSub === "bahan" && (
                      <div className="space-y-5">
                        <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
                          <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                            <ShieldCheck className="h-4 w-4 text-action-primary" />
                            Validasi Bahan Kemas Antrean Aktif
                          </div>
                          <p className="mt-1 text-xs text-text-secondary">
                            Kebutuhan untuk {data?.kpis.totalPendingUnits ?? 0} unit produk (Bubble Wrap dihitung dalam meter, 1 rol = 50m).
                          </p>

                          <div className="mt-4 divide-y divide-border border-t border-border">
                            {data?.materialValidation.map((mat) => (
                              <div
                                key={mat.id}
                                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="truncate text-sm font-semibold text-text-primary">
                                      {mat.name}
                                    </p>
                                    <StatusBadge
                                      status={mat.sufficient ? "LOLOS" : "REJECT"}
                                      label={mat.sufficient ? "Cukup" : "Kurang"}
                                    />
                                  </div>
                                  <p className="mt-0.5 font-mono text-xs text-text-secondary">
                                    {mat.sku} · Satuan {mat.unit}
                                    {mat.rawRolls !== undefined
                                      ? ` (${mat.rawRolls} rol @ ${mat.metersPerRoll}m)`
                                      : ""}
                                  </p>
                                </div>

                                <div className="grid grid-cols-3 gap-4 text-right sm:shrink-0">
                                  <div>
                                    <p className="text-xs text-text-secondary">Dibutuhkan</p>
                                    <p className="font-mono text-sm font-semibold text-text-primary tabular-nums">
                                      {mat.needed}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-text-secondary">Tersedia</p>
                                    <p className="font-mono text-sm font-semibold text-action-primary tabular-nums">
                                      {mat.available}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-text-secondary">Selisih</p>
                                    <p
                                      className={cn(
                                        "font-mono text-sm font-semibold tabular-nums",
                                        mat.diff >= 0 ? "text-status-success" : "text-status-danger"
                                      )}
                                    >
                                      {mat.diff >= 0 ? `+${mat.diff}` : mat.diff}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </section>

                        <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
                          <h2 className="text-sm font-semibold text-text-primary">
                            Penerimaan PO Bahan Kemasan
                          </h2>
                          <p className="mt-0.5 text-xs text-text-secondary">
                            Periksa jumlah baik dan rusak. Tagihan Keuangan otomatis diprorata jika ada barang rusak.
                          </p>

                          {data?.packingPOs && data.packingPOs.length > 0 ? (
                            <div className="mt-4 divide-y divide-border border-t border-border">
                              {data.packingPOs.map((po) => (
                                <div
                                  key={po.id}
                                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-xs font-semibold text-brand-dark">
                                        {po.poCode}
                                      </span>
                                      <StatusBadge status={po.status} showDot />
                                    </div>
                                    <p className="mt-1 text-sm font-semibold text-text-primary">
                                      {po.procurement?.material.name ?? "Bahan Kemasan"} (
                                      {po.procurement?.qtyRequested ?? 0}{" "}
                                      {po.procurement?.material.unit ?? "unit"})
                                    </p>
                                    <p className="text-xs text-text-secondary">
                                      {po.supplierName} · {formatRupiah(po.totalAmount)}
                                      {po.receivedDate
                                        ? ` · Diterima ${formatDate(po.receivedDate)}`
                                        : ""}
                                    </p>
                                  </div>

                                  {po.status !== "SELESAI" && po.status !== "DIBATALKAN" ? (
                                    <Button
                                      size="sm"
                                      variant="primary"
                                      className="shrink-0 min-h-[42px]"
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
                                  ) : (
                                    <span className="text-xs font-medium text-status-success">
                                      Baik: {po.receivedGoodQty ?? po.procurement?.qtyRequested ?? 0}{" "}
                                      · Rusak: {po.receivedDamagedQty ?? 0}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="mt-4">
                              <EmptyState
                                title="Belum ada PO kemasan"
                                description="Purchase Order untuk Kardus, Bubble Wrap, atau Busa Sudut akan muncul di sini."
                              />
                            </div>
                          )}
                        </section>
                      </div>
                    )}

                    {moreSub === "absensi" && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-4 shadow-card">
                          <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                            <Users className="h-4 w-4 text-action-primary" />
                            Absensi Harian Tim Packing
                          </div>
                          <span className="text-xs text-text-secondary">
                            {formatDate(new Date())}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {(data?.employees ?? []).map((emp) => {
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
                                  {(["HADIR", "TERLAMBAT", "IZIN", "SAKIT"] as const).map(
                                    (st) => (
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
                                    )
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {moreSub === "riwayat" && (
                      <>
                        {data?.history && data.history.length > 0 ? (
                          <div className={cn("grid gap-4", historyCols)}>
                            {data.history.map((task) => (
                              <div
                                key={task.id}
                                className="min-w-0 rounded-xl border border-border bg-surface p-5 shadow-card"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-mono text-xs font-semibold text-brand-dark">
                                      {task.order.orderCode}
                                    </p>
                                    <p className="mt-0.5 truncate text-sm font-semibold text-text-primary">
                                      {task.order.customerName}
                                    </p>
                                  </div>
                                  <StatusBadge status={task.status} />
                                </div>
                                <div className="mt-3 space-y-1 border-t border-border pt-3 text-xs text-text-secondary">
                                  <p>
                                    Kurir:{" "}
                                    <strong className="text-text-primary">
                                      {task.courier ?? "SPX"}
                                    </strong>{" "}
                                    · Resi:{" "}
                                    <span className="font-mono">{task.trackingNumber ?? "—"}</span>
                                  </p>
                                  <p>
                                    Lokasi: {task.dropOffLocation ?? "Counter Kurir"} ·{" "}
                                    {formatDateTime(task.dropOffAt)}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <EmptyState
                            icon={<History className="h-5 w-5" />}
                            title="Belum ada riwayat pengiriman"
                            description="Paket yang telah di-drop-off ke SPX, JNE, atau J&T akan tercatat di sini."
                          />
                        )}
                      </>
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
                            title="Belum ada log aktivitas Packing"
                            description="Setiap cetak resi, konfirmasi kemas, dan drop-off akan tercatat di sini."
                          />
                        )}
                      </div>
                    )}

                    {moreSub === "ringkasan" && (
                      <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3">
                        <h3 className="text-sm font-semibold text-text-primary">
                          Ringkasan Harian Packing · {formatDate(new Date())}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div className="rounded-lg bg-canvas p-3">
                            <p className="text-text-secondary">Terkirim Hari Ini</p>
                            <p className="mt-1 font-mono text-lg font-semibold text-status-success">
                              {data?.dailySummary.todayShippedCount ?? 0} paket
                            </p>
                          </div>
                          <div className="rounded-lg bg-canvas p-3">
                            <p className="text-text-secondary">Total Resi Tercetak</p>
                            <p className="mt-1 font-mono text-lg font-semibold text-text-primary">
                              {data?.dailySummary.printedTotalCount ?? 0} label
                            </p>
                          </div>
                          <div className="rounded-lg bg-canvas p-3">
                            <p className="text-text-secondary">Antrean Packing Kayu</p>
                            <p className="mt-1 font-mono text-lg font-semibold text-action-accent">
                              {data?.dailySummary.woodenCrateQueueCount ?? 0} cermin
                            </p>
                          </div>
                        </div>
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
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-text-primary">
                  Validasi Bahan Kemas
                </h2>
                <span className="font-mono text-xs text-text-secondary">
                  {data?.kpis.totalPendingUnits ?? 0} unit
                </span>
              </div>
              <p className="mt-1 text-xs text-text-secondary">
                Stok aktual Bubble Wrap (meter), Kardus, dan Busa Sudut.
              </p>

              <div className="mt-3 divide-y divide-border border-t border-border">
                {data?.materialValidation.map((mat) => (
                  <div key={mat.id} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-text-primary">
                          {mat.name}
                        </p>
                        <p className="font-mono text-xs text-text-secondary">
                          {mat.sku} · {mat.unit}
                        </p>
                      </div>
                      <StatusBadge
                        status={mat.sufficient ? "LOLOS" : "REJECT"}
                        label={mat.sufficient ? "Cukup" : "Kurang"}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-text-secondary tabular-nums">
                      <span>
                        Butuh: <strong className="text-text-primary">{mat.needed}</strong>
                      </span>
                      <span>
                        Ada: <strong className="text-action-primary">{mat.available}</strong>
                      </span>
                      <span
                        className={cn(
                          "font-mono font-semibold",
                          mat.diff >= 0 ? "text-status-success" : "text-status-danger"
                        )}
                      >
                        {mat.diff >= 0 ? `+${mat.diff}` : mat.diff}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
              <h3 className="text-sm font-semibold text-text-primary">
                Antrean Drop-Off Mandiri
              </h3>
              <p className="mt-1 text-xs text-text-secondary">
                {data?.readyDropOff.length ?? 0} paket menunggu serah terima ke agen SPX / JNE / J&T.
              </p>
              {data?.readyDropOff && data.readyDropOff.length > 0 ? (
                <div className="mt-3 divide-y divide-border border-t border-border">
                  {data.readyDropOff.slice(0, 3).map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-semibold text-brand-dark truncate">
                          {t.order.orderCode}
                        </p>
                        <p className="text-xs text-text-secondary truncate">
                          {t.courier ?? "SPX"} · {t.order.customerName}
                        </p>
                      </div>
                      <Button size="sm" variant="accent" onClick={() => openDropModal(t)}>
                        Drop-Off
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-text-secondary">
                  Belum ada paket siap drop-off.
                </p>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Modal: Konfirmasi Kemas */}
      <Modal
        open={Boolean(packTask)}
        onClose={() => setPackTask(null)}
        title="Konfirmasi Kemas & Cek Kondisi"
        description={
          packTask ? `${packTask.order.orderCode} · ${packTask.order.customerName}` : undefined
        }
      >
        <form onSubmit={handleConfirmPacked} className="space-y-3">
          <label className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-medium text-text-primary">
            <input
              type="checkbox"
              checked={conditionOk}
              onChange={(e) => setConditionOk(e.target.checked)}
              required
              className="h-4 w-4 accent-action-primary"
            />
            Kondisi fisik produk aman (bubble wrap, busa sudut{packTask?.needsWoodenCrate ? ", & packing kayu" : ""} terpasang)
          </label>

          <label className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-medium text-text-primary">
            <input
              type="checkbox"
              checked={customResiSeparate}
              onChange={(e) => setCustomResiSeparate(e.target.checked)}
              className="h-4 w-4 accent-action-accent"
            />
            Pesanan kustom — lampirkan label & resi kustom terpisah
          </label>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Kurir Drop-Off"
              value={packCourier}
              onChange={(e) => setPackCourier(e.target.value)}
            >
              {COURIERS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Input
              label="Jumlah Koli"
              type="number"
              min={1}
              value={packCount}
              onChange={(e) => setPackCount(e.target.value)}
            />
          </div>

          <Input
            label="Nomor Resi (opsional)"
            placeholder="Contoh: SPXID04928174"
            value={packResi}
            onChange={(e) => setPackResi(e.target.value)}
          />

          <Textarea
            label="Catatan Kemas"
            value={packNotes}
            onChange={(e) => setPackNotes(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPackTask(null)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              <CheckCircle2 className="h-4 w-4" />
              Siap Drop-Off
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Konfirmasi Drop-Off */}
      <Modal
        open={Boolean(dropTask)}
        onClose={() => setDropTask(null)}
        title="Konfirmasi Drop-Off Kurir Mandiri"
        description={
          dropTask ? `${dropTask.order.orderCode} · ${dropTask.order.customerName}` : undefined
        }
      >
        <form onSubmit={handleConfirmDropOff} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {COURIERS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setDropCourier(c)}
                className={cn(
                  "min-h-[44px] rounded-lg border text-xs font-semibold transition-colors",
                  dropCourier === c
                    ? "border-action-primary bg-action-primary text-white"
                    : "border-border-input bg-canvas text-text-primary hover:bg-subtle"
                )}
              >
                {c}
              </button>
            ))}
          </div>

          <Input
            label="Nomor Resi Pengiriman"
            placeholder="Scan atau ketik nomor resi"
            value={dropResi}
            onChange={(e) => setDropResi(e.target.value)}
          />

          <Input
            label="Lokasi Drop-Off / Agen"
            value={dropLocation}
            onChange={(e) => setDropLocation(e.target.value)}
            required
          />

          <Input
            label="Catatan Bukti Serah Terima (opsional)"
            placeholder="Contoh: Diterima petugas agen SPX a.n. Rian"
            value={handoverNote}
            onChange={(e) => setHandoverNote(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDropTask(null)}>
              Batal
            </Button>
            <Button type="submit" variant="accent" loading={submitting}>
              <Truck className="h-4 w-4" />
              Selesaikan Drop-Off
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Pratinjau Cetak Resi */}
      <Modal
        open={printPreviewTasks.length > 0}
        onClose={() => setPrintPreviewTasks([])}
        title={`Pratinjau Cetak Resi (${printPreviewTasks.length} paket)`}
        description="Periksa detail label pengiriman sebelum mencetak dan menandai Resi Dicetak."
      >
        <div className="space-y-3 max-h-[60vh] overflow-y-auto">
          {printPreviewTasks.map((t) => (
            <div
              key={t.id}
              className="rounded-lg border border-border-input bg-canvas p-3.5 text-xs space-y-1.5"
            >
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="font-mono font-bold text-brand-dark">
                  INTERIYOURS · {t.courier ?? "SPX"}
                </span>
                <span className="font-mono font-semibold text-text-primary">
                  {t.trackingNumber ?? t.order.orderCode}
                </span>
              </div>
              <p className="font-semibold text-text-primary">
                Penerima: {t.order.customerName}
              </p>
              <p className="text-text-secondary">
                Alamat: {t.order.shippingAddress ?? "Sesuai resi marketplace"}
              </p>
              <p className="font-mono text-text-secondary">
                Isi: {t.items.map((i) => `${i.itemName} x${i.qty}`).join(", ")} ({t.packageCount}{" "}
                koli)
              </p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setPrintPreviewTasks([])}>
            Batal
          </Button>
          <Button
            variant="primary"
            loading={submitting}
            onClick={() => void handleConfirmPrintResi()}
          >
            <Printer className="h-4 w-4" />
            Cetak & Tandai Tercetak
          </Button>
        </div>
      </Modal>

      {/* Modal: Terima PO Kemasan */}
      <Modal
        open={Boolean(poModal)}
        onClose={() => setPoModal(null)}
        title="Penerimaan PO Bahan Kemasan"
        description={
          poModal
            ? `${poModal.poCode} · ${poModal.procurement?.material.name ?? poModal.supplierName}`
            : undefined
        }
      >
        <form onSubmit={handleReceivePo} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={`Jumlah Baik (${poModal?.procurement?.material.unit ?? "unit"})`}
              type="number"
              min={0}
              step="0.5"
              value={poGoodQty}
              onChange={(e) => setPoGoodQty(e.target.value)}
              required
            />
            <Input
              label="Jumlah Rusak / Kurang"
              type="number"
              min={0}
              step="0.5"
              value={poDamagedQty}
              onChange={(e) => setPoDamagedQty(e.target.value)}
            />
          </div>
          <Textarea
            label="Catatan Kondisi Barang (opsional)"
            placeholder="Tagihan akan otomatis diprorata jika terdapat barang rusak."
            value={poDamageNotes}
            onChange={(e) => setPoDamageNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPoModal(null)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              <PackageCheck className="h-4 w-4" />
              Konfirmasi Terima PO
            </Button>
          </div>
        </form>
      </Modal>
    </MobileShell>
  );
}
