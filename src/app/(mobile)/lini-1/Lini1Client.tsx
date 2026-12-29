"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ChevronRight,
  RefreshCw,
  Calendar,
  Wrench,
  Send,
  ClipboardCheck,
  FileText,
  History,
  CheckCircle2,
  ArrowUpDown,
} from "lucide-react";
import { MobileShell } from "@/components/layout";
import {
  Button,
  Input,
  Select,
  Textarea,
  StatusBadge,
  EmptyState,
  AnimatedNumber,
  STUDIO_EASE,
  useConfirm,
} from "@/components/ui";
import type { SessionUser } from "@/lib/auth";
import { cn, formatDate, formatDateTime, formatNumber } from "@/lib/utils";
import type { Lini1Payload, StpL1Item, MaterialItem } from "./types";
import { Lini1MoreView } from "./Lini1MoreView";

type Lini1Tab = "dashboard" | "stp" | "qc" | "stok" | "lainnya";
type StpSubView =
  | "main"
  | "detail"
  | "report"
  | "report_history"
  | "full"
  | "schedule"
  | "changes";
type QcSubView = "main" | "detail" | "history";
type StokSubView = "main" | "detail" | "procurement" | "movements";

const DAYS = ["SENIN", "SELASA", "RABU", "KAMIS", "JUMAT"] as const;
const WEEKDAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;

// December 2026 starts on Tuesday (offset 1 from Monday). Active STP week: Mon 21 – Fri 25 Dec 2026.
const DEC_2026_CALENDAR: { day: number | null; weekday?: (typeof DAYS)[number] }[] = [
  { day: null },
  ...Array.from({ length: 31 }, (_, idx) => {
    const d = idx + 1;
    const col = (d + 1 - 1) % 7; // 0=Mon .. 6=Sun
    const weekday = col < 5 ? DAYS[col] : undefined;
    return { day: d, weekday };
  }),
];

const STAGE_NAMES: Record<number, string> = {
  1: "Operator 1 · Frame Jam & Plate",
  2: "Operator 2 · Frame Cermin & Kaca",
  3: "Operator 3 · Amplas & Lem",
  4: "Operator 4 · Finishing & Cat",
};

function formatTimeShort(dateStr: string): string {
  const d = new Date(dateStr);
  return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
}

