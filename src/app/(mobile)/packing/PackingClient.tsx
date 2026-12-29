"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ChevronRight,
  Box,
  Truck,
  CheckCircle2,
  RefreshCw,
  PackageCheck,
  Printer,
  Users,
  Search,
  Layers,
  History,
  Archive,
  Bell,
} from "lucide-react";
import { MobileShell } from "@/components/layout";
import {
  Button,
  Input,
  Textarea,
  StatusBadge,
  ChannelTag,
  Tabs,
  EmptyState,
  AnimatedNumber,
  STUDIO_EASE,
  useConfirm,
} from "@/components/ui";
import type { SessionUser } from "@/lib/auth";
import { cn, formatDate, formatDateTime, formatRupiah } from "@/lib/utils";
import { ShippingLabelCard } from "./ShippingLabelCard";

type PackingTab = "dashboard" | "antrean" | "resi" | "lainnya";
type AntreanFilter = "ALL" | "SIAP_PACKING" | "SIAP_KIRIM" | "MENUNGGU";
type MoreSection = null | "stok" | "po" | "absensi" | "aktivitas" | "ringkasan" | "notifikasi";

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
  todayAttendance: { id: string; status: string } | null;
}

interface AttendanceLogRow {
  id: string;
  date: string;
  status: string;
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

export function PackingClient({ user }: { user: SessionUser | null }) {
  const confirm = useConfirm();
  const [tab, setTab] = React.useState<PackingTab>("dashboard");
  const [data, setData] = React.useState<PackingPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Tab 2: Antrean Packing (02, 03 Detail Packing, 04 Riwayat Packing)
  const [antreanMode, setAntreanMode] = React.useState<"aktif" | "riwayat">("aktif");
  const [antreanSearch, setAntreanSearch] = React.useState("");
  const [antreanFilter, setAntreanFilter] = React.useState<AntreanFilter>("ALL");
  const [detailTaskId, setDetailTaskId] = React.useState<string | null>(null);
  const [chkSku, setChkSku] = React.useState(true);
  const [chkBox, setChkBox] = React.useState(true);
  const [chkLabel, setChkLabel] = React.useState(true);
  const [handoverProof, setHandoverProof] = React.useState("");

  // Tab 3: Resi (05 Daftar Resi, 06 Detail Resi, 07A Satuan, 07B Massal)
  const [resiView, setResiView] = React.useState<"list" | "detail" | "batch_print">("list");
  const [selectedResiTaskId, setSelectedResiTaskId] = React.useState<string | null>(null);
  const [selectedResiIds, setSelectedResiIds] = React.useState<string[]>([]);

  // Tab 4: Lainnya (09)
  const [moreSection, setMoreSection] = React.useState<MoreSection>(null);
  const [absensiMode, setAbsensiMode] = React.useState<"hari_ini" | "riwayat">("hari_ini");
  const [selectedPo, setSelectedPo] = React.useState<PackingPoRow | null>(null);
  const [poArrived, setPoArrived] = React.useState("0");
  const [poGood, setPoGood] = React.useState("0");
  const [poDamaged, setPoDamaged] = React.useState("0");
  const [poWrongSpec, setPoWrongSpec] = React.useState("0");
  const [poUnchecked, setPoUnchecked] = React.useState("0");
  const [poNotes, setPoNotes] = React.useState("");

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

  const handleTabChange = (next: string) => {
    setTab(next as PackingTab);
    setDetailTaskId(null);
    setResiView("list");
    setMoreSection(null);
    setSelectedPo(null);
  };

  const allActiveTasks = React.useMemo(
    () => [...(data?.activeQueue ?? []), ...(data?.readyDropOff ?? [])],
    [data]
  );

  const detailTask =
    allActiveTasks.find((t) => t.id === detailTaskId) ??
    data?.history.find((t) => t.id === detailTaskId) ??
    null;

  const selectedResiTask =
    allActiveTasks.find((t) => t.id === selectedResiTaskId) ?? allActiveTasks[0] ?? null;

  const filteredQueue = React.useMemo(() => {
    const q = antreanSearch.trim().toLowerCase();
    return allActiveTasks.filter((t) => {
      const matchFilter =
        antreanFilter === "ALL" ||
        (antreanFilter === "SIAP_PACKING" &&
          (t.status === "MENUNGGU" || t.status === "DIPACKING")) ||
        (antreanFilter === "SIAP_KIRIM" && t.status === "SIAP_DROPOFF") ||
        (antreanFilter === "MENUNGGU" && t.status === "MENUNGGU");
      const matchQ =
        !q ||
        t.order.orderCode.toLowerCase().includes(q) ||
        t.order.customerName.toLowerCase().includes(q) ||
        (t.trackingNumber?.toLowerCase().includes(q) ?? false);
      return matchFilter && matchQ;
    });
  }, [allActiveTasks, antreanFilter, antreanSearch]);

  const handleConfirmHandover = async (task: PackingTaskRow) => {
    const ok = await confirm({
      title: `Konfirmasi serah terima ${task.order?.orderCode ?? "paket"}?`,
      description:
        "Paket akan ditandai selesai dikemas, stok bahan kemas dipotong, dan status pesanan diperbarui.",
      confirmLabel: "Ya, Konfirmasi",
      tone: "warning",
    });
    if (!ok) return;
    setSubmitting(true);
    setError(null);
    try {
      if (task.status === "MENUNGGU" || task.status === "DIPACKING") {
        const res1 = await fetch("/api/produksi/packing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "confirm_packed",
            packingTaskId: task.id,
            courier: task.courier ?? "SPX",
            trackingNumber: task.trackingNumber ?? "",
            packageCount: task.packageCount || 1,
            notes: task.needsWoodenCrate ? "Packing kayu untuk cermin" : "",
          }),
        });
        if (!res1.ok) {
          const j = (await res1.json()) as { error?: string };
          throw new Error(j.error ?? "Gagal konfirmasi kemas.");
        }
      }

