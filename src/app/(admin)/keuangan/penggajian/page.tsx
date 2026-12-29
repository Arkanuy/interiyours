"use client";

import * as React from "react";
import {
  Plus,
  CheckCircle2,
  Banknote,
  Edit3,
  ShieldCheck,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  Input,
  Select,
  StatusBadge,
  Modal,
  Tabs,
  PageTransition,
  AnimatedCard,
  KpiCard,
  EmptyState,
  useConfirm,
} from "@/components/ui";
import { formatDate, formatRupiah } from "@/lib/utils";

interface PayrollItemRow {
  id: string;
  employeeId: string;
  basePay: number;
  boronganPay: number;
  overtimePay: number;
  allowance: number;
  deduction: number;
  netPay: number;
  notes: string | null;
  employee: {
    id: string;
    empCode: string;
    name: string;
    division: string;
    position: string;
    employeeType: "TETAP" | "BORONGAN" | "HARIAN";
  };
}

interface PayrollRunRow {
  id: string;
  payrollCode: string | null;
  period: string;
  startDate: string;
  endDate: string;
  status: "DRAFT" | "FINAL" | "DIBAYAR" | "DITOLAK";
  totalGross: number;
  totalNet: number;
  createdAt: string;
  items: PayrollItemRow[];
}

interface Lini1OperatorDetail {
  employeeId: string | null;
  operatorName: string;
  operatorStage: number;
  totalGoodQty: number;
  qcPassedQty: number;
  unpaidQcQty: number;
  totalDefectQty: number;
  estimatedWage: number;
  logs: Array<{
    id: string;
    date: string;
    componentSku: string;
    componentName: string;
    qtyDone: number;
    wagePerPcs: number;
    qcStatus: string;
    payrollProcessed: boolean;
  }>;
}

interface PayrollResponse {
  runs: PayrollRunRow[];
  accounts: Array<{ id: string; code: string; name: string; balance: number }>;
  lini1Operators: Lini1OperatorDetail[];
  tariffRates: Array<{
    id: string;
    componentSku: string;
    componentName: string;
    operatorStage: number;
    wagePerPcs: number;
    completedQty: number;
    defectQty: number;
    qcStatus: string;
  }>;
}