export function Lini1Client({ user }: { user: SessionUser | null }) {
  const confirm = useConfirm();
  const [tab, setTab] = React.useState<Lini1Tab>("dashboard");
  const [data, setData] = React.useState<Lini1Payload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // STP drill-downs
  const [stpView, setStpView] = React.useState<StpSubView>("main");
  const [selectedCalDay, setSelectedCalDay] = React.useState<number>(23); // Wed 23 Dec 2026
  const [selectedDayName, setSelectedDayName] = React.useState<(typeof DAYS)[number]>("RABU");
  const [selectedStpItemId, setSelectedStpItemId] = React.useState<string>("");

  // L1 05 Daily Production Report form state
  const [repEmployeeId, setRepEmployeeId] = React.useState("");
  const [repQtyDone, setRepQtyDone] = React.useState("5");
  const [repQtyDefect, setRepQtyDefect] = React.useState("0");
  const [repNotes, setRepNotes] = React.useState("");

  // QC drill-downs (L1 06, L1 07, L1 07a)
  const [qcView, setQcView] = React.useState<QcSubView>("main");
  const [qcFilter, setQcFilter] = React.useState<"ALL" | "PENDING" | "DONE">("ALL");
  const [selectedQcItemId, setSelectedQcItemId] = React.useState<string>("");
  const [qcLolos, setQcLolos] = React.useState("0");
  const [qcGagal, setQcGagal] = React.useState("0");
  const [qcRework, setQcRework] = React.useState("0");
  const [qcNotes, setQcNotes] = React.useState("");

  // Stok drill-downs (L1 12, L1 12a, L1 13, L1 14)
  const [stokView, setStokView] = React.useState<StokSubView>("main");
  const [selectedMaterialId, setSelectedMaterialId] = React.useState<string>("");
  const [procQty, setProcQty] = React.useState("10");
  const [procUrgency, setProcUrgency] = React.useState("NORMAL");
  const [procReason, setProcReason] = React.useState("");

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

  const handleTabChange = (next: string) => {
    setTab(next as Lini1Tab);
    setStpView("main");
    setQcView("main");
    setStokView("main");
  };

  const activeStp = data?.activeStp ?? null;
  const kpis = data?.kpis;
  const selectedStpItem: StpL1Item | null =
    activeStp?.items.find((i) => i.id === selectedStpItemId) ?? activeStp?.items[0] ?? null;
  const selectedQcItem: StpL1Item | null =
    activeStp?.items.find((i) => i.id === selectedQcItemId) ?? activeStp?.items[0] ?? null;
  const selectedMaterial: MaterialItem | null =
    data?.materials.find((m) => m.id === selectedMaterialId) ?? data?.materials[0] ?? null;

  const openStpItemDetail = (item: StpL1Item) => {
    setSelectedStpItemId(item.id);
    setTab("stp");
    setStpView("detail");
  };

  const openDailyReportForm = (item: StpL1Item) => {
    setSelectedStpItemId(item.id);
    const stageIdx = Math.max(0, item.operatorStage - 1);
    setRepEmployeeId(data?.employees[stageIdx]?.id ?? data?.employees[0]?.id ?? "");
    const rem = Math.max(1, item.targetQty - item.completedQty);
    setRepQtyDone(String(Math.min(5, rem)));
    setRepQtyDefect("0");
    setRepNotes("");
    setStpView("report");
  };

  const handleSubmitDailyReport = async (isDraft: boolean) => {
    const ok = await confirm({ title: isDraft ? "Simpan draft laporan harian?" : "Kirim laporan produksi harian?", description: isDraft ? "Laporan akan disimpan sebagai draft sementara." : "Hasil produksi akan dikirim dan stok bahan baku dipotong.", confirmLabel: isDraft ? "Ya, Simpan Draft" : "Ya, Kirim Laporan" });
    if (!ok) return;

    if (!activeStp || !selectedStpItem) return;
    if (isDraft) {
      showNotice("Draft laporan harian disimpan lokal. Tekan Kirim Laporan untuk mencatat ke STP.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const emp = data?.employees.find((e) => e.id === repEmployeeId);
      const res = await fetch("/api/produksi/lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "log_daily",
          stpId: activeStp.id,
          stpItemId: selectedStpItem.id,
          dayOfWeek: selectedDayName,
          employeeId: emp?.id ?? null,
          operatorName: emp?.name ?? "Operator Lini 1",
          qtyDone: Number(repQtyDone),
          qtyDefect: Number(repQtyDefect),
          notes: repNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengirim laporan produksi.");
      showNotice("Laporan Produksi Harian terkirim & bahan baku terpotong otomatis.");
      setStpView("detail");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim laporan.");
    } finally {
      setSubmitting(false);
    }
  };

  const openQcDetail = (item: StpL1Item) => {
    setSelectedQcItemId(item.id);
    setQcLolos(String(item.qcPassedQty || item.completedQty));
    setQcRework(String(item.defectQty || 0));
    setQcGagal("0");
    setQcNotes("");
    setQcView("detail");
  };

  const handleSubmitQc = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Simpan hasil pemeriksaan QC?", description: "Hasil lolos/rework/gagal akan tercatat dan stok setengah jadi diperbarui.", confirmLabel: "Ya, Simpan QC", tone: "warning" });
    if (!ok) return;

    if (!selectedQcItem) return;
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
          stpItemId: selectedQcItem.id,
          qcStatus,
          qtyLolos: lolosNum,
          qtyRework: reworkNum,
          qtyGagal: gagalNum,
          notes: qcNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menyimpan hasil QC.");
      showNotice("Hasil QC tersimpan & stok komponen setengah jadi diperbarui.");
      setQcView("main");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan hasil QC.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitProcurement = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Ajukan pengadaan bahan baku?", description: "Permintaan akan dikirim ke Admin Operasional.", confirmLabel: "Ya, Ajukan" });
    if (!ok) return;

    if (!selectedMaterial) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/produksi/lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_procurement",
          materialId: selectedMaterial.id,
          qtyRequested: Number(procQty),
          urgency: procUrgency,
          reason: procReason,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengajukan pengadaan.");
      showNotice("Pengajuan pengadaan bahan baku dikirim ke Admin Operasional.");
      setProcReason("");
      setStokView("detail");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengajukan pengadaan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAttendance = async (employeeId: string, status: string) => {
    const ok = await confirm({ title: "Perbarui absensi operator?", description: `Status kehadiran akan diubah menjadi ${status}.`, confirmLabel: "Ya, Simpan" });
    if (!ok) return;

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

  const totalRemaining = Math.max(0, (kpis?.totalTarget ?? 0) - (kpis?.totalCompleted ?? 0));
  const safeMaterialsCount =
    data?.materials.filter((m) => m.stock > m.minStock).length ?? 0;
  const thinMaterialsCount =
    data?.materials.filter((m) => m.stock > 0 && m.stock <= m.minStock).length ?? 0;
  const criticalMaterialsCount =
    data?.materials.filter((m) => m.stock <= 0).length ?? 0;

  const filteredQcItems = React.useMemo(() => {
    const items = activeStp?.items ?? [];
    if (qcFilter === "PENDING") {
      return items.filter((i) => i.qcStatus === "PENDING" || i.qcStatus === "REWORK");
    }
    if (qcFilter === "DONE") {
      return items.filter((i) => i.qcStatus === "LOLOS" || i.qcStatus === "REJECT");
    }
    return items;
  }, [activeStp, qcFilter]);

  const SubBackBar = ({
    title,
    onBack,
    right,
  }: {
    title: string;
    onBack: () => void;
    right?: React.ReactNode;
  }) => (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-border-input bg-surface px-3 text-xs font-semibold text-text-primary hover:bg-subtle"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali
      </button>
      <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
      <div>{right}</div>
    </div>
  );

  return (
    <MobileShell
      role="KOORDINATOR_LINI_1"
      user={user}
      activeTab={tab}
      onTabChange={handleTabChange}
      title="Produksi Lini 1"
      subtitle={`Halo, ${user?.name ?? "Galih Saputra"} · Koordinator · Operator Jam · ${formatDate(new Date())}`}
      headerRight={
        <button
          type="button"
          onClick={() => void fetchData()}
          aria-label="Muat ulang data Lini 1"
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
          <div className="grid grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-20 animate-pulse rounded-xl bg-subtle" />
            ))}
          </div>
          <div className="h-44 animate-pulse rounded-xl bg-subtle" />
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={`${tab}-${stpView}-${qcView}-${stokView}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: STUDIO_EASE }}
            className="space-y-5 min-w-0 max-w-full"
          >
            {/* ==================== TAB 1: DASHBOARD (L1 01) ==================== */}
            {tab === "dashboard" && (
              <>
                {/* Greeting Banner */}
                <section className="rounded-xl border border-border bg-surface p-4 sm:p-5 shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-text-secondary">
                        Produksi Lini 1
                      </p>
                      <h2 className="mt-0.5 text-lg font-semibold text-text-primary">
                        Halo, {user?.name ?? "Galih Saputra"}
                      </h2>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        Koordinator · Operator Jam · {formatDate(new Date())}
                      </p>
                    </div>
                    {activeStp && (
                      <StatusBadge status={activeStp.status} label={activeStp.stpCode} showDot />
                    )}
                  </div>
                </section>

                {/* 6 Compact KPI Tiles (grid-cols-3 on 390px mobile -> grid-cols-6 on desktop) */}
                <section
                  aria-label="Ringkasan Produksi Lini 1"
                  className="grid grid-cols-3 gap-2.5 lg:grid-cols-6 lg:gap-3 min-w-0"
                >
                  <div className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-card">
                    <p className="text-xs text-text-secondary truncate">STP aktif</p>
                    <p className="mt-1 text-xl font-semibold text-text-primary tabular-nums">
                      <AnimatedNumber value={kpis?.activeStpCount ?? 0} />
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-card">
                    <p className="text-xs text-text-secondary truncate">Target hari ini</p>
                    <p className="mt-1 text-xl font-semibold text-text-primary tabular-nums">
                      <AnimatedNumber value={kpis?.targetToday ?? 0} />
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-action-primary/40 bg-[#F4F9F9] p-3 shadow-card">
                    <p className="text-xs text-text-secondary truncate">Hasil hari ini</p>
                    <p className="mt-1 text-xl font-semibold text-action-primary tabular-nums">
                      <AnimatedNumber value={kpis?.doneToday ?? 0} />
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-card">
                    <p className="text-xs text-text-secondary truncate">Progres mingguan</p>
                    <p className="mt-1 text-xl font-semibold text-brand-dark tabular-nums">
                      {kpis?.weeklyProgressPct ?? 0}%
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-card">
                    <p className="text-xs text-text-secondary truncate">QC lolos hari ini</p>
                    <p className="mt-1 text-xl font-semibold text-status-success tabular-nums">
                      <AnimatedNumber value={kpis?.qcLolosQty ?? 0} />
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-card">
                    <p className="text-xs text-text-secondary truncate">QC gagal hari ini</p>
                    <p className="mt-1 text-xl font-semibold text-action-accent tabular-nums">
                      <AnimatedNumber value={kpis?.totalDefect ?? 0} />
                    </p>
                  </div>
                </section>

                {/* Main 2-Col Desktop Grid: Progres STP + Tugas Hari Ini (8) | Aktivitas & Pengingat (4) */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start min-w-0">
                  <div className="space-y-5 min-w-0 lg:col-span-8">
                    {/* Progres STP Card */}
                    {activeStp ? (
                      <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                              Progres STP
                            </p>
                            <p className="mt-0.5 font-mono text-sm font-semibold text-brand-dark">
                              {activeStp.stpCode}
                            </p>
                            <p className="text-xs text-text-secondary">
                              {formatDate(activeStp.weekStartDate)} –{" "}
                              {formatDate(activeStp.weekEndDate)}
                            </p>
                          </div>
                          <span className="font-mono text-lg font-bold text-action-primary tabular-nums">
                            {kpis?.weeklyProgressPct ?? 0}%
                          </span>
                        </div>

                        <p className="mt-3 text-xs font-medium text-text-primary">
                          {kpis?.totalCompleted ?? 0} dari {kpis?.totalTarget ?? 0} unit diproses
                        </p>
                        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${kpis?.weeklyProgressPct ?? 0}%` }}
                            transition={{ duration: 0.5, ease: STUDIO_EASE }}
                            className="h-full rounded-full bg-action-primary"
                          />
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
                          <span>{kpis?.totalCompleted ?? 0} berhasil diproduksi</span>
                          <span>{totalRemaining} belum diproses</span>
                        </div>
                      </section>
                    ) : (
                      <EmptyState
                        icon={<Wrench className="h-5 w-5" />}
                        title="Belum ada STP Lini 1 aktif"
                        description="Tunggu Admin Operasional menerbitkan STP mingguan."
                      />
                    )}

                    {/* Tugas Hari Ini Card */}
                    {activeStp && (
                      <section className="rounded-xl border border-border bg-surface shadow-card overflow-hidden">
                        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
                          <div>
                            <h3 className="text-sm font-semibold text-text-primary">
                              Tugas hari ini
                            </h3>
                            <p className="text-xs text-text-secondary">
                              Ketuk komponen untuk membuka Detail STP Harian.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setTab("stp")}
                            className="text-xs font-semibold text-action-primary hover:underline"
                          >
                            Buka STP
                          </button>
                        </div>

                        <div className="divide-y divide-border">
                          {activeStp.items.map((item) => {
                            const sisa = Math.max(0, item.targetQty - item.completedQty);
                            const badgeLabel =
                              item.qcStatus === "REWORK"
                                ? "Perlu tindak lanjut"
                                : item.qcStatus === "LOLOS"
                                  ? "Lolos QC"
                                  : "Menunggu QC";
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => openStpItemDetail(item)}
                                className="flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-canvas transition-colors"
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-semibold text-brand-dark">
                                      {item.componentSku}
                                    </span>
                                    <StatusBadge status={item.qcStatus} label={badgeLabel} />
                                  </div>
                                  <p className="mt-1 truncate text-sm font-medium text-text-primary">
                                    {item.componentName}
                                  </p>
                                  <p className="mt-0.5 font-mono text-xs text-text-secondary">
                                    Target {item.targetQty} · Hasil {item.completedQty} · Sisa{" "}
                                    {sisa}
                                  </p>
                                </div>
                                <ChevronRight className="h-4 w-4 shrink-0 text-text-secondary" />
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </div>

                  {/* Aktivitas dan Pengingat Card */}
                  <aside className="min-w-0 lg:col-span-4 rounded-xl border border-border bg-surface shadow-card overflow-hidden">
                    <div className="border-b border-border px-4 py-3.5">
                      <h3 className="text-sm font-semibold text-text-primary">
                        Aktivitas dan pengingat
                      </h3>
                      <p className="text-xs text-text-secondary">
                        Catatan terbaru tim Lini 1 hari ini.
                      </p>
                    </div>
                    <div className="divide-y divide-border">
                      {(kpis?.lowStockCount ?? 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => setTab("stok")}
                          className="flex w-full items-start gap-3 bg-[#FBF8F3] px-4 py-3 text-left hover:bg-[#FBF1E3]"
                        >
                          <span className="font-mono text-xs font-semibold text-[#6C4212] shrink-0">
                            INFO
                          </span>
                          <div className="min-w-0 text-xs">
                            <p className="font-semibold text-[#6C4212]">
                              {kpis?.lowStockCount} bahan baku menipis
                            </p>
                            <p className="text-text-secondary">
                              Cek stok & ajukan pengadaan sebelum akhir hari.
                            </p>
                          </div>
                        </button>
                      )}
                      {(data?.activityLogs ?? []).slice(0, 6).map((act) => (
                        <div key={act.id} className="flex items-start gap-3 px-4 py-3 text-xs">
                          <span className="font-mono font-semibold text-action-primary shrink-0">
                            {formatTimeShort(act.createdAt)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-text-primary">
                              {act.action} {act.targetCode ? `· ${act.targetCode}` : ""}
                            </p>
                            <p className="text-text-secondary">
                              {act.actorName}
                              {act.details ? ` — ${act.details}` : ""}
                            </p>
                          </div>
                        </div>
                      ))}
                      {(data?.activityLogs.length ?? 0) === 0 && (
                        <p className="px-4 py-5 text-xs text-text-secondary">
                          Belum ada aktivitas produksi tercatat.
                        </p>
                      )}
                    </div>
                  </aside>
                </div>
              </>
            )}

            {/* ==================== TAB 2: STP PRODUKSI (L1 02, 02a, 03, 03a, 04, 05, 05a) ==================== */}
            {tab === "stp" && (
              <>
                {/* L1 02: Main STP Produksi + Interactive Monthly Calendar */}
                {stpView === "main" && (
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start min-w-0">
                    <div className="space-y-4 min-w-0 lg:col-span-7">
                      {activeStp ? (
                        <>
                          {/* Active STP Summary */}
                          <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-mono text-sm font-semibold text-brand-dark">
                                  {activeStp.stpCode}
                                </p>
                                <p className="text-xs text-text-secondary">
                                  {formatDate(activeStp.weekStartDate)} –{" "}
                                  {formatDate(activeStp.weekEndDate)}
                                </p>
                              </div>
                              <StatusBadge status={activeStp.status} showDot />
                            </div>

                            <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-lg bg-canvas p-3 text-center text-xs">
                              <div>
                                <p className="text-text-secondary">Target</p>
                                <p className="mt-0.5 font-mono text-base font-semibold text-text-primary">
                                  {kpis?.totalTarget ?? 0}
                                </p>
                              </div>
                              <div>
                                <p className="text-text-secondary">Hasil berhasil</p>
                                <p className="mt-0.5 font-mono text-base font-semibold text-status-success">
                                  {kpis?.totalCompleted ?? 0}
                                </p>
                              </div>
                              <div>
                                <p className="text-text-secondary">Sisa diproses</p>
                                <p className="mt-0.5 font-mono text-base font-semibold text-action-accent">
                                  {totalRemaining}
                                </p>
                              </div>
                            </div>

                            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-subtle">
                              <div
                                className="h-full rounded-full bg-action-primary"
                                style={{ width: `${kpis?.weeklyProgressPct ?? 0}%` }}
                              />
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => setStpView("full")}
                              >
                                Lihat STP Lengkap
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setStpView("schedule")}
                              >
                                Jadwal Senin–Jumat
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setStpView("changes")}
                              >
                                Riwayat Perubahan STP
                              </Button>
                            </div>
                          </section>

                          {/* Interactive Monthly Calendar (Desember 2026 Sen–Min) */}
                          <section className="rounded-xl border border-border bg-surface p-4 sm:p-5 shadow-card">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                                <Calendar className="h-4 w-4 text-action-primary" />
                                Desember 2026
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary">
                                <span className="inline-flex items-center gap-1">
                                  <span className="h-2 w-2 rounded-full bg-status-success" />
                                  Selesai
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <span className="h-2 w-2 rounded-full bg-action-primary" />
                                  Berjalan
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <span className="h-2 w-2 rounded-full bg-border-input" />
                                  Belum
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-text-secondary mb-1.5">
                              {WEEKDAY_HEADERS.map((h) => (
                                <div key={h} className="py-1">
                                  {h}
                                </div>
                              ))}
                            </div>

                            <div className="grid grid-cols-7 gap-1">
                              {DEC_2026_CALENDAR.map((cell, idx) => {
                                if (!cell.day) {
                                  return <div key={`empty-${idx}`} className="h-10" />;
                                }
                                const isStpWeek = cell.day >= 21 && cell.day <= 25;
                                const isDoneDay = cell.day === 21 || cell.day === 22;
                                const isSelected = cell.day === selectedCalDay;
                                return (
                                  <button
                                    key={cell.day}
                                    type="button"
                                    disabled={!cell.weekday}
                                    onClick={() => {
                                      setSelectedCalDay(cell.day!);
                                      if (cell.weekday) setSelectedDayName(cell.weekday);
                                    }}
                                    className={cn(
                                      "flex h-11 flex-col items-center justify-center rounded-lg border text-xs font-medium transition-colors",
                                      isSelected
                                        ? "border-action-primary bg-action-primary text-white font-semibold"
                                        : isStpWeek
                                          ? "border-action-primary/35 bg-[#F4F9F9] text-text-primary hover:bg-subtle"
                                          : "border-transparent bg-canvas text-text-secondary hover:bg-subtle disabled:opacity-40"
                                    )}
                                  >
                                    <span>{cell.day}</span>
                                    {isStpWeek && (
                                      <span
                                        className={cn(
                                          "mt-0.5 h-1.5 w-1.5 rounded-full",
                                          isSelected
                                            ? "bg-white"
                                            : isDoneDay
                                              ? "bg-status-success"
                                              : cell.day === 23
                                                ? "bg-action-primary"
                                                : "bg-border-input"
                                        )}
                                      />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </section>
                        </>
                      ) : (
                        <EmptyState
                          title="Belum ada STP aktif"
                          description="STP mingguan akan tampil di kalender kerja ini."
                        />
                      )}
                    </div>

                    {/* Selected Day's Task List */}
                    <section className="min-w-0 lg:col-span-5 rounded-xl border border-border bg-surface shadow-card overflow-hidden">
                      <div className="border-b border-border px-4 py-3.5">
                        <p className="text-xs font-medium text-text-secondary">
                          Tugas {selectedDayName}, {selectedCalDay} Des 2026
                        </p>
                        <h3 className="text-sm font-semibold text-text-primary">
                          Daftar Komponen STP Harian
                        </h3>
                      </div>
                      <div className="divide-y divide-border">
                        {(activeStp?.items ?? []).map((item) => {
                          const sisa = Math.max(0, item.targetQty - item.completedQty);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => openStpItemDetail(item)}
                              className="flex min-h-[60px] w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-canvas"
                            >
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-semibold text-brand-dark">
                                  {item.componentSku} · Tahap {item.operatorStage}
                                </p>
                                <p className="truncate text-sm font-medium text-text-primary">
                                  {item.componentName}
                                </p>
                                <p className="font-mono text-xs text-text-secondary">
                                  Target {item.targetQty} · Hasil {item.completedQty} · Sisa {sisa}
                                </p>
                              </div>
                              <ChevronRight className="h-4 w-4 shrink-0 text-text-secondary" />
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  </div>
                )}

                {/* L1 04: Detail STP Harian */}
                {stpView === "detail" && selectedStpItem && (
                  <div className="space-y-4">
                    <SubBackBar
                      title="Detail STP Harian"
                      onBack={() => setStpView("main")}
                      right={
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setStpView("report_history")}
                        >
                          Riwayat Harian
                        </Button>
                      }
                    />

                    <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-semibold text-brand-dark">
                            {selectedStpItem.componentSku} · {STAGE_NAMES[selectedStpItem.operatorStage]}
                          </p>
                          <h3 className="mt-1 text-base font-semibold text-text-primary">
                            {selectedStpItem.componentName}
                          </h3>
                        </div>
                        <StatusBadge status={selectedStpItem.qcStatus} showDot />
                      </div>

                      <div className="grid grid-cols-3 gap-2.5 rounded-lg bg-canvas p-3 text-center text-xs">
                        <div>
                          <p className="text-text-secondary">Target</p>
                          <p className="mt-0.5 font-mono text-base font-semibold text-text-primary">
                            {selectedStpItem.targetQty}
                          </p>
                        </div>
                        <div>
                          <p className="text-text-secondary">Hasil</p>
                          <p className="mt-0.5 font-mono text-base font-semibold text-action-primary">
                            {selectedStpItem.completedQty}
                          </p>
                        </div>
                        <div>
                          <p className="text-text-secondary">Sisa</p>
                          <p className="mt-0.5 font-mono text-base font-semibold text-action-accent">
                            {Math.max(0, selectedStpItem.targetQty - selectedStpItem.completedQty)}
                          </p>
                        </div>
                      </div>

                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                        <div
                          className="h-full rounded-full bg-action-primary"
                          style={{
                            width: `${
                              selectedStpItem.targetQty > 0
                                ? Math.min(
                                    100,
                                    Math.round(
                                      (selectedStpItem.completedQty / selectedStpItem.targetQty) *
                                        100
                                    )
                                  )
                                : 0
                            }%`,
                          }}
                        />
                      </div>

                      <div className="rounded-lg border border-border bg-canvas p-3.5 text-xs space-y-1">
                        <p className="font-semibold text-text-primary">Status QC Komponen</p>
                        <p className="text-text-secondary">
                          Lolos QC:{" "}
                          <strong className="text-status-success">
                            {selectedStpItem.qcPassedQty} pcs
                          </strong>{" "}
                          · Rework/Gagal:{" "}
                          <strong className="text-action-accent">
                            {selectedStpItem.defectQty} pcs
                          </strong>{" "}
                          · Poin: {selectedStpItem.pointsPerPcs} pt/pcs
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          className="flex-1 min-h-[44px]"
                          disabled={selectedStpItem.completedQty >= selectedStpItem.targetQty}
                          onClick={() => openDailyReportForm(selectedStpItem)}
                        >
                          <FileText className="h-4 w-4" />
                          Laporan Produksi Harian
                        </Button>
                        <Button
                          variant="secondary"
                          className="min-h-[44px]"
                          onClick={() => {
                            setTab("qc");
                            openQcDetail(selectedStpItem);
                          }}
                        >
                          Buka Detail QC
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* L1 05: Laporan Produksi Harian */}
                {stpView === "report" && selectedStpItem && (
                  <div className="space-y-4">
                    <SubBackBar
                      title="Laporan Produksi Harian"
                      onBack={() => setStpView("detail")}
                      right={
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setStpView("report_history")}
                        >
                          Riwayat
                        </Button>
                      }
                    />
                    <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4">
                      <div>
                        <p className="font-mono text-xs font-semibold text-brand-dark">
                          {selectedStpItem.componentSku} · {selectedDayName}
                        </p>
                        <p className="text-sm font-semibold text-text-primary">
                          {selectedStpItem.componentName}
                        </p>
                        <p className="text-xs text-text-secondary">
                          Sisa target STP:{" "}
                          {Math.max(0, selectedStpItem.targetQty - selectedStpItem.completedQty)}{" "}
                          pcs
                        </p>
                      </div>

                      <Select
                        label="Operator Pelaksana"
                        value={repEmployeeId}
                        onChange={(e) => setRepEmployeeId(e.target.value)}
                      >
                        {(data?.employees ?? []).map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.name} ({emp.position})
                          </option>
                        ))}
                      </Select>

                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label="Jumlah Hasil Selesai (pcs)"
                          type="number"
                          min={0}
                          max={Math.max(
                            0,
                            selectedStpItem.targetQty - selectedStpItem.completedQty
                          )}
                          value={repQtyDone}
                          onChange={(e) => setRepQtyDone(e.target.value)}
                          required
                        />
                        <Input
                          label="Cacat / Perlu Rework (pcs)"
                          type="number"
                          min={0}
                          value={repQtyDefect}
                          onChange={(e) => setRepQtyDefect(e.target.value)}
                        />
                      </div>

                      <Textarea
                        label="Kendala / Catatan Produksi"
                        placeholder="Contoh: Pemotongan selesai rapi, menunggu pengamplasan"
                        value={repNotes}
                        onChange={(e) => setRepNotes(e.target.value)}
                      />

                      <div className="grid grid-cols-2 gap-2.5 pt-2">
                        <Button
                          variant="secondary"
                          className="min-h-[44px]"
                          onClick={() => void handleSubmitDailyReport(true)}
                        >
                          Simpan Draft
                        </Button>
                        <Button
                          variant="primary"
                          className="min-h-[44px]"
                          loading={submitting}
                          onClick={() => void handleSubmitDailyReport(false)}
                        >
                          Kirim Laporan
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* L1 05a: Riwayat Produksi Harian */}
                {stpView === "report_history" && (
                  <div className="space-y-4">
                    <SubBackBar
                      title="Riwayat Produksi Harian"
                      onBack={() => setStpView("detail")}
                    />
                    <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                      {(data?.recentLogs ?? []).length > 0 ? (
                        data!.recentLogs.map((log) => (
                          <div key={log.id} className="px-4 py-3 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-semibold text-text-primary">
                                {log.operatorName} · {log.stpItem?.componentName ?? "Komponen"}
                              </p>
                              <span className="font-mono font-semibold text-status-success">
                                +{log.qtyDone} pcs
                              </span>
                            </div>
                            <p className="mt-0.5 text-text-secondary">
                              {log.dayOfWeek} · {formatDateTime(log.logDate)}
                              {log.qtyDefect > 0 ? ` · Rework ${log.qtyDefect} pcs` : ""}
                              {log.notes ? ` · ${log.notes}` : ""}
                            </p>
                          </div>
                        ))
                      ) : (
                        <div className="p-4">
                          <EmptyState
                            title="Belum ada riwayat produksi harian"
                            description="Kirim Laporan Produksi Harian untuk mencatat progres di sini."
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* L1 03: Lihat STP Lengkap */}
                {stpView === "full" && activeStp && (
                  <div className="space-y-4">
                    <SubBackBar title="STP Lengkap" onBack={() => setStpView("main")} />
                    <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-sm font-semibold text-brand-dark">
                          {activeStp.stpCode}
                        </span>
                        <StatusBadge status={activeStp.status} showDot />
                      </div>
                      <p className="text-xs text-text-secondary">
                        Periode {formatDate(activeStp.weekStartDate)} –{" "}
                        {formatDate(activeStp.weekEndDate)} · Total {activeStp.totalPoints} poin
                      </p>
                      <div className="divide-y divide-border border-t border-border">
                        {activeStp.items.map((it) => (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => openStpItemDetail(it)}
                            className="flex w-full items-center justify-between gap-2 py-3 text-left text-xs hover:bg-canvas"
                          >
                            <div className="min-w-0">
                              <p className="font-mono font-semibold text-brand-dark">
                                {it.componentSku} · Tahap {it.operatorStage}
                              </p>
                              <p className="text-sm font-medium text-text-primary">
                                {it.componentName}
                              </p>
                            </div>
                            <span className="font-mono font-semibold text-text-primary shrink-0">
                              {it.completedQty}/{it.targetQty}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* L1 02a: Jadwal Senin–Jumat */}
                {stpView === "schedule" && activeStp && (
                  <div className="space-y-4">
                    <SubBackBar title="Jadwal Senin–Jumat" onBack={() => setStpView("main")} />
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
                      {DAYS.map((day) => {
                        const logs = activeStp.dailyLogs.filter((l) => l.dayOfWeek === day);
                        const qty = logs.reduce((acc, l) => acc + l.qtyDone, 0);
                        return (
                          <div
                            key={day}
                            className="rounded-xl border border-border bg-surface p-4 shadow-card"
                          >
                            <p className="text-xs font-semibold text-brand-dark">{day}</p>
                            <p className="mt-1 font-mono text-lg font-semibold text-action-primary">
                              {qty} pcs
                            </p>
                            <p className="mt-0.5 text-xs text-text-secondary">
                              {logs.length} laporan harian
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* L1 03a: Riwayat Perubahan STP */}
                {stpView === "changes" && (
                  <div className="space-y-4">
                    <SubBackBar
                      title="Riwayat Perubahan STP"
                      onBack={() => setStpView("main")}
                    />
                    <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                      {(data?.stps ?? []).map((s) => (
                        <div key={s.id} className="px-4 py-3.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-brand-dark">
                              {s.stpCode}
                            </span>
                            <StatusBadge status={s.status} />
                          </div>
                          <p className="mt-1 text-text-secondary">
                            {formatDate(s.weekStartDate)} – {formatDate(s.weekEndDate)} ·{" "}
                            {s.items.length} komponen · {s.totalPoints} poin
                          </p>
                          {s.notes && <p className="mt-1 text-text-primary">{s.notes}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ==================== TAB 3: QUALITY CONTROL (L1 06, 07, 07a) ==================== */}
            {tab === "qc" && (
              <>
                {qcView === "main" && (
                  <div className="space-y-4">
                    {/* 4 QC KPI Tiles */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Diperiksa hari ini</p>
                        <p className="mt-1 text-xl font-semibold text-text-primary tabular-nums">
                          {(kpis?.qcLolosQty ?? 0) + (kpis?.totalDefect ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Lolos QC</p>
                        <p className="mt-1 text-xl font-semibold text-status-success tabular-nums">
                          {kpis?.qcLolosQty ?? 0}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Gagal QC</p>
                        <p className="mt-1 text-xl font-semibold text-status-danger tabular-nums">
                          {kpis?.totalDefect ?? 0}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Rework</p>
                        <p className="mt-1 text-xl font-semibold text-action-accent tabular-nums">
                          {kpis?.reworkCount ?? 0}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-1.5">
                        {(
                          [
                            { id: "ALL", label: "Semua" },
                            { id: "PENDING", label: "Menunggu" },
                            { id: "DONE", label: "Selesai" },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setQcFilter(f.id)}
                            className={cn(
                              "min-h-[38px] rounded-md border px-3 text-xs font-medium",
                              qcFilter === f.id
                                ? "border-brand-dark bg-brand-dark text-white"
                                : "border-border-input bg-surface text-text-secondary"
                            )}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setQcView("history")}
                      >
                        <History className="h-3.5 w-3.5" />
                        Riwayat QC
                      </Button>
                    </div>

                    <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                      {filteredQcItems.length > 0 ? (
                        filteredQcItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => openQcDetail(item)}
                            className="flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-canvas"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-brand-dark">
                                  {item.componentSku}
                                </span>
                                <StatusBadge status={item.qcStatus} showDot />
                              </div>
                              <p className="mt-1 truncate text-sm font-medium text-text-primary">
                                {item.componentName}
                              </p>
                              <p className="font-mono text-xs text-text-secondary">
                                Selesai {item.completedQty} · Lolos {item.qcPassedQty} · Rework{" "}
                                {item.defectQty}
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-text-secondary" />
                          </button>
                        ))
                      ) : (
                        <div className="p-4">
                          <EmptyState
                            icon={<ClipboardCheck className="h-5 w-5" />}
                            title="Tidak ada komponen QC di filter ini"
                            description="Pilih filter Semua untuk melihat seluruh komponen STP aktif."
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* L1 07: Detail QC */}
                {qcView === "detail" && selectedQcItem && (
                  <div className="space-y-4">
                    <SubBackBar title="Detail QC Komponen" onBack={() => setQcView("main")} />
                    <form
                      onSubmit={handleSubmitQc}
                      className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-semibold text-brand-dark">
                            {selectedQcItem.componentSku}
                          </p>
                          <h3 className="text-base font-semibold text-text-primary">
                            {selectedQcItem.componentName}
                          </h3>
                          <p className="text-xs text-text-secondary">
                            Tercatat selesai produksi: {selectedQcItem.completedQty} pcs
                          </p>
                        </div>
                        <StatusBadge status={selectedQcItem.qcStatus} showDot />
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <Input
                          label="Lolos QC"
                          type="number"
                          min={0}
                          max={selectedQcItem.completedQty}
                          value={qcLolos}
                          onChange={(e) => setQcLolos(e.target.value)}
                          required
                        />
                        <Input
                          label="Gagal QC"
                          type="number"
                          min={0}
                          value={qcGagal}
                          onChange={(e) => setQcGagal(e.target.value)}
                        />
                        <Input
                          label="Rework"
                          type="number"
                          min={0}
                          value={qcRework}
                          onChange={(e) => setQcRework(e.target.value)}
                        />
                      </div>

                      <Textarea
                        label="Catatan QC"
                        placeholder="Contoh: Permukaan cat rata, sudut frame presisi"
                        value={qcNotes}
                        onChange={(e) => setQcNotes(e.target.value)}
                      />

                      <Button
                        type="submit"
                        className="w-full min-h-[44px]"
                        loading={submitting}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Simpan Hasil QC & Sinkronkan Stok
                      </Button>
                    </form>
                  </div>
                )}

                {/* L1 07a: Riwayat QC */}
                {qcView === "history" && (
                  <div className="space-y-4">
                    <SubBackBar title="Riwayat QC Lini 1" onBack={() => setQcView("main")} />
                    <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                      {(data?.activityLogs ?? [])
                        .filter((a) => a.action.toLowerCase().includes("qc"))
                        .map((a) => (
                          <div key={a.id} className="px-4 py-3 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-semibold text-text-primary">
                                {a.action} {a.targetCode ? `· ${a.targetCode}` : ""}
                              </p>
                              <span className="text-text-secondary">
                                {formatDateTime(a.createdAt)}
                              </span>
                            </div>
                            <p className="mt-0.5 text-text-secondary">{a.details}</p>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ==================== TAB 4: STOK BAHAN BAKU (L1 12, 12a, 13, 14) ==================== */}
            {tab === "stok" && (
              <>
                {stokView === "main" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Total bahan</p>
                        <p className="mt-1 text-xl font-semibold text-text-primary tabular-nums">
                          {data?.materials.length ?? 0}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Aman</p>
                        <p className="mt-1 text-xl font-semibold text-status-success tabular-nums">
                          {safeMaterialsCount}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Menipis</p>
                        <p className="mt-1 text-xl font-semibold text-action-accent tabular-nums">
                          {thinMaterialsCount}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                        <p className="text-xs text-text-secondary">Kritis / Habis</p>
                        <p className="mt-1 text-xl font-semibold text-status-danger tabular-nums">
                          {criticalMaterialsCount}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-text-primary">
                        Daftar Bahan Baku Lini 1
                      </h2>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setStokView("movements")}
                      >
                        <ArrowUpDown className="h-3.5 w-3.5" />
                        Pergerakan Stok
                      </Button>
                    </div>

                    <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                      {(data?.materials ?? []).map((mat) => {
                        const isCritical = mat.stock <= 0;
                        const isThin = mat.stock > 0 && mat.stock <= mat.minStock;
                        const pts = Math.round(mat.stock * mat.pointsPerUnit);
                        return (
                          <button
                            key={mat.id}
                            type="button"
                            onClick={() => {
                              setSelectedMaterialId(mat.id);
                              setStokView("detail");
                            }}
                            className="flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-canvas"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-brand-dark">
                                  {mat.sku}
                                </span>
                                <StatusBadge
                                  status={isCritical ? "REJECT" : isThin ? "MENDESAK" : "LOLOS"}
                                  label={isCritical ? "Kritis" : isThin ? "Menipis" : "Aman"}
                                />
                              </div>
                              <p className="mt-1 truncate text-sm font-medium text-text-primary">
                                {mat.name}
                              </p>
                              <p className="font-mono text-xs text-text-secondary">
                                Stok {mat.stock} {mat.unit} (Min {mat.minStock}) ·{" "}
                                {formatNumber(pts)} poin
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-text-secondary" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* L1 13: Detail Bahan Baku */}
                {stokView === "detail" && selectedMaterial && (
                  <div className="space-y-4">
                    <SubBackBar
                      title="Detail Bahan Baku"
                      onBack={() => setStokView("main")}
                    />
                    <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-semibold text-brand-dark">
                            {selectedMaterial.sku}
                          </p>
                          <h3 className="text-base font-semibold text-text-primary">
                            {selectedMaterial.name}
                          </h3>
                          <p className="text-xs text-text-secondary">
                            Pemasok: {selectedMaterial.supplierName ?? "Pemasok Terdaftar"}
                          </p>
                        </div>
                        <StatusBadge
                          status={
                            selectedMaterial.stock <= selectedMaterial.minStock
                              ? "MENDESAK"
                              : "LOLOS"
                          }
                          label={
                            selectedMaterial.stock <= selectedMaterial.minStock
                              ? "Menipis"
                              : "Aman"
                          }
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2.5 rounded-lg bg-canvas p-3 text-center text-xs">
                        <div>
                          <p className="text-text-secondary">Stok Aktual</p>
                          <p className="mt-0.5 font-mono text-base font-semibold text-text-primary">
                            {selectedMaterial.stock} {selectedMaterial.unit}
                          </p>
                        </div>
                        <div>
                          <p className="text-text-secondary">Stok Minimum</p>
                          <p className="mt-0.5 font-mono text-base font-semibold text-action-accent">
                            {selectedMaterial.minStock} {selectedMaterial.unit}
                          </p>
                        </div>
                        <div>
                          <p className="text-text-secondary">Kapasitas Poin</p>
                          <p className="mt-0.5 font-mono text-base font-semibold text-action-primary">
                            {formatNumber(
                              Math.round(selectedMaterial.stock * selectedMaterial.pointsPerUnit)
                            )}{" "}
                            pt
                          </p>
                        </div>
                      </div>

                      <Button
                        variant="accent"
                        className="w-full min-h-[44px]"
                        onClick={() => {
                          setProcQty("10");
                          setProcUrgency(
                            selectedMaterial.stock <= selectedMaterial.minStock
                              ? "MENDESAK"
                              : "NORMAL"
                          );
                          setProcReason("");
                          setStokView("procurement");
                        }}
                      >
                        <Send className="h-4 w-4" />
                        Ajukan Pengadaan
                      </Button>
                    </div>
                  </div>
                )}

                {/* L1 14: Ajukan Pengadaan */}
                {stokView === "procurement" && selectedMaterial && (
                  <div className="space-y-4">
                    <SubBackBar
                      title="Ajukan Pengadaan Bahan"
                      onBack={() => setStokView("detail")}
                    />
                    <form
                      onSubmit={handleSubmitProcurement}
                      className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3"
                    >
                      <p className="font-mono text-xs font-semibold text-brand-dark">
                        {selectedMaterial.sku} · {selectedMaterial.name}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label={`Jumlah (${selectedMaterial.unit})`}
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
                        placeholder="Contoh: Stok menipis untuk target STP minggu depan"
                        value={procReason}
                        onChange={(e) => setProcReason(e.target.value)}
                      />
                      <Button
                        type="submit"
                        variant="accent"
                        className="w-full min-h-[44px]"
                        loading={submitting}
                      >
                        Kirim Pengajuan Pengadaan
                      </Button>
                    </form>
                  </div>
                )}

                {/* L1 12a: Pergerakan Stok */}
                {stokView === "movements" && (
                  <div className="space-y-4">
                    <SubBackBar
                      title="Pergerakan Stok Lini 1"
                      onBack={() => setStokView("main")}
                    />
                    <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
                      {(data?.recentLogs ?? []).map((log) => (
                        <div key={log.id} className="px-4 py-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-text-primary">
                              Pemakaian Produksi · {log.stpItem?.componentSku ?? "SKU"}
                            </p>
                            <span className="font-mono font-semibold text-action-accent">
                              -{log.pointsUsed} pt
                            </span>
                          </div>
                          <p className="mt-0.5 text-text-secondary">
                            {log.operatorName} ({log.qtyDone} pcs) · {formatDateTime(log.logDate)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ==================== TAB 5: MENU LAINNYA ==================== */}
            {tab === "lainnya" && data && (
              <Lini1MoreView
                data={data}
                busyId={busyId}
                onRefresh={fetchData}
                onNotice={showNotice}
                onError={setError}
                onAttendance={handleAttendance}
              />
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </MobileShell>
  );
}