      const res2 = await fetch("/api/produksi/packing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_dropoff",
          packingTaskId: task.id,
          courier: task.courier ?? "SPX",
          trackingNumber: task.trackingNumber ?? "",
          dropOffLocation: `Agen ${task.courier ?? "SPX"} Bandung`,
          handoverNote: handoverProof || "Diserahkan ke kurir",
        }),
      });
      if (!res2.ok) {
        const j = (await res2.json()) as { error?: string };
        throw new Error(j.error ?? "Gagal konfirmasi serah terima kurir.");
      }
      setHandoverProof("");
      setDetailTaskId(null);
      showNotice("Serah terima kurir dikonfirmasi & stok bahan kemasan terpotong.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal konfirmasi serah terima.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintTasks = async (tasksToPrint: PackingTaskRow[]) => {
    if (tasksToPrint.length === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/packing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_resi_printed",
          packingTaskIds: tasksToPrint.map((t) => t.id),
        }),
      });
      if (!res.ok) throw new Error("Gagal menandai resi dicetak.");
      if (typeof window !== "undefined") window.print();
      setSelectedResiIds([]);
      showNotice(`${tasksToPrint.length} resi berhasil dicetak.`);
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencetak resi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitPoInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPo) return;
    setSubmitting(true);
    try {
      const totalBad = Number(poDamaged) + Number(poWrongSpec);
      const res = await fetch("/api/produksi/packing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "receive_po",
          poId: selectedPo.id,
          receivedGoodQty: Number(poGood),
          receivedDamagedQty: totalBad,
          damageNotes: [
            `Datang: ${poArrived}`,
            `Rusak: ${poDamaged}`,
            `Salah spek: ${poWrongSpec}`,
            `Belum diperiksa: ${poUnchecked}`,
            poNotes || null,
          ]
            .filter(Boolean)
            .join(" · "),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengirim hasil pemeriksaan PO.");
      setSelectedPo(null);
      showNotice("Hasil pemeriksaan barang tersimpan, stok bertambah & tagihan dibuat di Keuangan.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses PO.");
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
      if (!res.ok) throw new Error("Gagal mencatat absensi.");
      showNotice("Absensi staf Packing tersimpan.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat absensi.");
    } finally {
      setBusyId(null);
    }
  };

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
      role="PACKING"
      user={user}
      activeTab={tab}
      onTabChange={handleTabChange}
      title="Sistem Packing · Interiyours"
      subtitle="Antrean kemas, cetak resi barcode 100×150 mm, dan stok kemasan"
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
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-24 animate-pulse rounded-xl bg-subtle" />
            ))}
          </div>
          <div className="h-48 animate-pulse rounded-xl bg-subtle" />
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={`${tab}-${detailTaskId ?? "list"}-${resiView}-${moreSection ?? "root"}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: STUDIO_EASE }}
            className="space-y-5 min-w-0 max-w-full"
          >
            {/* ==================== TAB 1: 01 · DASHBOARD PACKING ==================== */}
            {tab === "dashboard" && (
              <>
                <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4 min-w-0">
                  <div className="min-w-0 rounded-xl border border-action-primary/40 bg-[#F4F9F9] p-4 shadow-card">
                    <p className="text-xs font-medium text-text-secondary truncate">
                      Siap dipacking
                    </p>
                    <p className="mt-1.5 text-2xl font-semibold text-action-primary tabular-nums">
                      <AnimatedNumber value={data?.kpis.queueCount ?? 0} />
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card">
                    <p className="text-xs font-medium text-text-secondary truncate">
                      Resi belum dicetak
                    </p>
                    <p className="mt-1.5 text-2xl font-semibold text-text-primary tabular-nums">
                      <AnimatedNumber value={data?.kpis.unprintedResiCount ?? 0} />
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card">
                    <p className="text-xs font-medium text-text-secondary truncate">
                      Siap dikirim
                    </p>
                    <p className="mt-1.5 text-2xl font-semibold text-action-accent tabular-nums">
                      <AnimatedNumber value={data?.kpis.readyDropOffCount ?? 0} />
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card">
                    <p className="text-xs font-medium text-text-secondary truncate">
                      Diserahkan ke kurir
                    </p>
                    <p className="mt-1.5 text-2xl font-semibold text-status-success tabular-nums">
                      <AnimatedNumber value={data?.kpis.shippedCount ?? 0} />
                    </p>
                  </div>
                </section>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start min-w-0">
                  {/* Aktivitas Terbaru */}
                  <section className="min-w-0 lg:col-span-8 rounded-xl border border-border bg-surface shadow-card overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3.5">
                      <h2 className="text-sm font-semibold text-text-primary">
                        Aktivitas terbaru
                      </h2>
                      <div className="flex items-center gap-3 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            setAntreanMode("aktif");
                            setTab("antrean");
                          }}
                          className="text-action-primary hover:underline"
                        >
                          Buka antrean →
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAntreanMode("riwayat");
                            setTab("antrean");
                          }}
                          className="text-text-secondary hover:text-text-primary hover:underline"
                        >
                          Buka riwayat →
                        </button>
                      </div>
                    </div>
                    <div className="divide-y divide-border">
                      {allActiveTasks.slice(0, 5).map((t) => (
                        <div
                          key={t.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-semibold text-brand-dark">
                                {t.order.orderCode}
                              </span>
                              <StatusBadge status={t.status} />
                            </div>
                            <p className="mt-0.5 text-text-secondary">
                              {t.order.customerName} · {t.courier ?? "SPX"}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setTab("antrean");
                              setDetailTaskId(t.id);
                            }}
                            className="shrink-0 font-semibold text-action-primary hover:underline"
                          >
                            Detail paket →
                          </button>
                        </div>
                      ))}
                      {allActiveTasks.length === 0 && (
                        <p className="px-4 py-5 text-xs text-text-secondary">
                          Semua antrean packing telah selesai diproses.
                        </p>
                      )}
                    </div>
                  </section>

                  {/* Ringkasan Harian */}
                  <aside className="min-w-0 lg:col-span-4 rounded-xl border border-border bg-surface p-5 shadow-card space-y-3">
                    <h2 className="text-sm font-semibold text-text-primary">Ringkasan harian</h2>
                    <p className="text-xs text-text-secondary">{formatDate(new Date())}</p>
                    <div className="divide-y divide-border border-y border-border text-xs">
                      <div className="flex items-center justify-between py-2.5">
                        <span className="text-text-secondary">Diserahkan hari ini</span>
                        <strong className="font-mono text-status-success">
                          {data?.dailySummary.todayShippedCount ?? 0} paket
                        </strong>
                      </div>
                      <div className="flex items-center justify-between py-2.5">
                        <span className="text-text-secondary">Resi tercetak</span>
                        <strong className="font-mono text-text-primary">
                          {data?.dailySummary.printedTotalCount ?? 0} label
                        </strong>
                      </div>
                      <div className="flex items-center justify-between py-2.5">
                        <span className="text-text-secondary">Packing kayu (cermin)</span>
                        <strong className="font-mono text-action-accent">
                          {data?.dailySummary.woodenCrateQueueCount ?? 0} paket
                        </strong>
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      className="w-full min-h-[42px]"
                      onClick={() => {
                        setTab("lainnya");
                        setMoreSection("ringkasan");
                      }}
                    >
                      Lihat ringkasan harian
                    </Button>
                  </aside>
                </div>
              </>
            )}

            {/* ==================== TAB 2: 02 ANTREAN / 03 DETAIL PACKING / 04 RIWAYAT ==================== */}
            {tab === "antrean" && (
              <>
                {detailTask ? (
                  <div className="space-y-4">
                    <BackBar
                      title="Detail Packing"
                      onBack={() => setDetailTaskId(null)}
                    />
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start min-w-0">
                      <div className="space-y-4 min-w-0 lg:col-span-7">
                        {/* SKU Card */}
                        <section className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-semibold text-brand-dark">
                                  {detailTask.order.orderCode}
                                </span>
                                <ChannelTag channel={detailTask.order.channel} />
                                {detailTask.needsWoodenCrate && (
                                  <StatusBadge status="MENDESAK" label="Packing kayu" />
                                )}
                              </div>
                              <p className="mt-1 text-sm font-semibold text-text-primary">
                                {detailTask.order.customerName}
                              </p>
                            </div>
                            <StatusBadge status={detailTask.status} showDot />
                          </div>

                          <div className="divide-y divide-border border-t border-border">
                            {detailTask.items.map((it) => (
                              <div
                                key={it.id}
                                className="flex items-center justify-between gap-2 py-2.5 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-medium text-text-primary">{it.itemName}</p>
                                  <p className="font-mono text-text-secondary">
                                    {it.sku} ·{" "}
                                    {detailTask.needsWoodenCrate
                                      ? "Packing kayu"
                                      : it.boxType ?? "Dus 32x32"}
                                  </p>
                                </div>
                                <span className="font-mono font-semibold text-text-primary">
                                  ×{it.qty}
                                </span>
                              </div>
                            ))}
                          </div>
                        </section>

                        {/* Resi Pengiriman Card */}
                        <section className="rounded-xl border border-border bg-surface p-5 shadow-card flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-text-primary">
                              Resi pengiriman
                            </p>
                            <p className="mt-0.5 font-mono text-xs text-text-secondary">
                              {detailTask.courier ?? "SPX"} ·{" "}
                              {detailTask.trackingNumber ?? detailTask.order.orderCode}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setSelectedResiTaskId(detailTask.id);
                              setTab("resi");
                              setResiView("detail");
                            }}
                          >
                            <Printer className="h-4 w-4" />
                            Cetak ulang resi
                          </Button>
                        </section>
                      </div>

                      <div className="space-y-4 min-w-0 lg:col-span-5">
                        {/* Pemeriksaan Paket (3 Checkmarks) */}
                        <section className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-2.5">
                          <h3 className="text-sm font-semibold text-text-primary">
                            Pemeriksaan paket
                          </h3>
                          <label className="flex min-h-[40px] items-center gap-2.5 text-xs text-text-primary">
                            <input
                              type="checkbox"
                              checked={chkSku}
                              onChange={(e) => setChkSku(e.target.checked)}
                              className="h-4 w-4 accent-action-primary"
                            />
                            SKU, varian, dan jumlah produk sesuai pesanan
                          </label>
                          <label className="flex min-h-[40px] items-center gap-2.5 text-xs text-text-primary">
                            <input
                              type="checkbox"
                              checked={chkBox}
                              onChange={(e) => setChkBox(e.target.checked)}
                              className="h-4 w-4 accent-action-primary"
                            />
                            Kardus, bubble wrap & pelindung sudut terpasang aman
                          </label>
                          <label className="flex min-h-[40px] items-center gap-2.5 text-xs text-text-primary">
                            <input
                              type="checkbox"
                              checked={chkLabel}
                              onChange={(e) => setChkLabel(e.target.checked)}
                              className="h-4 w-4 accent-action-primary"
                            />
                            Label resi pengiriman tercetak dan tertempel jelas
                          </label>
                        </section>

                        {/* Serah Terima Kurir */}
                        {detailTask.status !== "DROPOFF_SELESAI" && (
                          <section className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3">
                            <h3 className="text-sm font-semibold text-text-primary">
                              Serah terima kurir
                            </h3>
                            <Input
                              label="Bukti serah terima"
                              placeholder="Contoh: Diserahkan ke agen SPX a.n. Rian"
                              value={handoverProof}
                              onChange={(e) => setHandoverProof(e.target.value)}
                            />
                            <Button
                              variant="accent"
                              className="w-full min-h-[44px]"
                              disabled={!chkSku || !chkBox || !chkLabel}
                              loading={submitting}
                              onClick={() => void handleConfirmHandover(detailTask)}
                            >
                              <Truck className="h-4 w-4" />
                              Konfirmasi serah terima
                            </Button>
                          </section>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Tabs
                        layoutId="packing-antrean-mode"
                        activeId={antreanMode}
                        onChange={(id) => setAntreanMode(id as "aktif" | "riwayat")}
                        items={[
                          { id: "aktif", label: "Antrean Aktif", count: allActiveTasks.length },
                          {
                            id: "riwayat",
                            label: "Buka Riwayat Packing",
                            count: data?.history.length ?? 0,
                          },
                        ]}
                      />
                    </div>

                    {antreanMode === "aktif" ? (
                      <>
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="relative w-full sm:w-72">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                            <input
                              type="search"
                              value={antreanSearch}
                              onChange={(e) => setAntreanSearch(e.target.value)}
                              placeholder="Cari order / pelanggan / resi..."
                              className="h-10 w-full rounded-md border border-border-input bg-surface pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none"
                            />
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              [
                                { id: "ALL", label: "Semua" },
                                { id: "SIAP_PACKING", label: "Siap dipacking" },
                                { id: "SIAP_KIRIM", label: "Siap dikirim" },
                                { id: "MENUNGGU", label: "Menunggu" },
                              ] as const
                            ).map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => setAntreanFilter(f.id)}
                                className={cn(
                                  "min-h-[38px] rounded-md border px-3 text-xs font-medium",
                                  antreanFilter === f.id
                                    ? "border-brand-dark bg-brand-dark text-white"
                                    : "border-border-input bg-surface text-text-secondary"
                                )}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {filteredQueue.length > 0 ? (
                          <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                            {filteredQueue.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => {
                                  setDetailTaskId(t.id);
                                  setHandoverProof("");
                                }}
                                className="flex min-h-[72px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-canvas"
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-semibold text-brand-dark">
                                      {t.order.orderCode}
                                    </span>
                                    <ChannelTag channel={t.order.channel} />
                                    {t.needsWoodenCrate && (
                                      <StatusBadge status="MENDESAK" label="Packing kayu" />
                                    )}
                                  </div>
                                  <p className="mt-1 truncate text-sm font-semibold text-text-primary">
                                    {t.order.customerName}
                                  </p>
                                  <p className="text-xs text-text-secondary">
                                    {t.items.map((i) => `${i.itemName} ×${i.qty}`).join(", ")}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  <StatusBadge status={t.status} />
                                  <ChevronRight className="h-4 w-4 text-text-secondary" />
                                </div>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <EmptyState
                            icon={<Box className="h-5 w-5" />}
                            title="Tidak ada paket di antrean ini"
                            description="Ubah kata kunci pencarian atau pilih filter status lain."
                          />
                        )}
                      </>
                    ) : (
                      <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                        {(data?.history ?? []).length > 0 ? (
                          data!.history.map((t) => (
                            <div
                              key={t.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-mono font-semibold text-brand-dark">
                                  {t.order.orderCode} · {t.courier ?? "SPX"}
                                </p>
                                <p className="text-sm font-medium text-text-primary">
                                  {t.order.customerName}
                                </p>
                                <p className="text-text-secondary">
                                  Resi {t.trackingNumber ?? "—"} · {formatDateTime(t.dropOffAt)}
                                </p>
                              </div>
                              <StatusBadge status={t.status} />
                            </div>
                          ))
                        ) : (
                          <div className="p-4">
                            <EmptyState
                              title="Belum ada riwayat packing"
                              description="Paket yang telah diserahkan ke kurir akan muncul di sini."
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* ==================== TAB 3: 05 DAFTAR RESI / 06 DETAIL RESI / 07A-B CETAK ==================== */}
            {tab === "resi" && (
              <>
                {resiView === "detail" && selectedResiTask && (
                  <div className="space-y-4">
                    <BackBar
                      title="Detail Resi · Cetak Satuan"
                      onBack={() => setResiView("list")}
                    />
                    <div className="mx-auto max-w-md space-y-4">
                      <ShippingLabelCard
                        orderCode={selectedResiTask.order.orderCode}
                        courier={selectedResiTask.courier ?? "SPX"}
                        trackingNumber={
                          selectedResiTask.trackingNumber ?? selectedResiTask.order.orderCode
                        }
                        customerName={selectedResiTask.order.customerName}
                        shippingAddress={selectedResiTask.order.shippingAddress}
                        channel={selectedResiTask.order.channel}
                        packageCount={selectedResiTask.packageCount}
                        items={selectedResiTask.items}
                        needsWoodenCrate={selectedResiTask.needsWoodenCrate}
                      />
                      <Button
                        className="w-full min-h-[46px]"
                        loading={submitting}
                        onClick={() => void handlePrintTasks([selectedResiTask])}
                      >
                        <Printer className="h-4 w-4" />
                        Cetak Satuan (100 × 150 mm)
                      </Button>
                    </div>
                  </div>
                )}

                {resiView === "batch_print" && (
                  <div className="space-y-4">
                    <BackBar
                      title={`Cetak Massal (${selectedResiIds.length} label · 2-up)`}
                      onBack={() => setResiView("list")}
                    />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {allActiveTasks
                        .filter((t) => selectedResiIds.includes(t.id))
                        .map((t) => (
                          <ShippingLabelCard
                            key={t.id}
                            orderCode={t.order.orderCode}
                            courier={t.courier ?? "SPX"}
                            trackingNumber={t.trackingNumber ?? t.order.orderCode}
                            customerName={t.order.customerName}
                            shippingAddress={t.order.shippingAddress}
                            channel={t.order.channel}
                            packageCount={t.packageCount}
                            items={t.items}
                            needsWoodenCrate={t.needsWoodenCrate}
                          />
                        ))}
                    </div>
                    <Button
                      className="w-full min-h-[46px]"
                      loading={submitting}
                      onClick={() =>
                        void handlePrintTasks(
                          allActiveTasks.filter((t) => selectedResiIds.includes(t.id))
                        )
                      }
                    >
                      <Printer className="h-4 w-4" />
                      Cetak Semua Resi Terpilih ({selectedResiIds.length})
                    </Button>
                  </div>
                )}

                {resiView === "list" && (
                  <div className="space-y-4">
                    {/* 3 KPI Cards */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Total resi</p>
                        <p className="mt-1 text-xl font-semibold text-text-primary tabular-nums">
                          {allActiveTasks.length}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Belum dicetak</p>
                        <p className="mt-1 text-xl font-semibold text-action-accent tabular-nums">
                          {data?.kpis.unprintedResiCount ?? 0}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Sudah dicetak</p>
                        <p className="mt-1 text-xl font-semibold text-status-success tabular-nums">
                          {allActiveTasks.filter((t) => t.resiPrinted).length}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-text-primary">Daftar Resi</h2>
                      <Button
                        size="sm"
                        disabled={selectedResiIds.length === 0}
                        onClick={() => setResiView("batch_print")}
                      >
                        <Printer className="h-4 w-4" />
                        Cetak Resi Terpilih ({selectedResiIds.length})
                      </Button>
                    </div>

                    <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                      {allActiveTasks.map((t) => {
                        const checked = selectedResiIds.includes(t.id);
                        return (
                          <div
                            key={t.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                          >
                            <label className="flex min-w-0 cursor-pointer items-start gap-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedResiIds((prev) =>
                                    prev.includes(t.id)
                                      ? prev.filter((x) => x !== t.id)
                                      : [...prev, t.id]
                                  )
                                }
                                className="mt-1 h-4 w-4 shrink-0 accent-action-primary"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-brand-dark">
                                    {t.order.orderCode}
                                  </span>
                                  <StatusBadge
                                    status={t.resiPrinted ? "LOLOS" : "PENGAJUAN"}
                                    label={t.resiPrinted ? "Sudah dicetak" : "Belum dicetak"}
                                  />
                                </div>
                                <p className="mt-0.5 text-sm font-medium text-text-primary">
                                  {t.order.customerName}
                                </p>
                                <p className="font-mono text-xs text-text-secondary">
                                  {t.courier ?? "SPX"} · {t.trackingNumber ?? "Menunggu cetak"}
                                </p>
                              </div>
                            </label>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setSelectedResiTaskId(t.id);
                                setResiView("detail");
                              }}
                            >
                              Detail Resi
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ==================== TAB 4: 09 · LAINNYA ==================== */}
            {tab === "lainnya" && (
              <>
                {!moreSection && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-border bg-surface p-4 shadow-card flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-dark font-mono text-sm font-semibold text-white">
                        {user?.avatarInitials ?? "SR"}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-text-primary">
                          {user?.name ?? "Siti Rahayu"}
                        </p>
                        <p className="text-xs text-text-secondary">
                          Koordinator Packing · Interiyours
                        </p>
                      </div>
                    </div>

                    <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card overflow-hidden">
                      {(
                        [
                          {
                            id: "stok",
                            title: "Stok Kemasan",
                            desc: "Kardus, Bubble Wrap (meter), Busa Sudut",
                            icon: Layers,
                          },
                          {
                            id: "po",
                            title: "Penerimaan PO",
                            desc: `${data?.packingPOs.length ?? 0} PO bahan kemasan & pemeriksaan 5-kolom`,
                            icon: PackageCheck,
                          },
                          {
                            id: "absensi",
                            title: "Absensi",
                            desc: "Absensi hari ini & riwayat kehadiran tim Packing",
                            icon: Users,
                          },
                          {
                            id: "aktivitas",
                            title: "Riwayat Aktivitas",
                            desc: `${data?.activityLogs.length ?? 0} log aktivitas tercatat`,
                            icon: History,
                          },
                          {
                            id: "ringkasan",
                            title: "Ringkasan & Arsip",
                            desc: "Ringkasan harian pengiriman & label tercetak",
                            icon: Archive,
                          },
                          {
                            id: "notifikasi",
                            title: "Notifikasi",
                            desc: "Info antrean baru dari Lini 2 & PO kemasan",
                            icon: Bell,
                          },
                        ] as const
                      ).map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setMoreSection(item.id)}
                            className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-canvas"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-brand-dark">
                                <Icon className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-text-primary">
                                  {item.title}
                                </p>
                                <p className="truncate text-xs text-text-secondary">
                                  {item.desc}
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-text-secondary" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {moreSection === "stok" && (
                  <div className="space-y-4">
                    <BackBar title="Stok Kemasan" onBack={() => setMoreSection(null)} />
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Total bahan</p>
                        <p className="mt-1 text-xl font-semibold text-text-primary">
                          {data?.materialValidation.length ?? 0}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Cukup</p>
                        <p className="mt-1 text-xl font-semibold text-status-success">
                          {data?.materialValidation.filter((m) => m.sufficient).length ?? 0}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Kurang</p>
                        <p className="mt-1 text-xl font-semibold text-status-danger">
                          {data?.materialValidation.filter((m) => !m.sufficient).length ?? 0}
                        </p>
                      </div>
                    </div>
                    <div className="w-full max-w-full overflow-x-auto rounded-xl border border-border bg-surface shadow-card">
                      <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-border bg-subtle/60 text-text-secondary">
                            <th className="px-4 py-3 font-semibold">BAHAN</th>
                            <th className="px-4 py-3 text-right font-semibold">TERSEDIA</th>
                            <th className="px-4 py-3 text-right font-semibold">MIN. / BUTUH</th>
                            <th className="px-4 py-3 font-semibold">STATUS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {(data?.materialValidation ?? []).map((m) => (
                            <tr key={m.id}>
                              <td className="px-4 py-3">
                                <p className="font-semibold text-text-primary">{m.name}</p>
                                <p className="font-mono text-text-secondary">{m.sku}</p>
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-semibold text-action-primary">
                                {m.available} {m.unit}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-text-secondary">
                                {m.needed} {m.unit}
                              </td>
                              <td className="px-4 py-3">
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
                  </div>
                )}

                {moreSection === "po" && (
                  <div className="space-y-4">
                    {selectedPo ? (
                      <>
                        <BackBar
                          title="Penerimaan Barang"
                          onBack={() => setSelectedPo(null)}
                        />
                        <form
                          onSubmit={handleSubmitPoInspection}
                          className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3"
                        >
                          <p className="font-mono text-xs font-semibold text-brand-dark">
                            {selectedPo.poCode} ·{" "}
                            {selectedPo.procurement?.material.name ?? selectedPo.supplierName}
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            <Input
                              label="Jumlah datang"
                              type="number"
                              min={0}
                              value={poArrived}
                              onChange={(e) => setPoArrived(e.target.value)}
                              required
                            />
                            <Input
                              label="Jumlah baik"
                              type="number"
                              min={0}
                              value={poGood}
                              onChange={(e) => setPoGood(e.target.value)}
                              required
                            />
                            <Input
                              label="Rusak"
                              type="number"
                              min={0}
                              value={poDamaged}
                              onChange={(e) => setPoDamaged(e.target.value)}
                            />
                            <Input
                              label="Salah spesifikasi"
                              type="number"
                              min={0}
                              value={poWrongSpec}
                              onChange={(e) => setPoWrongSpec(e.target.value)}
                            />
                            <Input
                              label="Belum diperiksa"
                              type="number"
                              min={0}
                              value={poUnchecked}
                              onChange={(e) => setPoUnchecked(e.target.value)}
                            />
                          </div>
                          <Textarea
                            label="Catatan Pemeriksaan"
                            value={poNotes}
                            onChange={(e) => setPoNotes(e.target.value)}
                          />
                          <Button
                            type="submit"
                            className="w-full min-h-[46px]"
                            loading={submitting}
                          >
                            Kirim Hasil Pemeriksaan
                          </Button>
                        </form>
                      </>
                    ) : (
                      <>
                        <BackBar title="Penerimaan PO Kemasan" onBack={() => setMoreSection(null)} />
                        <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                          {(data?.packingPOs ?? []).map((po) => (
                            <div
                              key={po.id}
                              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-semibold text-brand-dark">
                                    {po.poCode}
                                  </span>
                                  <StatusBadge status={po.status} />
                                </div>
                                <p className="mt-1 text-sm font-medium text-text-primary">
                                  {po.procurement?.material.name ?? "Bahan Kemasan"} (
                                  {po.procurement?.qtyRequested ?? 0}{" "}
                                  {po.procurement?.material.unit ?? "unit"})
                                </p>
                                <p className="text-text-secondary">
                                  {po.supplierName} · {formatRupiah(po.totalAmount)}
                                </p>
                              </div>
                              {po.status !== "SELESAI" && po.status !== "DIBATALKAN" && (
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    const q = String(po.procurement?.qtyRequested ?? 0);
                                    setSelectedPo(po);
                                    setPoArrived(q);
                                    setPoGood(q);
                                    setPoDamaged("0");
                                    setPoWrongSpec("0");
                                    setPoUnchecked("0");
                                    setPoNotes("");
                                  }}
                                >
                                  Periksa Barang
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {moreSection === "absensi" && (
                  <div className="space-y-4">
                    <BackBar title="Absensi Tim Packing" onBack={() => setMoreSection(null)} />
                    <Tabs
                      layoutId="packing-absen-tabs"
                      activeId={absensiMode}
                      onChange={(id) => setAbsensiMode(id as "hari_ini" | "riwayat")}
                      items={[
                        { id: "hari_ini", label: "Absensi hari ini" },
                        { id: "riwayat", label: "Riwayat absensi" },
                      ]}
                    />
                    {absensiMode === "hari_ini" ? (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {(data?.employees ?? []).map((emp) => {
                          const cur = emp.todayAttendance?.status ?? "";
                          return (
                            <div
                              key={emp.id}
                              className="rounded-xl border border-border bg-surface p-4 shadow-card"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="text-sm font-semibold text-text-primary">
                                    {emp.name}
                                  </p>
                                  <p className="text-xs text-text-secondary">
                                    {emp.position} · {emp.empCode}
                                  </p>
                                </div>
                                <StatusBadge
                                  status={cur || "PENDING"}
                                  label={cur ? undefined : "Belum Absen"}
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
                                        : "border-border-input bg-canvas text-text-primary"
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
                    ) : (
                      <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                        {(data?.recentAttendances ?? []).map((att) => (
                          <div
                            key={att.id}
                            className="flex items-center justify-between px-4 py-3 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-text-primary">
                                {att.employee.name}
                              </p>
                              <p className="text-text-secondary">{formatDate(att.date)}</p>
                            </div>
                            <StatusBadge status={att.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {moreSection === "aktivitas" && (
                  <div className="space-y-4">
                    <BackBar title="Riwayat Aktivitas Packing" onBack={() => setMoreSection(null)} />
                    <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                      {(data?.activityLogs ?? []).map((a) => (
                        <div key={a.id} className="px-4 py-3 text-xs">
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
                  </div>
                )}

                {moreSection === "ringkasan" && (
                  <div className="space-y-4">
                    <BackBar title="Ringkasan Harian & Arsip" onBack={() => setMoreSection(null)} />
                    <div className="rounded-xl border border-border bg-surface p-5 shadow-card grid grid-cols-3 gap-3 text-center text-xs">
                      <div className="rounded-lg bg-canvas p-3">
                        <p className="text-text-secondary">Terkirim hari ini</p>
                        <p className="mt-1 font-mono text-lg font-semibold text-status-success">
                          {data?.dailySummary.todayShippedCount ?? 0}
                        </p>
                      </div>
                      <div className="rounded-lg bg-canvas p-3">
                        <p className="text-text-secondary">Label tercetak</p>
                        <p className="mt-1 font-mono text-lg font-semibold text-text-primary">
                          {data?.dailySummary.printedTotalCount ?? 0}
                        </p>
                      </div>
                      <div className="rounded-lg bg-canvas p-3">
                        <p className="text-text-secondary">Packing kayu</p>
                        <p className="mt-1 font-mono text-lg font-semibold text-action-accent">
                          {data?.dailySummary.woodenCrateQueueCount ?? 0}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {moreSection === "notifikasi" && (
                  <div className="space-y-4">
                    <BackBar title="Notifikasi Packing" onBack={() => setMoreSection(null)} />
                    <div className="rounded-xl border border-border bg-surface p-5 shadow-card text-xs text-text-secondary">
                      <p className="font-semibold text-text-primary">
                        {data?.kpis.queueCount ?? 0} paket siap dipacking ·{" "}
                        {data?.kpis.openPoCount ?? 0} PO bahan kemasan menunggu penerimaan.
                      </p>
                      <p className="mt-1">
                        Gunakan lonceng notifikasi di pojok kanan atas untuk melihat pembaruan real-time.
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </MobileShell>
  );
}
