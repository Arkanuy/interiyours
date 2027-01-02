"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Lock,
  Plus,
  Send,
  Wrench,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  Input,
  KpiCard,
  Modal,
  PageTransition,
  Select,
  SlideDrawer,
  StatusBadge,
  Textarea,
  useConfirm,
} from "@/components/ui";
import { formatDate } from "@/lib/utils";
import {
  LINI1_SET_SPECS,
  calculateLini1MaterialCheck,
} from "@/lib/interiyours-bom";
import { OpsPageHeader } from "../../_components/OpsPageHeader";

interface StpL1Item {
  id: string;
  componentSku: string;
  componentName: string;
  operatorStage: number;
  targetQty: number;
  completedQty: number;
  defectQty: number;
  qcStatus: string;
}

interface StpL1Row {
  id: string;
  stpCode: string;
  weekStartDate: string;
  weekEndDate: string;
  status: string;
  notes: string | null;
  items: StpL1Item[];
}

interface DailyDayPlan {
  day: "Senin" | "Selasa" | "Rabu" | "Kamis" | "Jumat";
  dateLabel: string;
  status: "TERKIRIM" | "PERKIRAAN";
  sentAt?: string;
  confirmedDone?: boolean;
  items: Array<{
    componentSku: string;
    componentName: string;
    targetQty: number;
    qcPassed: number;
    qcFailed: number;
    minutes: number;
  }>;
}

interface OvertimeSession {
  id: string;
  date: string;
  dayType: "HARI_KERJA" | "SABTU";
  operatorName: string;
  componentSku: string;
  targetQty: number;
  extraHours: number;
  reason: string;
}

const WIZARD_STEPS = [
  { id: 1, label: "Stok & Penjualan" },
  { id: 2, label: "Draf STP" },
  { id: 3, label: "Cek Bahan" },
  { id: 4, label: "Cek Kapasitas" },
  { id: 5, label: "Jadwal Harian" },
  { id: 6, label: "Simpan Rencana" },
];

const INITIAL_DAILY_PLAN: DailyDayPlan[] = [
  {
    day: "Senin",
    dateLabel: "28 Des",
    status: "TERKIRIM",
    sentAt: "08.00",
    confirmedDone: true,
    items: [
      { componentSku: "PJ-N-29", componentName: "Plate Jam Normal 29 cm", targetQty: 30, qcPassed: 29, qcFailed: 1, minutes: 240 },
      { componentSku: "FJ-EFRA-29", componentName: "Frame EFRA 29 cm", targetQty: 20, qcPassed: 20, qcFailed: 0, minutes: 170 },
    ],
  },
  {
    day: "Selasa",
    dateLabel: "29 Des",
    status: "PERKIRAAN",
    items: [
      { componentSku: "FJ-EFRA-29", componentName: "Frame EFRA 29 cm", targetQty: 24, qcPassed: 22, qcFailed: 1, minutes: 204 },
      { componentSku: "TJ-EFRA-29", componentName: "Tutup EFRA 29 cm", targetQty: 24, qcPassed: 24, qcFailed: 0, minutes: 72 },
      { componentSku: "CC-B-29", componentName: "Frame Cermin Bulat 29", targetQty: 18, qcPassed: 17, qcFailed: 1, minutes: 216 },
    ],
  },
  {
    day: "Rabu",
    dateLabel: "30 Des",
    status: "PERKIRAAN",
    items: [
      { componentSku: "CC-B-40", componentName: "Frame Cermin Bulat 40", targetQty: 16, qcPassed: 0, qcFailed: 0, minutes: 240 },
      { componentSku: "FCC-B-40", componentName: "Kaca Cermin Bulat 40", targetQty: 16, qcPassed: 0, qcFailed: 0, minutes: 112 },
    ],
  },
  {
    day: "Kamis",
    dateLabel: "31 Des",
    status: "PERKIRAAN",
    items: [
      { componentSku: "PJ-N-29", componentName: "Plate Jam Normal 29 cm", targetQty: 30, qcPassed: 0, qcFailed: 0, minutes: 240 },
      { componentSku: "TCC-B-40", componentName: "Tutup Cermin Bulat 40", targetQty: 16, qcPassed: 0, qcFailed: 0, minutes: 56 },
    ],
  },
  {
    day: "Jumat",
    dateLabel: "01 Jan",
    status: "PERKIRAAN",
    items: [
      { componentSku: "CC-A-M", componentName: "Frame Cermin Arc M", targetQty: 12, qcPassed: 0, qcFailed: 0, minutes: 180 },
      { componentSku: "FCC-A-M", componentName: "Kaca Cermin Arc M", targetQty: 12, qcPassed: 0, qcFailed: 0, minutes: 84 },
    ],
  },
];

// Default forecast per Set SKU for Step 1
const SET_FORECAST: Record<string, { wma: number; order: number; stock: number }> = {
  "SET-J-EFRA-29": { wma: 65, order: 15, stock: 24 },
  "SET-J-K-29": { wma: 20, order: 4, stock: 12 },
  "SET-J-PP-2938": { wma: 16, order: 2, stock: 10 },
  "PJ-N-29": { wma: 110, order: 20, stock: 40 },
  "SET-CC-B-29": { wma: 45, order: 12, stock: 23 },
  "SET-CC-B-35": { wma: 22, order: 6, stock: 10 },
  "SET-CC-B-40": { wma: 28, order: 8, stock: 12 },
  "SET-CC-B-50": { wma: 14, order: 4, stock: 6 },
  "SET-CC-B-60": { wma: 10, order: 2, stock: 4 },
  "SET-CC-B-70": { wma: 6, order: 2, stock: 2 },
  "SET-CC-O-M": { wma: 14, order: 4, stock: 6 },
  "SET-CC-O-L": { wma: 10, order: 2, stock: 4 },
  "SET-CC-A-2939": { wma: 12, order: 4, stock: 6 },
  "SET-CC-A-M": { wma: 18, order: 6, stock: 8 },
  "SET-CC-A-L": { wma: 12, order: 4, stock: 6 },
  "SET-CC-K-29": { wma: 14, order: 4, stock: 8 },
};