export default function PenggajianPage() {
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = React.useState("ringkasan");
  const [data, setData] = React.useState<PayrollResponse | null>(null);
  const [selectedRunId, setSelectedRunId] = React.useState<string>("");
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ tone: "success" | "error"; text: string } | null>(null);

  // Modals
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editItem, setEditItem] = React.useState<PayrollItemRow | null>(null);
  const [selectedOperator, setSelectedOperator] = React.useState<Lini1OperatorDetail | null>(null);
  const [payAccountId, setPayAccountId] = React.useState("");

  const [runForm, setRunForm] = React.useState({
    period: "2026-12-W4",
    startDate: "2026-12-21",
    endDate: "2026-12-26",
    mode: "MINGGUAN",
  });

  const [itemForm, setItemForm] = React.useState({
    basePay: "0",
    boronganPay: "0",
    overtimePay: "0",
    allowance: "0",
    deduction: "0",
    notes: "",
  });

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/keuangan/payroll");
      const json = (await res.json()) as PayrollResponse & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat data penggajian.");
      setData(json);
      if (json.runs.length > 0) {
        setSelectedRunId((prev) =>
          json.runs.some((r) => r.id === prev) ? prev : json.runs[0].id
        );
      }
      if (json.accounts.length > 0) {
        setPayAccountId((prev) => prev || json.accounts[0].id);
      }
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "Gagal memuat data.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeRun =
    data?.runs.find((r) => r.id === selectedRunId) ?? data?.runs[0] ?? null;

  const handleCreateRun = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Buat periode penggajian baru?", description: "Sistem akan menghitung gaji otomatis dari absensi dan hasil QC Lini 1.", confirmLabel: "Ya, Buat Periode" });
    if (!ok) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_run", ...runForm }),
      });
      const json = (await res.json()) as { run?: PayrollRunRow; error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal membuat periode penggajian.");
      setCreateOpen(false);
      if (json.run) setSelectedRunId(json.run.id);
      setFeedback({ tone: "success", text: `Periode penggajian ${runForm.period} berhasil dibuat.` });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal membuat periode." });
    } finally {
      setSubmitting(false);
    }
  };

  const openEditSlip = (item: PayrollItemRow) => {
    setEditItem(item);
    setItemForm({
      basePay: String(item.basePay),
      boronganPay: String(item.boronganPay),
      overtimePay: String(item.overtimePay),
      allowance: String(item.allowance),
      deduction: String(item.deduction),
      notes: item.notes ?? "",
    });
  };

  const handleUpdateSlip = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Perbarui slip gaji?", description: "Perubahan nominal tunjangan/potongan slip gaji akan disimpan.", confirmLabel: "Ya, Simpan" });
    if (!ok) return;

    if (!editItem) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_item",
          itemId: editItem.id,
          basePay: Number(itemForm.basePay),
          boronganPay: Number(itemForm.boronganPay),
          overtimePay: Number(itemForm.overtimePay),
          allowance: Number(itemForm.allowance),
          deduction: Number(itemForm.deduction),
          notes: itemForm.notes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memperbarui slip gaji.");
      setEditItem(null);
      setFeedback({ tone: "success", text: "Slip gaji karyawan berhasil diperbarui." });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal memperbarui." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveRun = async () => {
    const ok = await confirm({ title: "Setujui periode penggajian?", description: "Periode gaji akan difinalisasi dan siap dibayarkan.", confirmLabel: "Ya, Setujui", tone: "warning" });
    if (!ok) return;

    if (!activeRun) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve", runId: activeRun.id }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menyetujui penggajian.");
      setFeedback({ tone: "success", text: `Penggajian ${activeRun.period} disetujui (Final) dan siap dibayarkan.` });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal menyetujui." });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayRun = async () => {
    const ok = await confirm({ title: "Bayarkan gaji sekarang?", description: "Saldo rekening Kas/Bank akan dipotong dan transaksi gaji akan dicatat.", confirmLabel: "Ya, Bayarkan", tone: "danger" });
    if (!ok) return;

    if (!activeRun || !payAccountId) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pay",
          runId: activeRun.id,
          accountId: payAccountId,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memproses pembayaran gaji.");
      setFeedback({
        tone: "success",
        text: `Pembayaran penggajian ${activeRun.period} selesai dan mutasi pengeluaran tercatat.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal membayar." });
    } finally {
      setSubmitting(false);
    }
  };

  const lini1Items = activeRun?.items.filter((i) => i.employee.division === "LINI_1") ?? [];
  const lini2Items = activeRun?.items.filter((i) => i.employee.division === "LINI_2") ?? [];
  const packingItems = activeRun?.items.filter((i) => i.employee.division === "PACKING") ?? [];
  const adminItems =
    activeRun?.items.filter(
      (i) => i.employee.division === "OPERASIONAL" || i.employee.division === "KEUANGAN"
    ) ?? [];

  const sumNet = (arr: PayrollItemRow[]) => arr.reduce((s, i) => s + i.netPay, 0);

  const pendingApprovalCount = (data?.runs ?? []).filter((r) => r.status === "DRAFT").length;
  const readyToPayCount = (data?.runs ?? []).filter((r) => r.status === "FINAL").length;
  const paidCount = (data?.runs ?? []).filter((r) => r.status === "DIBAYAR").length;

  return (
    <AppShell role="ADMIN_KEUANGAN">
      <PageTransition className="min-w-0 max-w-full space-y-5">
        {/* Figma Header with Dark Icon Badge */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-dark text-white">
              <Banknote className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-text-primary">
                Ringkasan Penggajian
              </h1>
              <p className="text-sm text-text-secondary">
                Hitung upah borongan 4 operator Lini 1 berbasis hasil lolos QC, gaji Lini 2, dan Tim Packing.
              </p>
            </div>
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-2">
            {data && data.runs.length > 0 && (
              <select
                aria-label="Pilih periode penggajian"
                value={selectedRunId}
                onChange={(e) => setSelectedRunId(e.target.value)}
                className="h-9 max-w-full rounded-md border border-border-input bg-surface px-3 text-sm font-medium text-text-primary"
              >
                {data.runs.map((r) => (
                  <option key={r.id} value={r.id}>
                    Periode {r.period} ({r.status})
                  </option>
                ))}
              </select>
            )}
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Buat Periode Baru
            </Button>
          </div>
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
            <button type="button" onClick={() => setFeedback(null)} aria-label="Tutup pesan">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* 6 Tabs matching Figma / Modul Penggajian */}
        <div className="w-full max-w-full overflow-x-auto">
          <Tabs
            layoutId="payroll-tabs"
            activeId={activeTab}
            onChange={setActiveTab}
            items={[
              { id: "ringkasan", label: "Ringkasan" },
              { id: "lini", label: "Perhitungan" },
              { id: "persetujuan", label: "Pemeriksaan & Persetujuan" },
              { id: "pembayaran", label: "Pembayaran Gaji" },
              { id: "riwayat", label: "Riwayat", count: data?.runs.length ?? 0 },
              { id: "pengaturan", label: "Pengaturan" },
            ]}
          />
        </div>

        {loading ? (
          <div className="rounded-lg border border-border bg-surface py-12 text-center text-xs text-text-secondary">
            Memuat data penggajian...
          </div>
        ) : !activeRun && activeTab !== "pengaturan" ? (
          <AnimatedCard className="p-6">
            <EmptyState
              title="Belum ada periode penggajian"
              description="Buat periode penggajian mingguan atau bulanan untuk memulai perhitungan upah."
              action={
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  Buat Periode Penggajian
                </Button>
              }
            />
          </AnimatedCard>
        ) : (
          <>
            {/* TAB 1: RINGKASAN */}
            {activeTab === "ringkasan" && activeRun && (
              <div className="space-y-5">
                {/* Figma 3-Col Period Strip */}
                <div className="grid gap-3 rounded-xl border border-border bg-surface p-4 shadow-card sm:grid-cols-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-text-secondary">Periode penggajian</div>
                    <div className="mt-1 font-mono text-sm font-semibold text-text-primary">
                      {activeRun.payrollCode ?? activeRun.period} ({activeRun.period})
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-text-secondary">Jadwal pembayaran</div>
                    <div className="mt-1 text-sm font-semibold text-text-primary">
                      {formatDate(activeRun.startDate)} s.d. {formatDate(activeRun.endDate)}
                    </div>
                  </div>
                  <div className="min-w-0 sm:text-right">
                    <div className="text-xs font-medium text-text-secondary">Status periode</div>
                    <div className="mt-1">
                      <StatusBadge status={activeRun.status} showDot />
                    </div>
                  </div>
                </div>

                {/* Figma 4x2 KPI Cards */}
                <div className="grid gap-3.5 grid-cols-2 lg:grid-cols-4">
                  <KpiCard
                    label="Total estimasi gaji"
                    value={activeRun.totalNet}
                    formatter={formatRupiah}
                    emphasis="primary"
                    helper={`Gross ${formatRupiah(activeRun.totalGross)}`}
                  />
                  <KpiCard
                    label="Total gaji Lini 1"
                    value={sumNet(lini1Items)}
                    formatter={formatRupiah}
                    helper={`${lini1Items.length} operator borongan`}
                  />
                  <KpiCard
                    label="Total gaji Lini 2"
                    value={sumNet(lini2Items)}
                    formatter={formatRupiah}
                    helper={`${lini2Items.length} personel perakitan`}
                  />
                  <KpiCard
                    label="Total gaji Packing"
                    value={sumNet(packingItems)}
                    formatter={formatRupiah}
                    helper={`${packingItems.length} staf packing`}
                  />
                  <KpiCard
                    label="Jumlah karyawan"
                    value={activeRun.items.length}
                    helper={`Admin: ${adminItems.length} (${formatRupiah(sumNet(adminItems))})`}
                  />
                  <KpiCard
                    label="Menunggu Persetujuan"
                    value={pendingApprovalCount}
                    helper="Periode berstatus Draf"
                  />
                  <KpiCard
                    label="Siap Dibayar"
                    value={readyToPayCount}
                    helper="Periode berstatus Final"
                  />
                  <KpiCard
                    label="Sudah Dibayar"
                    value={paidCount}
                    helper="Periode selesai cair"
                  />
                </div>

                {/* Figma 2-Col Bottom: Ringkasan per lini + Aktivitas terbaru */}
                <div className="grid gap-5 lg:grid-cols-12">
                  <AnimatedCard className="min-w-0 max-w-full overflow-hidden p-5 lg:col-span-7">
                    <div className="pb-3 border-b border-border">
                      <h2 className="text-base font-semibold text-text-primary">
                        Ringkasan per lini
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Distribusi upah bersih per departemen pada periode {activeRun.period}.
                      </p>
                    </div>
                    <div className="mt-3 w-full max-w-full overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-border text-xs text-text-secondary">
                          <tr>
                            <th className="py-2 pr-3 font-medium">Lini / Departemen</th>
                            <th className="py-2 px-3 text-center font-medium">Personel</th>
                            <th className="py-2 px-3 font-medium">Skema</th>
                            <th className="py-2 pl-3 text-right font-medium">Total Bersih</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70">
                          {[
                            { name: "Lini 1 (Produksi Komponen)", items: lini1Items, skema: "Borongan QC" },
                            { name: "Lini 2 (Perakitan & QC)", items: lini2Items, skema: "Gaji Tetap" },
                            { name: "Tim Packing & Kirim", items: packingItems, skema: "Gaji Tetap" },
                            { name: "Admin Operasional & Keuangan", items: adminItems, skema: "Gaji Tetap" },
                          ].map((row) => (
                            <tr key={row.name}>
                              <td className="py-2.5 pr-3 font-medium text-text-primary">{row.name}</td>
                              <td className="py-2.5 px-3 text-center tabular-nums">{row.items.length}</td>
                              <td className="py-2.5 px-3 text-xs text-text-secondary">{row.skema}</td>
                              <td className="py-2.5 pl-3 text-right font-semibold tabular-nums text-text-primary">
                                {formatRupiah(sumNet(row.items))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </AnimatedCard>

                  <AnimatedCard className="min-w-0 max-w-full p-5 lg:col-span-5">
                    <div className="pb-3 border-b border-border">
                      <h2 className="text-base font-semibold text-text-primary">
                        Aktivitas terbaru
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Status pemeriksaan dan pencairan periode penggajian.
                      </p>
                    </div>
                    <div className="mt-3 divide-y divide-border/70 text-xs">
                      {(data?.runs ?? []).slice(0, 5).map((r) => (
                        <div key={r.id} className="flex items-center justify-between gap-2 py-2.5">
                          <div className="min-w-0">
                            <div className="truncate font-medium text-text-primary">
                              Periode {r.period} ({r.items.length} karyawan)
                            </div>
                            <div className="font-mono text-text-secondary">
                              {r.payrollCode ?? r.period} · {formatDate(r.createdAt)}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="font-semibold tabular-nums text-text-primary">
                              {formatRupiah(r.totalNet)}
                            </div>
                            <StatusBadge status={r.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </AnimatedCard>
                </div>

                <AnimatedCard className="min-w-0 max-w-full overflow-hidden p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
                    <div>
                      <h2 className="text-sm font-semibold text-text-primary">
                        Daftar Slip Gaji Periode {activeRun.period}
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Rentang {formatDate(activeRun.startDate)} s.d. {formatDate(activeRun.endDate)}
                      </p>
                    </div>
                    <StatusBadge status={activeRun.status} showDot />
                  </div>

                  <div className="mt-3 w-full max-w-full overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border text-xs text-text-secondary">
                        <tr>
                          <th className="py-2.5 pr-3 font-medium">Karyawan</th>
                          <th className="py-2.5 px-3 font-medium">Lini / Skema</th>
                          <th className="py-2.5 px-3 text-right font-medium">Pokok / Borongan</th>
                          <th className="py-2.5 px-3 text-right font-medium">Lembur & Tunjangan</th>
                          <th className="py-2.5 px-3 text-right font-medium">Potongan</th>
                          <th className="py-2.5 px-3 text-right font-medium">Total Bersih</th>
                          <th className="py-2.5 pl-3 text-right font-medium">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {activeRun.items.map((item) => (
                          <tr key={item.id} className="hover:bg-canvas/60">
                            <td className="py-2.5 pr-3">
                              <div className="font-medium text-text-primary">{item.employee.name}</div>
                              <div className="font-mono text-xs text-text-secondary">
                                {item.employee.empCode}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div>{item.employee.division.replace("_", " ")}</div>
                              <div className="text-xs text-text-secondary">
                                {item.employee.employeeType}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums">
                              {formatRupiah(item.basePay + item.boronganPay)}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-status-success">
                              +{formatRupiah(item.overtimePay + item.allowance)}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-status-danger">
                              {item.deduction > 0 ? `-${formatRupiah(item.deduction)}` : "-"}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-text-primary">
                              {formatRupiah(item.netPay)}
                            </td>
                            <td className="py-2.5 pl-3 text-right">
                              {activeRun.status !== "DIBAYAR" && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => openEditSlip(item)}
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  Ubah
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </AnimatedCard>
              </div>
            )}

            {/* TAB 2: PERHITUNGAN PER LINI */}
            {activeTab === "lini" && activeRun && (
              <div className="space-y-5">
                <AnimatedCard className="p-5">
                  <h2 className="text-sm font-semibold text-text-primary">
                    Lini 1: Upah Borongan 4 Operator (Berbasis Hasil Lolos QC)
                  </h2>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    Realisasi pekerjaan harian STP Lini 1 per tahap operator (Potong/Plate, Frame Cermin, Amplas/Lem, Cat/Finishing).
                  </p>
                  {data?.lini1Operators && data.lini1Operators.length > 0 ? (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {data.lini1Operators.map((op) => (
                        <div
                          key={`${op.operatorName}-${op.operatorStage}`}
                          className="rounded-md border border-border bg-canvas/60 p-3.5 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-text-primary">{op.operatorName}</span>
                            <span className="rounded-sm bg-subtle px-2 py-0.5 font-mono text-xs font-medium text-text-primary">
                              Op {op.operatorStage}
                            </span>
                          </div>
                          <div className="flex justify-between text-text-secondary">
                            <span>Total Dikerjakan</span>
                            <span className="font-medium tabular-nums text-text-primary">
                              {op.totalGoodQty} pcs
                            </span>
                          </div>
                          <div className="flex justify-between text-text-secondary">
                            <span>Lolos QC (Dibayar)</span>
                            <span className="font-semibold text-status-success tabular-nums">
                              {op.qcPassedQty} pcs
                            </span>
                          </div>
                          <div className="flex justify-between text-text-secondary">
                            <span>Defect</span>
                            <span className="tabular-nums text-status-danger">{op.totalDefectQty} pcs</span>
                          </div>
                          <div className="border-t border-border/70 pt-1.5 flex justify-between font-semibold text-text-primary">
                            <span>Upah QC Belum Dibayar</span>
                            <span className="tabular-nums">{formatRupiah(op.estimatedWage)}</span>
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            className="w-full mt-1"
                            onClick={() => setSelectedOperator(op)}
                          >
                            Rincian Log ({op.logs.length})
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-4">
                      <EmptyState
                        title="Belum ada log produksi Lini 1"
                        description="Data borongan otomatis muncul setelah operator mencatat hasil kerja harian dan lolos QC Lini 1."
                      />
                    </div>
                  )}
                </AnimatedCard>

                <div className="grid gap-5 lg:grid-cols-2">
                  <AnimatedCard className="p-5">
                    <h3 className="text-sm font-semibold text-text-primary">
                      Lini 2 (Perakitan & QC)
                    </h3>
                    <p className="text-xs text-text-secondary">
                      Skema gaji tetap dengan perhitungan kehadiran dan lembur batch.
                    </p>
                    <div className="mt-3 divide-y divide-border/70 text-xs">
                      {lini2Items.map((it) => (
                        <div key={it.id} className="flex items-center justify-between py-2.5">
                          <div>
                            <div className="font-medium text-text-primary">{it.employee.name}</div>
                            <div className="text-text-secondary">{it.employee.position}</div>
                          </div>
                          <div className="font-semibold tabular-nums">{formatRupiah(it.netPay)}</div>
                        </div>
                      ))}
                    </div>
                  </AnimatedCard>

                  <AnimatedCard className="p-5">
                    <h3 className="text-sm font-semibold text-text-primary">
                      Tim Packing & Pengiriman
                    </h3>
                    <p className="text-xs text-text-secondary">
                      Skema gaji tetap dengan tunjangan operasional drop-off kurir.
                    </p>
                    <div className="mt-3 divide-y divide-border/70 text-xs">
                      {packingItems.map((it) => (
                        <div key={it.id} className="flex items-center justify-between py-2.5">
                          <div>
                            <div className="font-medium text-text-primary">{it.employee.name}</div>
                            <div className="text-text-secondary">{it.employee.position}</div>
                          </div>
                          <div className="font-semibold tabular-nums">{formatRupiah(it.netPay)}</div>
                        </div>
                      ))}
                    </div>
                  </AnimatedCard>
                </div>
              </div>
            )}

            {/* TAB 3: PEMERIKSAAN & PERSETUJUAN */}
            {activeTab === "persetujuan" && activeRun && (
              <AnimatedCard className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-text-primary">
                        Pemeriksaan & Persetujuan Periode {activeRun.period}
                      </h2>
                      <StatusBadge status={activeRun.status} showDot />
                    </div>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      Verifikasi total upah kotor, potongan, dan nilai bersih sebelum mengunci periode menjadi Final.
                    </p>
                  </div>
                  {activeRun.status === "DRAFT" && (
                    <Button
                      variant="primary"
                      size="sm"
                      loading={submitting}
                      onClick={() => void handleApproveRun()}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Setujui & Kunci (Final)
                    </Button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-md border border-border bg-canvas/70 p-3.5">
                    <div className="text-xs text-text-secondary">Total Kotor (Gross)</div>
                    <div className="mt-1 text-lg font-semibold tabular-nums">
                      {formatRupiah(activeRun.totalGross)}
                    </div>
                  </div>
                  <div className="rounded-md border border-border bg-canvas/70 p-3.5">
                    <div className="text-xs text-text-secondary">Total Potongan</div>
                    <div className="mt-1 text-lg font-semibold tabular-nums text-status-danger">
                      {formatRupiah(activeRun.totalGross - activeRun.totalNet)}
                    </div>
                  </div>
                  <div className="rounded-md border border-action-primary/35 bg-[#F9FCFC] p-3.5">
                    <div className="text-xs text-text-secondary">Total Dibayarkan (Net)</div>
                    <div className="mt-1 text-lg font-semibold tabular-nums text-brand-dark">
                      {formatRupiah(activeRun.totalNet)}
                    </div>
                  </div>
                </div>

                <div className="rounded-md border border-border bg-surface p-4 text-xs text-text-secondary space-y-1.5">
                  <div className="font-semibold text-text-primary">Checklist Verifikasi Admin Keuangan</div>
                  <p>1. Seluruh hasil borongan Lini 1 telah dicocokkan dengan kuantitas lolos QC.</p>
                  <p>2. Kehadiran dan lembur Lini 2 serta Tim Packing sudah tercatat pada modul Absensi.</p>
                  <p>3. Setelah disetujui menjadi Final, lanjutkan ke tab Pembayaran Gaji untuk pencairan kas.</p>
                </div>
              </AnimatedCard>
            )}

            {/* TAB 4: PEMBAYARAN GAJI */}
            {activeTab === "pembayaran" && activeRun && (
              <AnimatedCard className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-text-primary">
                      Pencairan Pembayaran Gaji ({activeRun.period})
                    </h2>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      Pilih rekening kas atau bank sumber dana. Pembayaran otomatis mencatat transaksi pengeluaran kategori GAJI.
                    </p>
                  </div>
                  <StatusBadge status={activeRun.status} showDot />
                </div>

                {activeRun.status === "DIBAYAR" ? (
                  <div className="flex items-center gap-2.5 rounded-md border border-[#C1E2D3] bg-[#E2F3EC] p-4 text-sm text-[#155339]">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    <div>
                      <div className="font-semibold">Penggajian periode {activeRun.period} telah dibayarkan</div>
                      <div className="text-xs">
                        Total dicairkan {formatRupiah(activeRun.totalNet)} untuk {activeRun.items.length} karyawan.
                      </div>
                    </div>
                  </div>
                ) : activeRun.status === "DITOLAK" ? (
                  <div className="rounded-md border border-[#EBBAB7] bg-[#FCE8E7] p-4 text-sm text-[#8B2320]">
                    Periode penggajian ini ditolak oleh Owner. Perbaiki slip gaji atau buat periode revisi sebelum pencairan.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 items-end">
                    <Select
                      label="Akun Sumber Pembayaran"
                      value={payAccountId}
                      onChange={(e) => setPayAccountId(e.target.value)}
                    >
                      {(data?.accounts ?? []).map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({formatRupiah(a.balance)})
                        </option>
                      ))}
                    </Select>
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-canvas/70 px-4 py-2.5">
                      <div>
                        <div className="text-xs text-text-secondary">Total Pencairan</div>
                        <div className="text-base font-semibold tabular-nums text-text-primary">
                          {formatRupiah(activeRun.totalNet)}
                        </div>
                      </div>
                      <Button
                        variant="primary"
                        loading={submitting}
                        onClick={() => void handlePayRun()}
                      >
                        <Banknote className="h-4 w-4" />
                        Bayar Gaji Sekarang
                      </Button>
                    </div>
                  </div>
                )}
              </AnimatedCard>
            )}

            {/* TAB 5: RIWAYAT */}
            {activeTab === "riwayat" && (
              <div className="min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-surface shadow-card">
                <div className="w-full max-w-full overflow-x-auto">
                  <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-subtle/55 text-xs text-text-secondary">
                    <tr>
                      <th className="px-4 py-3 font-medium">Periode</th>
                      <th className="px-4 py-3 font-medium">Rentang Tanggal</th>
                      <th className="px-4 py-3 text-center font-medium">Karyawan</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Total Bersih</th>
                      <th className="px-4 py-3 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/80">
                    {(data?.runs ?? []).map((run) => (
                      <tr key={run.id} className="hover:bg-canvas/60">
                        <td className="px-4 py-3 font-mono font-semibold text-text-primary">
                          {run.period}
                        </td>
                        <td className="px-4 py-3 text-text-secondary">
                          {formatDate(run.startDate)} s.d. {formatDate(run.endDate)}
                        </td>
                        <td className="px-4 py-3 text-center tabular-nums">
                          {run.items.length}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={run.status} showDot />
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">
                          {formatRupiah(run.totalNet)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setSelectedRunId(run.id);
                              setActiveTab("ringkasan");
                            }}
                          >
                            Buka
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            )}

            {/* TAB 6: PENGATURAN TARIF */}
            {activeTab === "pengaturan" && (
              <AnimatedCard className="min-w-0 max-w-full overflow-hidden p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-text-primary">
                    Referensi Tarif Upah Borongan Lini 1
                  </h2>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    Tarif per pcs komponen yang terhubung dengan STP Lini 1 dan aturan QC.
                  </p>
                </div>
                <div className="w-full max-w-full overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-xs text-text-secondary">
                      <tr>
                        <th className="py-2 pr-3 font-medium">SKU Komponen</th>
                        <th className="py-2 px-3 font-medium">Nama Komponen</th>
                        <th className="py-2 px-3 text-center font-medium">Tahap Operator</th>
                        <th className="py-2 px-3 text-right font-medium">Tarif / Pcs</th>
                        <th className="py-2 pl-3 text-right font-medium">Status QC</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {(data?.tariffRates ?? []).map((t) => (
                        <tr key={t.id}>
                          <td className="py-2.5 pr-3 font-mono font-medium text-text-primary">
                            {t.componentSku}
                          </td>
                          <td className="py-2.5 px-3 text-text-primary">{t.componentName}</td>
                          <td className="py-2.5 px-3 text-center">Operator {t.operatorStage}</td>
                          <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                            {formatRupiah(t.wagePerPcs)}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <StatusBadge status={t.qcStatus} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AnimatedCard>
            )}
          </>
        )}

        {/* MODAL: BUAT PERIODE PENGGAJIAN */}
        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Buat Periode Penggajian Baru"
          description="Sistem menghitung draf slip gaji otomatis untuk seluruh karyawan aktif."
        >
          <form onSubmit={handleCreateRun} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Kode Periode"
                placeholder="Contoh: 2026-12-W4"
                value={runForm.period}
                onChange={(e) => setRunForm((p) => ({ ...p, period: e.target.value }))}
                required
              />
              <Select
                label="Siklus Penggajian"
                value={runForm.mode}
                onChange={(e) => setRunForm((p) => ({ ...p, mode: e.target.value }))}
              >
                <option value="MINGGUAN">Mingguan (1/4 bulan)</option>
                <option value="BULANAN">Bulanan Penuh</option>
              </Select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Tanggal Mulai"
                type="date"
                value={runForm.startDate}
                onChange={(e) => setRunForm((p) => ({ ...p, startDate: e.target.value }))}
                required
              />
              <Input
                label="Tanggal Selesai"
                type="date"
                value={runForm.endDate}
                onChange={(e) => setRunForm((p) => ({ ...p, endDate: e.target.value }))}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={submitting}>
                Buat Draf Penggajian
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: EDIT SLIP GAJI */}
        <Modal
          open={Boolean(editItem)}
          onClose={() => setEditItem(null)}
          title={editItem ? `Ubah Slip Gaji: ${editItem.employee.name}` : "Ubah Slip Gaji"}
        >
          <form onSubmit={handleUpdateSlip} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Gaji Pokok (Rp)"
                type="number"
                min={0}
                value={itemForm.basePay}
                onChange={(e) => setItemForm((p) => ({ ...p, basePay: e.target.value }))}
              />
              <Input
                label="Upah Borongan (Rp)"
                type="number"
                min={0}
                value={itemForm.boronganPay}
                onChange={(e) => setItemForm((p) => ({ ...p, boronganPay: e.target.value }))}
              />
              <Input
                label="Lembur (Rp)"
                type="number"
                min={0}
                value={itemForm.overtimePay}
                onChange={(e) => setItemForm((p) => ({ ...p, overtimePay: e.target.value }))}
              />
              <Input
                label="Tunjangan (Rp)"
                type="number"
                min={0}
                value={itemForm.allowance}
                onChange={(e) => setItemForm((p) => ({ ...p, allowance: e.target.value }))}
              />
            </div>
            <Input
              label="Potongan (Rp)"
              type="number"
              min={0}
              value={itemForm.deduction}
              onChange={(e) => setItemForm((p) => ({ ...p, deduction: e.target.value }))}
            />
            <Input
              label="Catatan Slip"
              value={itemForm.notes}
              onChange={(e) => setItemForm((p) => ({ ...p, notes: e.target.value }))}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setEditItem(null)}>
                Batal
              </Button>
              <Button type="submit" loading={submitting}>
                Simpan Perubahan
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: DETAIL OPERATOR LINI 1 */}
        <Modal
          open={Boolean(selectedOperator)}
          onClose={() => setSelectedOperator(null)}
          title={
            selectedOperator
              ? `Rincian Borongan: ${selectedOperator.operatorName} (Operator ${selectedOperator.operatorStage})`
              : "Rincian Borongan Lini 1"
          }
          size="lg"
        >
          {selectedOperator && (
            <div className="space-y-3">
              <div className="flex flex-wrap justify-between gap-2 rounded-md border border-border bg-canvas/70 px-3.5 py-2.5 text-xs">
                <span>Total Lolos QC: <strong>{selectedOperator.qcPassedQty} pcs</strong></span>
                <span>Belum Dibayar: <strong>{selectedOperator.unpaidQcQty} pcs</strong></span>
                <span>Estimasi Upah: <strong>{formatRupiah(selectedOperator.estimatedWage)}</strong></span>
              </div>
              <div className="w-full max-w-full overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-xs text-text-secondary">
                    <tr>
                      <th className="py-2 pr-2 font-medium">Tanggal</th>
                      <th className="py-2 px-2 font-medium">Komponen</th>
                      <th className="py-2 px-2 text-right font-medium">Qty</th>
                      <th className="py-2 px-2 text-right font-medium">Tarif</th>
                      <th className="py-2 pl-2 text-right font-medium">QC / Gaji</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {selectedOperator.logs.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 pr-2 text-xs text-text-secondary">{formatDate(l.date)}</td>
                        <td className="py-2 px-2">
                          <div className="font-medium text-text-primary">{l.componentName}</div>
                          <div className="font-mono text-xs text-text-secondary">{l.componentSku}</div>
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums">{l.qtyDone}</td>
                        <td className="py-2 px-2 text-right tabular-nums">{formatRupiah(l.wagePerPcs)}</td>
                        <td className="py-2 pl-2 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <StatusBadge status={l.qcStatus} />
                            {l.payrollProcessed && (
                              <span className="text-xs text-status-success">Sudah dibayar</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Modal>
      </PageTransition>
    </AppShell>
  );
}