const CAPACITY_PER_OP_MIN = 2100; // 5 hari x 7 jam efektif
const TOTAL_CAPACITY_MIN = CAPACITY_PER_OP_MIN * 4; // 8.400 menit/minggu

export default function StpLini1Page() {
  const confirm = useConfirm();
  const [stps, setStps] = React.useState<StpL1Row[]>([]);
  const [dailyPlans, setDailyPlans] = React.useState<DailyDayPlan[]>(INITIAL_DAILY_PLAN);
  const [selectedDayIdx, setSelectedDayIdx] = React.useState<number>(1); // Selasa = hari ini
  const [overtimes, setOvertimes] = React.useState<OvertimeSession[]>([]);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // Modals / Drawers
  const [qcDrawerOpen, setQcDrawerOpen] = React.useState(false);
  const [otModalOpen, setOtModalOpen] = React.useState(false);
  const [otDate, setOtDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [otDayType, setOtDayType] = React.useState<"HARI_KERJA" | "SABTU">("HARI_KERJA");
  const [otOperator, setOtOperator] = React.useState("Dedi (Operator Potong)");
  const [otSku, setOtSku] = React.useState("FJ-EFRA-29");
  const [otQty, setOtQty] = React.useState("20");
  const [otHours, setOtHours] = React.useState("2");
  const [otReason, setOtReason] = React.useState("Lonjakan pesanan EFRA dari marketplace");

  // 6-Step Wizard State
  const [wizardOpen, setWizardOpen] = React.useState(false);
  const [step, setStep] = React.useState(1);
  const [weekStart, setWeekStart] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [weekEnd, setWeekEnd] = React.useState(() =>
    new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10)
  );
  const [expandedSets, setExpandedSets] = React.useState<Record<string, boolean>>({
    "SET-J-EFRA-29": true,
    "SET-CC-B-29": true,
  });
  const [draftCompQty, setDraftCompQty] = React.useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const s of LINI1_SET_SPECS) {
      const f = SET_FORECAST[s.setSku] ?? { wma: 10, order: 2, stock: 5 };
      const rec = Math.max(0, Math.ceil((f.wma + f.order - f.stock) / 0.99));
      for (const c of s.components) {
        init[c.componentSku] = rec;
      }
    }
    return init;
  });
  const [includeWaste5Pct, setIncludeWaste5Pct] = React.useState(false); // Default NONAKTIF sesuai dokumen
  const [wizardNotes, setWizardNotes] = React.useState("");
  const [publishing, setPublishing] = React.useState(false);

  const loadData = React.useCallback(async () => {
    try {
      const res = await fetch("/api/operasional/stp-lini-1");
      const json = (await res.json()) as { stps?: StpL1Row[] };
      if (res.ok && Array.isArray(json.stps)) {
        setStps(json.stps);
      }
    } catch {
      // Fallback to local state
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const todayPlan = dailyPlans[selectedDayIdx] ?? dailyPlans[0];

  const uniqueSkusThisWeek = React.useMemo(() => {
    const set = new Set<string>();
    for (const d of dailyPlans) {
      for (const it of d.items) set.add(it.componentSku);
    }
    return set.size;
  }, [dailyPlans]);

  // Material check (Step 3) using exact fraction BOM
  const materialCheckGroups = React.useMemo(
    () =>
      calculateLini1MaterialCheck(
        draftCompQty,
        {
          "MDF-5MM": 18,
          "MDF-6MM": 42,
          "MDF-3MM": 36,
          "KACA-5MM": 15,
          "AMPLAS-ROL": 250,
          "CAT-FINISHING": 18000,
        },
        includeWaste5Pct
      ),
    [draftCompQty, includeWaste5Pct]
  );

  // Capacity check (Step 4) per operator & per SKU
  const capacityRows = React.useMemo(() => {
    const rows: Array<{
      sku: string;
      name: string;
      op1: number;
      op2: number;
      op3: number;
      op4: number;
      ttlMntPerPcs: number;
      qty: number;
      ttlAkhir: number;
    }> = [];
    for (const s of LINI1_SET_SPECS) {
      for (const c of s.components) {
        const qty = draftCompQty[c.componentSku] ?? 0;
        if (qty <= 0) continue;
        const ttl = c.opMinutes.op1 + c.opMinutes.op2 + c.opMinutes.op3 + c.opMinutes.op4;
        rows.push({
          sku: c.componentSku,
          name: c.componentName,
          op1: c.opMinutes.op1,
          op2: c.opMinutes.op2,
          op3: c.opMinutes.op3,
          op4: c.opMinutes.op4,
          ttlMntPerPcs: Number(ttl.toFixed(1)),
          qty,
          ttlAkhir: Math.round(ttl * qty),
        });
      }
    }
    return rows;
  }, [draftCompQty]);

  const opTotals = React.useMemo(() => {
    const totals = { op1: 0, op2: 0, op3: 0, op4: 0 };
    for (const r of capacityRows) {
      totals.op1 += Math.round(r.op1 * r.qty);
      totals.op2 += Math.round(r.op2 * r.qty);
      totals.op3 += Math.round(r.op3 * r.qty);
      totals.op4 += Math.round(r.op4 * r.qty);
    }
    return totals;
  }, [capacityRows]);

  const totalUsedMinutes = opTotals.op1 + opTotals.op2 + opTotals.op3 + opTotals.op4;
  const remainingMinutes = TOTAL_CAPACITY_MIN - totalUsedMinutes;

  // Actions
  const handleSendTodayStp = async (idx: number) => {
    const day = dailyPlans[idx];
    if (!day || day.status === "TERKIRIM") return;
    const totalPcs = day.items.reduce((s, i) => s + i.targetQty, 0);
    const ok = await confirm({
      title: `Kirim STP Hari Ini (${day.day}, ${day.dateLabel})?`,
      description: `${day.items.length} SKU komponen (${totalPcs} pcs) akan dikirim resmi ke Koordinator Lini 1 dan dikunci. Hari berikutnya tetap bisa diedit.`,
      confirmLabel: "Ya, Kirim & Kunci Hari Ini",
    });
    if (!ok) return;
    const nowTime = new Date().toTimeString().slice(0, 5);
    setDailyPlans((prev) =>
      prev.map((d, i) =>
        i === idx ? { ...d, status: "TERKIRIM", sentAt: nowTime } : d
      )
    );
    setNotice(`STP ${day.day} (${day.dateLabel}) terkirim resmi pukul ${nowTime} dan kini terkunci.`);
  };

  const handleConfirmTodayDone = async () => {
    const ok = await confirm({
      title: `Konfirmasi laporan produksi & QC ${todayPlan.day} selesai?`,
      description: "Menandakan hasil QC lolos dan pemakaian bahan aktual hari ini sudah diverifikasi Admin.",
      confirmLabel: "Ya, Konfirmasi Selesai",
    });
    if (!ok) return;
    setDailyPlans((prev) =>
      prev.map((d, i) =>
        i === selectedDayIdx ? { ...d, confirmedDone: true, status: "TERKIRIM" } : d
      )
    );
    setNotice(`Laporan produksi & hasil QC ${todayPlan.day} (${todayPlan.dateLabel}) dikonfirmasi selesai.`);
  };

  const handleUpdateDayItemQty = (dayIdx: number, sku: string, delta: number) => {
    setDailyPlans((prev) =>
      prev.map((d, i) => {
        if (i !== dayIdx || d.status === "TERKIRIM") return d;
        return {
          ...d,
          items: d.items.map((it) =>
            it.componentSku === sku
              ? { ...it, targetQty: Math.max(0, it.targetQty + delta) }
              : it
          ),
        };
      })
    );
  };

  const handleAddOvertime = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({
      title: "Kirim sesi lembur terpisah?",
      description: `${otOperator} · ${otSku} (${otQty} pcs) · ${otHours} jam (${
        otDayType === "SABTU" ? "Produksi Sabtu" : "Lembur Hari Kerja"
      }). Tugas reguler yang sudah dikirim tetap terkunci.`,
      confirmLabel: "Ya, Jadwalkan Lembur",
    });
    if (!ok) return;
    setOvertimes((prev) => [
      {
        id: `OT-${Date.now()}`,
        date: otDate,
        dayType: otDayType,
        operatorName: otOperator,
        componentSku: otSku,
        targetQty: Number(otQty) || 1,
        extraHours: Number(otHours) || 1,
        reason: otReason,
      },
      ...prev,
    ]);
    setOtModalOpen(false);
    setNotice("Sesi lembur terpisah ditambahkan ke STP minggu ini dan dikirim ke Koordinator Lini 1.");
  };

  const handleSaveWeeklyPlan = async () => {
    const activeItems = Object.entries(draftCompQty)
      .filter(([, qty]) => qty > 0)
      .map(([sku, targetQty]) => {
        const comp = LINI1_SET_SPECS.flatMap((s) => s.components).find(
          (c) => c.componentSku === sku
        );
        return {
          componentSku: sku,
          componentName: comp?.componentName ?? sku,
          operatorStage: comp?.opMinutes.op2 ? 2 : 1,
          targetQty,
          pointsPerPcs: 0,
          wagePerPcs: 0,
        };
      });

    if (activeItems.length === 0) {
      setError("Minimal satu komponen harus memiliki target produksi > 0.");
      return;
    }

    const ok = await confirm({
      title: "Simpan rencana STP mingguan?",
      description: `Rencana mingguan (${activeItems.length} komponen) akan disimpan sebagai draft Senin–Jumat. Anda tetap mengirim tugas resmi satu hari pada satu waktu.`,
      confirmLabel: "Ya, Simpan Rencana Mingguan",
    });
    if (!ok) return;

    setPublishing(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/stp-lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekStartDate: weekStart,
          weekEndDate: weekEnd,
          notes: wizardNotes || "Rencana mingguan (dikirim per hari)",
          items: activeItems,
        }),
      });
      if (!res.ok) {
        const j = (await res.json()) as { error?: string };
        throw new Error(j.error ?? "Gagal menyimpan STP Lini 1.");
      }
      setWizardOpen(false);
      setStep(1);
      setNotice("Rencana STP mingguan tersimpan. Gunakan tombol Kirim STP Hari Ini setiap pagi.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan STP.");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <AppShell role="ADMIN_OPERASIONAL">
      <PageTransition className="min-w-0 max-w-full space-y-5">
        <OpsPageHeader
          icon={<Wrench className="h-5 w-5" />}
          title="STP Produksi Lini 1"
          subtitle="Rencana komponen mingguan (Senin–Jumat) berbasis BOM pemakaian bahan per pcs. Tugas resmi dikirim satu hari pada satu waktu."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setOtModalOpen(true)}>
                <Clock className="h-4 w-4" />
                Tambah Lembur
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setWizardOpen((v) => !v);
                  setStep(1);
                }}
              >
                {wizardOpen ? (
                  <>
                    <ArrowLeft className="h-4 w-4" />
                    Kembali ke Jadwal
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Buat Rencana Mingguan
                  </>
                )}
              </Button>
            </div>
          }
        />

        {notice && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-status-success/40 bg-[#E2F3EC] px-4 py-3 text-sm text-[#155339]">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {notice}
            </span>
            <button type="button" onClick={() => setNotice(null)} className="text-xs underline">
              Tutup
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-status-danger/40 bg-[#FCE8E7] px-4 py-3 text-sm text-[#8B2320]">
            {error}
          </div>
        )}

        {wizardOpen ? (
          /* 6-STEP WIZARD */
          <div className="space-y-5 rounded-xl border border-border bg-surface p-5 shadow-card">
            {/* Stepper Pills */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
              {WIZARD_STEPS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    step === s.id
                      ? "bg-brand-dark text-white"
                      : step > s.id
                        ? "bg-[#E2F3EC] text-[#155339]"
                        : "bg-subtle text-text-secondary hover:text-text-primary"
                  }`}
                >
                  <span className="font-mono">{s.id}</span>
                  <span>{s.label}</span>
                </button>
              ))}
            </div>

            {/* TAHAP 1: STOK & PENJUALAN (SKU Set, Tanpa Ø, Tanpa Berjalan PS) */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-text-primary">
                    Tahap 1: Stok dan Penjualan (4-Week WMA)
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Menampilkan SKU Set produk (ditambah Plate Jam Normal) tanpa SKU bahan baku dan tanpa kolom Berjalan (PS).
                  </p>
                </div>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead className="border-b border-border bg-subtle/60 font-semibold text-text-secondary">
                      <tr>
                        <th className="px-3 py-2.5">SKU Set</th>
                        <th className="px-3 py-2.5">Produk & Komponen Lini 1</th>
                        <th className="px-3 py-2.5 text-right">WMA (PD)</th>
                        <th className="px-3 py-2.5 text-right">Order (PP)</th>
                        <th className="px-3 py-2.5 text-right">Stok L1 (ST)</th>
                        <th className="px-3 py-2.5 text-right">Rekomendasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {LINI1_SET_SPECS.map((s) => {
                        const f = SET_FORECAST[s.setSku] ?? { wma: 10, order: 2, stock: 5 };
                        const rec = Math.max(0, Math.ceil((f.wma + f.order - f.stock) / 0.99));
                        return (
                          <tr key={s.setSku} className="hover:bg-subtle/30">
                            <td className="px-3 py-2.5 font-mono font-semibold text-action-primary">
                              {s.setSku}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-text-primary">{s.setName}</div>
                              <div className="text-[11px] text-text-secondary">
                                {s.components.map((c) => c.componentSku).join(" · ")}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">{f.wma} pcs</td>
                            <td className="px-3 py-2.5 text-right tabular-nums">{f.order} pcs</td>
                            <td className="px-3 py-2.5 text-right tabular-nums">{f.stock} pcs</td>
                            <td className="px-3 py-2.5 text-right font-bold tabular-nums text-action-primary">
                              {rec} pcs
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAHAP 2: DRAF STP MINGGUAN (Expandable Set -> Komponen, Tanpa Poin & Tanpa Tahap Operator) */}
            {step === 2 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-text-primary">
                      Tahap 2: Draf Target STP Lini 1
                    </h2>
                    <p className="text-xs text-text-secondary">
                      Klik SKU Set untuk menyesuaikan target per komponen (stok Frame, Kaca, dan Tutup bisa berbeda).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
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

                <div className="space-y-2">
                  {LINI1_SET_SPECS.map((s) => {
                    const isOpen = Boolean(expandedSets[s.setSku]);
                    const firstCompQty = draftCompQty[s.components[0]?.componentSku] ?? 0;
                    return (
                      <div
                        key={s.setSku}
                        className="overflow-hidden rounded-lg border border-border bg-canvas"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSets((prev) => ({ ...prev, [s.setSku]: !isOpen }))
                            }
                            className="flex items-center gap-2 text-left"
                          >
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4 text-text-secondary" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-text-secondary" />
                            )}
                            <div>
                              <span className="font-mono text-xs font-semibold text-action-primary">
                                {s.setSku}
                              </span>
                              <span className="ml-2 text-sm font-semibold text-text-primary">
                                {s.setName}
                              </span>
                            </div>
                          </button>

                          <div className="flex items-center gap-2">
                            <span className="text-xs text-text-secondary">Target set:</span>
                            <input
                              type="number"
                              min={0}
                              value={firstCompQty}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value));
                                setDraftCompQty((prev) => {
                                  const next = { ...prev };
                                  for (const c of s.components) next[c.componentSku] = val;
                                  return next;
                                });
                              }}
                              className="h-8 w-20 rounded-md border border-border-input bg-surface px-2 text-right text-xs font-semibold tabular-nums"
                            />
                            <span className="text-xs text-text-secondary">pcs</span>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="divide-y divide-border border-t border-border bg-surface">
                            {s.components.map((c) => (
                              <div
                                key={c.componentSku}
                                className="flex flex-wrap items-center justify-between gap-2 px-8 py-2 text-xs"
                              >
                                <div>
                                  <span className="font-mono font-semibold text-text-primary">
                                    {c.componentSku}
                                  </span>
                                  <span className="ml-2 text-text-secondary">
                                    {c.componentName} · {c.materialLabel} (1/{c.piecesPerSheet} lbr/pcs)
                                  </span>
                                  {c.compatibleWith && (
                                    <span className="ml-2 rounded bg-[#EDF5F6] px-1.5 py-0.5 text-[10px] font-medium text-action-primary">
                                      Kompatibel dg {c.compatibleWith}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="number"
                                    min={0}
                                    value={draftCompQty[c.componentSku] ?? 0}
                                    onChange={(e) =>
                                      setDraftCompQty((prev) => ({
                                        ...prev,
                                        [c.componentSku]: Math.max(0, Number(e.target.value)),
                                      }))
                                    }
                                    className="h-8 w-20 rounded-md border border-border-input bg-canvas px-2 text-right font-semibold tabular-nums"
                                  />
                                  <span className="text-text-secondary">pcs</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAHAP 3: CEK BAHAN (BOM Pemakaian Bahan per Pcs + Toggle Cadangan 5%) */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-text-primary">
                      Tahap 3: Cek Bahan Baku (BOM per Pcs)
                    </h2>
                    <p className="text-xs text-text-secondary">
                      Pecahan dijumlahkan per kelompok bahan & ketebalan, lalu dibulatkan ke atas sekali. Amplas (m) dan cat (ml) tetap eksak.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-semibold text-text-primary">
                    <input
                      type="checkbox"
                      checked={includeWaste5Pct}
                      onChange={(e) => setIncludeWaste5Pct(e.target.checked)}
                      className="h-4 w-4 accent-action-primary"
                    />
                    <span>Cadangan potong 5%</span>
                  </label>
                </div>

                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="border-b border-border bg-subtle/60 font-semibold text-text-secondary">
                      <tr>
                        <th className="px-3 py-2.5">Bahan & Spesifikasi</th>
                        <th className="px-3 py-2.5 text-right">Sebelum Pembulatan</th>
                        <th className="px-3 py-2.5 text-right">Cadangan 5%</th>
                        <th className="px-3 py-2.5 text-right">Perlu Disiapkan</th>
                        <th className="px-3 py-2.5 text-right">Stok Tersedia</th>
                        <th className="px-3 py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {materialCheckGroups.map((g) => (
                        <tr key={g.key}>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-text-primary">
                              {g.materialLabel}
                            </div>
                            <div className="text-[11px] text-text-secondary">
                              {g.sheetSpec} · {g.breakdown.length} komponen
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {g.rawNeeded.toFixed(2)} {g.unit}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-text-secondary">
                            {g.unit === "lembar" && includeWaste5Pct
                              ? `+${(g.withBuffer - g.rawNeeded).toFixed(2)}`
                              : "Nonaktif"}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-text-primary">
                            {g.preparedQty} {g.unit}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {g.stockAvailable} {g.unit}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <StatusBadge
                              status={g.sufficient ? "SELESAI" : "KRITIS"}
                              label={g.sufficient ? "Cukup" : "Kurang"}
                              tone={g.sufficient ? "success" : "danger"}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAHAP 4: CEK KAPASITAS (Acuan 2.100 mnt/operator, Total 8.400 mnt + Detail per SKU) */}
            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-text-primary">
                    Tahap 4: Cek Kapasitas Produksi Lini 1
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Acuan 5 hari × 7 jam efektif = 2.100 menit/operator/minggu (4 operator = 8.400 menit).
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <KpiCard label="SKU dalam STP" value={`${capacityRows.length} SKU`} />
                  <KpiCard label="Penggunaan Kapasitas" value={`${totalUsedMinutes.toLocaleString("id-ID")} mnt`} />
                  <KpiCard label="Kapasitas Lini 1" value={`${TOTAL_CAPACITY_MIN.toLocaleString("id-ID")} mnt`} />
                  <KpiCard
                    label="Sisa Kapasitas"
                    value={`${remainingMinutes.toLocaleString("id-ID")} mnt`}
                    emphasis={remainingMinutes < 0 ? "accent" : "default"}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { id: "OP1", name: "Operator 1 · Jam & Plate", used: opTotals.op1 },
                    { id: "OP2", name: "Operator 2 · Cermin & Kaca", used: opTotals.op2 },
                    { id: "OP3", name: "Operator 3 · Amplas & Lem", used: opTotals.op3 },
                    { id: "OP4", name: "Operator 4 · Cat & Finishing", used: opTotals.op4 },
                  ].map((op) => {
                    const pct = Math.round((op.used / CAPACITY_PER_OP_MIN) * 100);
                    return (
                      <div key={op.id} className="rounded-lg border border-border bg-canvas p-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-text-primary">{op.name}</span>
                          <span className={pct > 100 ? "font-bold text-status-danger" : "font-semibold text-[#155339]"}>
                            {pct}%
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-subtle">
                          <div
                            className={`h-full rounded-full ${pct > 100 ? "bg-status-danger" : "bg-action-primary"}`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] tabular-nums text-text-secondary">
                          {op.used} / {CAPACITY_PER_OP_MIN} menit
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="border-b border-border bg-subtle/60 font-semibold text-text-secondary">
                      <tr>
                        <th className="px-3 py-2.5">SKU Komponen</th>
                        <th className="px-3 py-2.5 text-right">OP1</th>
                        <th className="px-3 py-2.5 text-right">OP2</th>
                        <th className="px-3 py-2.5 text-right">OP3</th>
                        <th className="px-3 py-2.5 text-right">OP4</th>
                        <th className="px-3 py-2.5 text-right">TTL MNT</th>
                        <th className="px-3 py-2.5 text-right">JMH PCS</th>
                        <th className="px-3 py-2.5 text-right">TTL AKHIR (mnt)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {capacityRows.map((r) => (
                        <tr key={r.sku}>
                          <td className="px-3 py-2 font-mono font-semibold text-action-primary">
                            {r.sku}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">{r.op1 || "—"}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{r.op2 || "—"}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{r.op3 || "—"}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{r.op4 || "—"}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{r.ttlMntPerPcs}</td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums">{r.qty}</td>
                          <td className="px-3 py-2 text-right font-bold tabular-nums text-text-primary">
                            {r.ttlAkhir.toLocaleString("id-ID")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAHAP 5: JADWAL HARIAN SENIN–JUMAT (Tanpa Beban Poin) */}
            {step === 5 && (
              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-canvas p-4">
                  <h3 className="text-sm font-bold text-text-primary">
                    Alur STP Lini 1 dan Lembur
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
                    <div className="rounded-lg border border-border bg-surface p-3">
                      <p className="font-bold text-text-primary">1. Rencana mingguan</p>
                      <p className="mt-1 text-text-secondary">
                        Admin membagi target Senin–Jumat. Lini 1 melihat hari mendatang sebagai Perkiraan.
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-surface p-3">
                      <p className="font-bold text-text-primary">2. Kirim STP Hari Ini</p>
                      <p className="mt-1 text-text-secondary">
                        Admin cek kondisi terbaru, lalu kirim tugas hari ini. Tugas terkunci setelah dikirim.
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-surface p-3">
                      <p className="font-bold text-text-primary">3. Kerjakan & laporkan</p>
                      <p className="mt-1 text-text-secondary">
                        Lini 1 catat hasil & bahan aktual. Hasil lolos QC masuk stok. Hari berikutnya tetap bisa diedit.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {dailyPlans.map((d) => {
                    const totPcs = d.items.reduce((s, i) => s + i.targetQty, 0);
                    const totMin = d.items.reduce((s, i) => s + i.minutes, 0);
                    return (
                      <div key={d.day} className="rounded-lg border border-border bg-canvas p-3 text-xs">
                        <div className="flex items-center justify-between border-b border-border pb-2">
                          <span className="font-bold text-text-primary">{d.day}</span>
                          <span className="font-semibold tabular-nums text-action-primary">
                            {totPcs} pcs
                          </span>
                        </div>
                        <div className="mt-2 space-y-1.5">
                          {d.items.map((it) => (
                            <div key={it.componentSku} className="flex justify-between gap-1">
                              <span className="truncate font-mono text-[11px] text-text-primary">
                                {it.componentSku}
                              </span>
                              <span className="shrink-0 tabular-nums text-text-secondary">
                                {it.targetQty} pcs
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 border-t border-border pt-2 text-[11px] text-text-secondary">
                          Estimasi: <strong className="text-text-primary">{totMin} mnt</strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAHAP 6: SIMPAN RENCANA */}
            {step === 6 && (
              <div className="space-y-4">
                <h2 className="text-base font-bold text-text-primary">
                  Tahap 6: Simpan Rencana Mingguan
                </h2>
                <p className="text-xs text-text-secondary">
                  Rencana minggu {weekStart} s.d. {weekEnd} siap disimpan. Setelah disimpan, kirim tugas resmi ke Lini 1 setiap pagi melalui tombol Kirim STP Hari Ini.
                </p>
                <Textarea
                  label="Catatan rencana mingguan (opsional)"
                  value={wizardNotes}
                  onChange={(e) => setWizardNotes(e.target.value)}
                  placeholder="Contoh: Prioritas Frame EFRA dan Cermin Bulat 40 untuk promo awal bulan."
                  rows={3}
                />
              </div>
            )}

            {/* Wizard Footer */}
            <div className="flex items-center justify-between border-t border-border pt-4">
              <Button
                variant="secondary"
                size="sm"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
              >
                <ArrowLeft className="h-4 w-4" />
                Kembali
              </Button>
              {step < 6 ? (
                <Button size="sm" onClick={() => setStep((s) => Math.min(6, s + 1))}>
                  Lanjutkan
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button size="sm" loading={publishing} onClick={() => void handleSaveWeeklyPlan()}>
                  Simpan Rencana Mingguan
                </Button>
              )}
            </div>
          </div>
        ) : (
          /* MAIN DASHBOARD VIEW */
          <>
            {/* 4 KPI Cards Baru sesuai dokumen revisi */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <KpiCard
                label="STP Hari Ini"
                value={
                  todayPlan.status === "TERKIRIM"
                    ? `Terkirim · ${todayPlan.sentAt ?? "08.00"}`
                    : `Belum dikirim · ${todayPlan.day}`
                }
                helper={
                  todayPlan.status === "TERKIRIM"
                    ? "Tugas resmi terkunci di Lini 1"
                    : "Cek bahan & klik Kirim STP Hari Ini"
                }
                emphasis="primary"
                icon={<Calendar className="h-4 w-4" />}
              />
              <KpiCard
                label="SKU di STP Minggu Ini"
                value={`${uniqueSkusThisWeek} SKU`}
                helper="Kode komponen unik dalam STP aktif"
                icon={<Wrench className="h-4 w-4" />}
              />
              <KpiCard
                label="SKU Kritis"
                value="2 SKU"
                helper="Stok siap pakai belum cukup utk Lini 2"
                emphasis="accent"
                icon={<AlertTriangle className="h-4 w-4" />}
              />
              <KpiCard
                label="Perlu Tindak Lanjut"
                value="3 masalah"
                helper="Bahan kurang, operator absen, QC tertunda"
                icon={<Clock className="h-4 w-4" />}
              />
            </div>

            {/* 12-Col Responsive Split: Left 8 Cols (Jadwal Senin-Jumat + Lembur + Riwayat), Right 4 Cols (Daftar SKU Hari Ini) */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-8">
                {/* Jadwal STP Senin - Jumat (Editable untuk yang belum dikirim, Terkunci untuk yang sudah dikirim) */}
                <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <h2 className="text-base font-bold text-text-primary">
                        Jadwal STP Minggu Ini (Senin – Jumat)
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Hari yang belum dikirim berstatus Perkiraan dan dapat diedit. Setelah klik Kirim STP Hari Ini, tugas hari tersebut terkunci.
                      </p>
                    </div>
                  </div>

                  {/* Day Tabs */}
                  <div className="mt-4 grid grid-cols-5 gap-2">
                    {dailyPlans.map((d, idx) => (
                      <button
                        key={d.day}
                        type="button"
                        onClick={() => setSelectedDayIdx(idx)}
                        className={`rounded-lg border p-2.5 text-left transition-colors ${
                          selectedDayIdx === idx
                            ? "border-brand-dark bg-brand-dark text-white"
                            : "border-border bg-canvas text-text-primary hover:bg-subtle"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold">{d.day}</span>
                          {d.status === "TERKIRIM" && <Lock className="h-3 w-3 opacity-80" />}
                        </div>
                        <div className="mt-0.5 text-[11px] opacity-80">{d.dateLabel}</div>
                        <div className="mt-1 text-[10px] font-semibold uppercase tracking-wide opacity-90">
                          {d.status === "TERKIRIM" ? "Terkirim" : "Perkiraan"}
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Selected Day Editor / Locked View */}
                  <div className="mt-4 rounded-xl border border-border bg-canvas p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-text-primary">
                            {todayPlan.day}, {todayPlan.dateLabel}
                          </h3>
                          <StatusBadge
                            status={todayPlan.status === "TERKIRIM" ? "SELESAI" : "PENGAJUAN"}
                            label={
                              todayPlan.status === "TERKIRIM"
                                ? `Terkirim · ${todayPlan.sentAt ?? "08.00"} (Terkunci)`
                                : "Perkiraan · Belum dikirim"
                            }
                            tone={todayPlan.status === "TERKIRIM" ? "success" : "warning"}
                          />
                        </div>
                      </div>
                      {todayPlan.status !== "TERKIRIM" && (
                        <Button
                          size="sm"
                          onClick={() => void handleSendTodayStp(selectedDayIdx)}
                        >
                          <Send className="h-3.5 w-3.5" />
                          Kirim STP Hari Ini
                        </Button>
                      )}
                    </div>

                    <div className="mt-3 divide-y divide-border rounded-lg border border-border bg-surface">
                      {todayPlan.items.map((it) => (
                        <div
                          key={it.componentSku}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <span className="font-mono font-semibold text-action-primary">
                              {it.componentSku}
                            </span>
                            <span className="ml-2 font-medium text-text-primary">
                              {it.componentName}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {todayPlan.status === "TERKIRIM" ? (
                              <span className="font-bold tabular-nums text-text-primary">
                                {it.targetQty} pcs
                              </span>
                            ) : (
                              <div className="inline-flex items-center rounded border border-border-input bg-canvas">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateDayItemQty(selectedDayIdx, it.componentSku, -2)
                                  }
                                  className="px-2 py-1 font-bold hover:bg-subtle"
                                >
                                  −
                                </button>
                                <span className="min-w-[3.5rem] text-center font-semibold tabular-nums">
                                  {it.targetQty} pcs
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateDayItemQty(selectedDayIdx, it.componentSku, 2)
                                  }
                                  className="px-2 py-1 font-bold hover:bg-subtle"
                                >
                                  +
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 rounded-lg bg-brand-dark px-3.5 py-2.5 text-xs text-white">
                      <strong>Sabtu untuk laporan & pengecekan stok:</strong> Kapasitas produksi reguler Sabtu = 0. Bila mendesak, jadwalkan sesi lembur terpisah.
                    </div>
                  </div>

                  {/* Sesi Lembur Terpisah */}
                  {overtimes.length > 0 && (
                    <div className="mt-4 space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                        Sesi Lembur Terjadwal Minggu Ini
                      </h4>
                      {overtimes.map((ot) => (
                        <div
                          key={ot.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DFB984] bg-[#FBF0DF] px-3.5 py-2.5 text-xs text-[#784812]"
                        >
                          <div>
                            <strong>{ot.operatorName}</strong> · {ot.componentSku} ({ot.targetQty} pcs) · {ot.extraHours} jam
                            <div className="text-[11px] opacity-90">{ot.reason}</div>
                          </div>
                          <span className="font-mono font-semibold">
                            {ot.date} ({ot.dayType === "SABTU" ? "Sabtu" : "Hari Kerja"})
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Riwayat STP Mingguan */}
                <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
                  <h2 className="text-base font-bold text-text-primary">Riwayat STP Lini 1</h2>
                  <div className="mt-3 overflow-x-auto rounded-lg border border-border">
                    <table className="w-full min-w-[520px] text-left text-xs">
                      <thead className="border-b border-border bg-subtle/60 font-semibold text-text-secondary">
                        <tr>
                          <th className="px-3 py-2.5">ID STP</th>
                          <th className="px-3 py-2.5">Periode</th>
                          <th className="px-3 py-2.5 text-right">Jumlah SKU</th>
                          <th className="px-3 py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {stps.map((s) => (
                          <tr key={s.id}>
                            <td className="px-3 py-2.5 font-mono font-semibold text-action-primary">
                              {s.stpCode}
                            </td>
                            <td className="px-3 py-2.5 text-text-secondary">
                              {formatDate(s.weekStartDate)} – {formatDate(s.weekEndDate)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                              {s.items.length} SKU
                            </td>
                            <td className="px-3 py-2.5">
                              <StatusBadge status={s.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Right 4 Cols: Daftar SKU Hari Ini (Sesuai Revisi Hal. 2) */}
              <div className="lg:col-span-4">
                <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
                  <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                        DAFTAR SKU HARI INI
                      </p>
                      <h3 className="mt-0.5 text-base font-bold text-text-primary">
                        {todayPlan.day}, {todayPlan.dateLabel}
                      </h3>
                    </div>
                    <StatusBadge
                      status={todayPlan.confirmedDone ? "SELESAI" : "BERJALAN"}
                      label={todayPlan.confirmedDone ? "Terkonfirmasi" : "Aktif"}
                      tone={todayPlan.confirmedDone ? "success" : "warning"}
                    />
                  </div>

                  <div className="mt-3 space-y-2">
                    {todayPlan.items.map((it) => {
                      const done = it.qcPassed >= it.targetQty;
                      return (
                        <div
                          key={it.componentSku}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2.5 text-xs"
                        >
                          <div>
                            <div className="font-mono font-semibold text-text-primary">
                              {it.componentSku}
                            </div>
                            <div className="text-text-secondary">
                              {it.componentName} ({it.qcPassed}/{it.targetQty} pcs)
                            </div>
                          </div>
                          <StatusBadge
                            status={done ? "SELESAI" : "PENGAJUAN"}
                            label={done ? "Selesai" : "Belum"}
                            tone={done ? "success" : "warning"}
                          />
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 space-y-2.5 border-t border-border pt-4">
                    <Button
                      variant="secondary"
                      className="w-full"
                      size="sm"
                      onClick={() => setQcDrawerOpen(true)}
                    >
                      Lihat Laporan Hasil QC
                    </Button>
                    <Button
                      className="w-full"
                      size="sm"
                      disabled={todayPlan.confirmedDone}
                      onClick={() => void handleConfirmTodayDone()}
                    >
                      {todayPlan.confirmedDone
                        ? "STP Hari Ini Sudah Dikonfirmasi"
                        : "Konfirmasi Selesai Hari Ini"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Drawer Laporan Hasil QC & Pemakaian Bahan Hari Ini */}
        <SlideDrawer
          open={qcDrawerOpen}
          onClose={() => setQcDrawerOpen(false)}
          side="right"
          ariaLabel="Laporan hasil QC hari ini"
          className="max-w-full sm:max-w-lg"
        >
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-text-primary">
                  Laporan Hasil QC · {todayPlan.day}, {todayPlan.dateLabel}
                </h3>
                <p className="text-xs text-text-secondary">
                  Rincian lolos QC, gagal/rework, dan pemakaian bahan aktual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQcDrawerOpen(false)}
                className="rounded-md p-1.5 text-text-secondary hover:bg-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="overflow-hidden rounded-lg border border-border">
                <table className="w-full text-left">
                  <thead className="border-b border-border bg-subtle/60 text-text-secondary">
                    <tr>
                      <th className="px-3 py-2">SKU</th>
                      <th className="px-3 py-2 text-right">Target</th>
                      <th className="px-3 py-2 text-right">Lolos QC</th>
                      <th className="px-3 py-2 text-right">Gagal / Rework</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface">
                    {todayPlan.items.map((it) => (
                      <tr key={it.componentSku}>
                        <td className="px-3 py-2 font-mono font-semibold">{it.componentSku}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{it.targetQty} pcs</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#155339]">
                          {it.qcPassed} pcs
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-status-danger">
                          {it.qcFailed} pcs
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl border border-border bg-canvas p-4">
                <h4 className="font-bold text-text-primary">Pemakaian Bahan Aktual</h4>
                <div className="mt-2 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-text-secondary">MDF 5 mm (122 × 244 cm)</span>
                    <strong className="tabular-nums">2 lembar (sisa layak: 0,4 lbr)</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-secondary">MDF 3 mm (122 × 244 cm)</span>
                    <strong className="tabular-nums">1 lembar</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-secondary">Amplas rol grit 180</span>
                    <strong className="tabular-nums">1,8 meter</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-secondary">Cat kayu finishing</span>
                    <strong className="tabular-nums">420 ml</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </SlideDrawer>

        {/* Modal Tambah Sesi Lembur */}
        <Modal
          open={otModalOpen}
          onClose={() => setOtModalOpen(false)}
          title="Jadwalkan Sesi Lembur Terpisah"
          description="Sesi lembur terhubung ke STP minggu ini tanpa mengubah tugas reguler yang sudah terkunci."
          footer={
            <>
              <Button variant="secondary" onClick={() => setOtModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" form="overtime-form">
                Kirim Sesi Lembur
              </Button>
            </>
          }
        >
          <form id="overtime-form" onSubmit={handleAddOvertime} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Tanggal Lembur"
                type="date"
                required
                value={otDate}
                onChange={(e) => setOtDate(e.target.value)}
              />
              <Select
                label="Jenis Hari"
                value={otDayType}
                onChange={(e) => setOtDayType(e.target.value as "HARI_KERJA" | "SABTU")}
              >
                <option value="HARI_KERJA">Lembur Hari Kerja</option>
                <option value="SABTU">Produksi Hari Sabtu</option>
              </Select>
            </div>
            <Input
              label="Operator"
              required
              value={otOperator}
              onChange={(e) => setOtOperator(e.target.value)}
            />
            <div className="grid grid-cols-3 gap-2">
              <Input
                label="SKU Komponen"
                required
                value={otSku}
                onChange={(e) => setOtSku(e.target.value)}
              />
              <Input
                label="Target (pcs)"
                type="number"
                min={1}
                value={otQty}
                onChange={(e) => setOtQty(e.target.value)}
              />
              <Input
                label="Durasi (jam)"
                type="number"
                min={1}
                max={8}
                value={otHours}
                onChange={(e) => setOtHours(e.target.value)}
              />
            </div>
            <Textarea
              label="Alasan lembur"
              required
              value={otReason}
              onChange={(e) => setOtReason(e.target.value)}
              rows={2}
            />
          </form>
        </Modal>
      </PageTransition>
    </AppShell>
  );
}
