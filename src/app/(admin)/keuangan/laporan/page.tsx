"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Download, CheckCircle2, Building2, Store, Banknote, X } from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  KpiCard,
  Tabs,
  StatusBadge,
  PageTransition,
  AnimatedCard,
  ChannelTag,
  STUDIO_EASE,
} from "@/components/ui";
import { formatDate, formatRupiah } from "@/lib/utils";
import type { SalesChannel } from "@prisma/client";

interface ReportsResponse {
  period: string;
  preset: string;
  availablePeriods: string[];
  summary: {
    totalIncome: number;
    totalExpense: number;
    totalTransfer: number;
    netProfit: number;
    labaKotor: number;
    hpp: number;
    profitMargin: number;
    totalBalance: number;
    unpaidBillsTotal: number;
    payrollTotal: number;
  };
  cashflowSummary: {
    saldoAwal: number;
    totalMasuk: number;
    totalKeluar: number;
    totalTransfer: number;
    saldoAkhir: number;
  };
  comparison: {
    currentIncome: number;
    prevIncome: number;
    incomeDeltaPct: number | null;
    currentExpense: number;
    prevExpense: number;
    expenseDeltaPct: number | null;
  };
  cashflowSeries: Array<{
    label: string;
    pemasukan: number;
    pengeluaran: number;
  }>;
  accounts: Array<{
    id: string;
    code: string;
    name: string;
    accountType: string;
    bankName: string | null;
    accountNumber: string | null;
    balance: number;
  }>;
  marketplaceFunds: Array<{
    channel: SalesChannel;
    orderCount: number;
    pendingCount: number;
    settledAmount: number;
    pendingAmount: number;
    walletBalance: number;
  }>;
  profitLoss: {
    penjualanKotor: number;
    potonganMarketplace: number;
    penjualanBersih: number;
    hpp: number;
    labaKotor: number;
    pendapatanLain: number;
    biayaOperasional: number;
    labaBersih: number;
    incomeLines: Array<{ category: string; amount: number }>;
    expenseLines: Array<{ category: string; amount: number }>;
  };
  transactions: Array<{
    id: string;
    txCode: string;
    type: "PEMASUKAN" | "PENGELUARAN" | "TRANSFER";
    category: string;
    amount: number;
    description: string;
    txDate: string;
    account: { name: string; code: string };
  }>;
  reconciliation: Array<{
    accountId: string;
    code: string;
    name: string;
    accountType: string;
    currentBalance: number;
    recordedInflows: number;
    recordedOutflows: number;
    netMutation: number;
    impliedOpening: number;
    txCount: number;
    status: string;
  }>;
}

export default function LaporanKeuanganPage() {
  const [activeTab, setActiveTab] = React.useState("ringkasan");
  const [preset, setPreset] = React.useState("ALL");
  const [period, setPeriod] = React.useState("2026-12");
  const [rangeFrom, setRangeFrom] = React.useState("2026-12-01");
  const [rangeTo, setRangeTo] = React.useState("2026-12-31");
  const [data, setData] = React.useState<ReportsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [settlingChannel, setSettlingChannel] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const reduce = useReducedMotion();

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        preset,
        period: preset === "BULANAN" ? period : "ALL",
      });
      if (preset === "RENTANG") {
        params.set("from", rangeFrom);
        params.set("to", rangeTo);
      }
      const res = await fetch(`/api/keuangan/reports?${params.toString()}`);
      const json = (await res.json()) as ReportsResponse & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat laporan keuangan.");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }, [preset, period, rangeFrom, rangeTo]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSettleMarketplace = async (channel: SalesChannel) => {
    setSettlingChannel(channel);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "settle_marketplace", channel }),
      });
      const json = (await res.json()) as {
        settledCount?: number;
        totalSettled?: number;
        accountName?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencairkan dana marketplace.");
      setFeedback({
        tone: "success",
        text: `Berhasil mencairkan ${formatRupiah(json.totalSettled ?? 0)} (${json.settledCount ?? 0} pesanan ${channel.replace("_", " ")}) ke ${json.accountName ?? "rekening bank"}.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "Gagal mencairkan dana.",
      });
    } finally {
      setSettlingChannel(null);
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    const headers = [
      "Kode Transaksi",
      "Tanggal",
      "Akun",
      "Jenis",
      "Kategori",
      "Nominal (IDR)",
      "Keterangan",
    ];
    const rows = data.transactions.map((t) => [
      t.txCode,
      t.txDate.slice(0, 10),
      t.account.name,
      t.type,
      t.category,
      String(t.amount),
      `"${t.description.replace(/"/g, '""')}"`,
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-keuangan-interiyours-${data.period}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const maxBarValue = React.useMemo(() => {
    if (!data?.cashflowSeries.length) return 1;
    return Math.max(
      1,
      ...data.cashflowSeries.flatMap((d) => [d.pemasukan, d.pengeluaran])
    );
  }, [data]);

  const summary = data?.summary;

  return (
    <AppShell
      role="ADMIN_KEUANGAN"
      title="Laporan Keuangan"
      subtitle="Analisis pemasukan vs pengeluaran, laba rugi, arus kas, dana marketplace, serta ekspor CSV."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Pilih rentang preset laporan"
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="h-9 rounded-md border border-border-input bg-surface px-3 text-sm font-medium text-text-primary"
          >
            <option value="ALL">Semua Periode</option>
            <option value="HARIAN">Harian</option>
            <option value="MINGGUAN">Mingguan</option>
            <option value="BULANAN">Bulanan</option>
            <option value="TAHUNAN">Tahunan (2026)</option>
            <option value="RENTANG">Rentang Tanggal</option>
          </select>
          {preset === "BULANAN" && (
            <select
              aria-label="Filter bulan laporan"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="h-9 rounded-md border border-border-input bg-surface px-3 text-sm font-medium text-text-primary"
            >
              {(data?.availablePeriods ?? ["2026-12", "2026-11", "2026-10"]).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          )}
          {preset === "RENTANG" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="date"
                aria-label="Tanggal mulai"
                value={rangeFrom}
                onChange={(e) => setRangeFrom(e.target.value)}
                className="h-9 rounded-md border border-border-input bg-surface px-2.5 text-sm text-text-primary"
              />
              <input
                type="date"
                aria-label="Tanggal selesai"
                value={rangeTo}
                onChange={(e) => setRangeTo(e.target.value)}
                className="h-9 rounded-md border border-border-input bg-surface px-2.5 text-sm text-text-primary"
              />
            </div>
          )}
          <Button
            variant="primary"
            size="sm"
            disabled={!data || data.transactions.length === 0}
            onClick={handleExportCsv}
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor CSV
          </Button>
        </div>
      }
    >
      <PageTransition className="min-w-0 max-w-full space-y-5">
        {feedback && (
          <div
            className={`flex items-center justify-between rounded-md border px-4 py-2.5 text-xs font-medium ${
              feedback.tone === "success"
                ? "border-[#C1E2D3] bg-[#E2F3EC] text-[#155339]"
                : "border-[#ECC7C5] bg-[#FCE8E7] text-[#8B2320]"
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} aria-label="Tutup pesan">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {error && (
          <div className="rounded-md border border-status-danger/30 bg-[#FBEAE9] px-4 py-3 text-xs text-[#96312D]">
            {error}
          </div>
        )}

        <div className="w-full max-w-full overflow-x-auto">
          <Tabs
            layoutId="laporan-tabs"
            activeId={activeTab}
            onChange={setActiveTab}
            items={[
              { id: "ringkasan", label: "Ringkasan" },
              { id: "laba-rugi", label: "Laba Rugi" },
              { id: "arus-kas", label: "Arus Kas" },
              { id: "kas-bank", label: "Kas & Bank" },
              { id: "rekonsiliasi", label: "Rekonsiliasi & Ekspor" },
              { id: "kategori", label: "Kategori & Pengaturan" },
            ]}
          />
        </div>

        {loading ? (
          <div className="rounded-lg border border-border bg-surface py-12 text-center text-xs text-text-secondary">
            Menyusun laporan keuangan...
          </div>
        ) : !data ? null : (
          <>
            {/* TAB 1: RINGKASAN */}
            {activeTab === "ringkasan" && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <KpiCard
                    label="Total Pemasukan"
                    value={summary?.totalIncome ?? 0}
                    formatter={formatRupiah}
                    emphasis="primary"
                    delta={
                      data.comparison.incomeDeltaPct !== null
                        ? {
                            text: `${data.comparison.incomeDeltaPct >= 0 ? "+" : ""}${data.comparison.incomeDeltaPct}% vs periode lalu`,
                            tone: data.comparison.incomeDeltaPct >= 0 ? "positive" : "negative",
                          }
                        : undefined
                    }
                  />
                  <KpiCard
                    label="Total Pengeluaran"
                    value={summary?.totalExpense ?? 0}
                    formatter={formatRupiah}
                    delta={
                      data.comparison.expenseDeltaPct !== null
                        ? {
                            text: `${data.comparison.expenseDeltaPct >= 0 ? "+" : ""}${data.comparison.expenseDeltaPct}% vs periode lalu`,
                            tone: data.comparison.expenseDeltaPct <= 0 ? "positive" : "negative",
                          }
                        : undefined
                    }
                  />
                  <KpiCard
                    label="Laba Bersih"
                    value={summary?.netProfit ?? 0}
                    formatter={formatRupiah}
                    delta={{
                      text: `Margin bersih ${summary?.profitMargin ?? 0}%`,
                      tone: (summary?.netProfit ?? 0) >= 0 ? "positive" : "negative",
                    }}
                  />
                  <KpiCard
                    label="Total Saldo Kas & Bank"
                    value={summary?.totalBalance ?? 0}
                    formatter={formatRupiah}
                    helper={`${data.accounts.length} akun aktif`}
                  />
                </div>

                {/* Animated Bar Chart: Pemasukan vs Pengeluaran */}
                <AnimatedCard className="min-w-0 max-w-full overflow-hidden p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-text-primary">
                        Perbandingan Pemasukan vs Pengeluaran per Tanggal
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Pergerakan arus kas aktual yang tercatat pada sistem keuangan.
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-text-secondary">
                        <span className="h-2.5 w-2.5 rounded-sm bg-action-primary" />
                        Pemasukan
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-text-secondary">
                        <span className="h-2.5 w-2.5 rounded-sm bg-action-accent" />
                        Pengeluaran
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 flex h-56 w-full max-w-full items-end gap-4 border-b border-border pb-2 pt-4 overflow-x-auto">
                    {data.cashflowSeries.map((point, idx) => {
                      const inHeight = Math.round((point.pemasukan / maxBarValue) * 165);
                      const outHeight = Math.round((point.pengeluaran / maxBarValue) * 165);
                      return (
                        <div
                          key={point.label}
                          className="flex min-w-[68px] flex-1 flex-col items-center gap-2"
                        >
                          <div className="flex h-44 items-end gap-1.5">
                            <motion.div
                              initial={reduce ? { height: inHeight } : { height: 0 }}
                              animate={{ height: Math.max(4, inHeight) }}
                              transition={{
                                duration: 0.45,
                                delay: idx * 0.06,
                                ease: STUDIO_EASE,
                              }}
                              title={`Pemasukan ${point.label}: ${formatRupiah(point.pemasukan)}`}
                              className="w-6 rounded-t-[4px] bg-action-primary"
                            />
                            <motion.div
                              initial={reduce ? { height: outHeight } : { height: 0 }}
                              animate={{ height: Math.max(4, outHeight) }}
                              transition={{
                                duration: 0.45,
                                delay: idx * 0.06 + 0.05,
                                ease: STUDIO_EASE,
                              }}
                              title={`Pengeluaran ${point.label}: ${formatRupiah(point.pengeluaran)}`}
                              className="w-6 rounded-t-[4px] bg-action-accent"
                            />
                          </div>
                          <span className="font-mono text-xs text-text-secondary">
                            {point.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </AnimatedCard>

                {/* Distribusi Saldo & Dana Marketplace */}
                <div className="grid gap-5 lg:grid-cols-2">
                  <AnimatedCard className="min-w-0 max-w-full p-5">
                    <h3 className="text-sm font-semibold text-text-primary">
                      Distribusi Saldo Penyimpanan
                    </h3>
                    <div className="mt-4 space-y-3">
                      {data.accounts.map((acc) => {
                        const pct =
                          data.summary.totalBalance > 0
                            ? Math.round((acc.balance / data.summary.totalBalance) * 100)
                            : 0;
                        return (
                          <div key={acc.id} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-text-primary">{acc.name}</span>
                              <span className="font-semibold tabular-nums">
                                {formatRupiah(acc.balance)} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                              <motion.div
                                initial={reduce ? { width: `${pct}%` } : { width: 0 }}
                                animate={{ width: `${Math.max(4, pct)}%` }}
                                transition={{ duration: 0.5, ease: STUDIO_EASE }}
                                className="h-full rounded-full bg-action-primary"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </AnimatedCard>

                  <AnimatedCard className="min-w-0 max-w-full p-5">
                    <div className="flex items-center gap-2">
                      <Store className="h-4 w-4 text-action-primary" />
                      <h3 className="text-sm font-semibold text-text-primary">
                        Dana Marketplace & Saluran Penjualan
                      </h3>
                    </div>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      Pemantauan nilai pesanan berjalan (belum cair) vs pesanan selesai per kanal.
                    </p>
                    <div className="mt-4 divide-y divide-border/70">
                      {data.marketplaceFunds.map((mf) => (
                        <div
                          key={mf.channel}
                          className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <ChannelTag channel={mf.channel} />
                            <span className="text-text-secondary">{mf.orderCount} pesanan</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="text-right tabular-nums">
                              <div className="font-semibold text-text-primary">
                                Tertahan: {formatRupiah(mf.pendingAmount)}
                              </div>
                              <div className="text-xs text-status-success">
                                Cair: {formatRupiah(mf.settledAmount)}
                              </div>
                            </div>
                            {mf.pendingAmount > 0 && (
                              <Button
                                size="sm"
                                variant="secondary"
                                loading={settlingChannel === mf.channel}
                                onClick={() => void handleSettleMarketplace(mf.channel)}
                              >
                                <Banknote className="h-3.5 w-3.5" />
                                Cairkan
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </AnimatedCard>
                </div>
              </div>
            )}

            {/* TAB 2: LABA RUGI MULTI-TAHAP */}
            {activeTab === "laba-rugi" && (
              <AnimatedCard className="min-w-0 max-w-full p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-text-primary">
                      Laporan Laba Rugi Multi-Tahap ({data.preset === "BULANAN" ? data.period : data.preset})
                    </h2>
                    <p className="text-xs text-text-secondary">
                      Format akuntansi berjenjang dari Penjualan Kotor, HPP, Laba Kotor hingga Laba Bersih.
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-action-primary">
                    Margin Bersih {data.summary.profitMargin}%
                  </span>
                </div>

                <div className="space-y-4 text-sm">
                  <div className="divide-y divide-border/60">
                    <div className="flex justify-between py-2.5">
                      <span className="font-medium text-text-primary">Penjualan Kotor</span>
                      <span className="font-semibold tabular-nums text-text-primary">
                        {formatRupiah(data.profitLoss.penjualanKotor)}
                      </span>
                    </div>
                    <div className="flex justify-between py-2.5 text-text-secondary">
                      <span>(-) Potongan & Biaya Admin Marketplace</span>
                      <span className="tabular-nums text-status-danger">
                        ({formatRupiah(data.profitLoss.potonganMarketplace)})
                      </span>
                    </div>
                    <div className="flex justify-between bg-canvas/60 px-2 py-2.5 font-semibold text-text-primary">
                      <span>Penjualan Bersih</span>
                      <span className="tabular-nums">
                        {formatRupiah(data.profitLoss.penjualanBersih)}
                      </span>
                    </div>
                    <div className="flex justify-between py-2.5 text-text-secondary">
                      <span>(-) Harga Pokok Penjualan (HPP)</span>
                      <span className="tabular-nums text-status-danger">
                        ({formatRupiah(data.profitLoss.hpp)})
                      </span>
                    </div>
                    <div className="flex justify-between bg-canvas/80 px-2 py-2.5 font-semibold text-brand-dark">
                      <span>Laba Kotor (Gross Profit)</span>
                      <span className="tabular-nums">
                        {formatRupiah(data.profitLoss.labaKotor)}
                      </span>
                    </div>
                    {data.profitLoss.pendapatanLain > 0 && (
                      <div className="flex justify-between py-2.5 text-text-secondary">
                        <span>(+) Pendapatan Lain-lain</span>
                        <span className="tabular-nums text-status-success">
                          {formatRupiah(data.profitLoss.pendapatanLain)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between py-2.5 text-text-secondary">
                      <span>(-) Beban Operasional (Gaji, Listrik, Umum)</span>
                      <span className="tabular-nums text-status-danger">
                        ({formatRupiah(data.profitLoss.biayaOperasional)})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-md border border-action-primary/35 bg-[#F9FCFC] px-4 py-3 font-semibold text-brand-dark">
                    <span>Laba / (Rugi) Bersih Periode</span>
                    <span className="text-lg tabular-nums">
                      {formatRupiah(data.profitLoss.labaBersih)}
                    </span>
                  </div>

                  {/* Category breakdown */}
                  <div className="grid gap-4 pt-2 sm:grid-cols-2">
                    <div className="rounded-md border border-border p-3.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                        Rincian Kategori Pemasukan
                      </h3>
                      <div className="mt-2 divide-y divide-border/60 text-xs">
                        {data.profitLoss.incomeLines.map((line) => (
                          <div key={line.category} className="flex justify-between py-1.5">
                            <span>{line.category.replace(/_/g, " ")}</span>
                            <span className="font-medium tabular-nums text-status-success">
                              {formatRupiah(line.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-md border border-border p-3.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                        Rincian Kategori Pengeluaran
                      </h3>
                      <div className="mt-2 divide-y divide-border/60 text-xs">
                        {data.profitLoss.expenseLines.map((line) => (
                          <div key={line.category} className="flex justify-between py-1.5">
                            <span>{line.category.replace(/_/g, " ")}</span>
                            <span className="font-medium tabular-nums text-status-danger">
                              ({formatRupiah(line.amount)})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </AnimatedCard>
            )}

            {/* TAB 3: ARUS KAS */}
            {activeTab === "arus-kas" && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <KpiCard label="Saldo Awal" value={data.cashflowSummary.saldoAwal} formatter={formatRupiah} />
                  <KpiCard label="Kas Masuk" value={data.cashflowSummary.totalMasuk} formatter={formatRupiah} />
                  <KpiCard label="Kas Keluar" value={data.cashflowSummary.totalKeluar} formatter={formatRupiah} />
                  <KpiCard label="Transfer Internal" value={data.cashflowSummary.totalTransfer} formatter={formatRupiah} />
                  <KpiCard label="Saldo Akhir" value={data.cashflowSummary.saldoAkhir} formatter={formatRupiah} emphasis="primary" />
                </div>

                <div className="min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-surface shadow-card">
                  <div className="w-full max-w-full overflow-x-auto">
                    <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-subtle/55 text-xs text-text-secondary">
                      <tr>
                        <th className="px-4 py-3 font-medium">Tanggal & Kode</th>
                        <th className="px-4 py-3 font-medium">Akun</th>
                        <th className="px-4 py-3 font-medium">Kategori & Keterangan</th>
                        <th className="px-4 py-3 text-right font-medium">Kas Masuk</th>
                        <th className="px-4 py-3 text-right font-medium">Kas Keluar</th>
                        <th className="px-4 py-3 text-right font-medium">Transfer</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/80">
                      {data.transactions.map((t) => (
                        <tr key={t.id} className="hover:bg-canvas/60">
                          <td className="px-4 py-3">
                            <div className="font-mono font-semibold text-text-primary">{t.txCode}</div>
                            <div className="text-xs text-text-secondary">{formatDate(t.txDate)}</div>
                          </td>
                          <td className="px-4 py-3 text-text-primary">{t.account.name}</td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-text-primary">{t.description}</div>
                            <div className="text-xs text-text-secondary">{t.category.replace(/_/g, " ")}</div>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-status-success">
                            {t.type === "PEMASUKAN" ? formatRupiah(t.amount) : "-"}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-status-danger">
                            {t.type === "PENGELUARAN" ? formatRupiah(t.amount) : "-"}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-action-primary">
                            {t.type === "TRANSFER" ? formatRupiah(t.amount) : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: KAS & BANK */}
            {activeTab === "kas-bank" && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.accounts.map((acc) => (
                  <AnimatedCard key={acc.id} className="min-w-0 max-w-full p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-mono text-xs text-text-secondary">{acc.code}</div>
                        <div className="text-sm font-semibold text-text-primary">{acc.name}</div>
                      </div>
                      <Building2 className="h-4 w-4 text-action-primary" />
                    </div>
                    <div className="text-2xl font-semibold tabular-nums text-text-primary">
                      {formatRupiah(acc.balance)}
                    </div>
                    <div className="border-t border-border/70 pt-2 text-xs text-text-secondary flex justify-between">
                      <span>{acc.bankName ?? acc.accountType}</span>
                      <span className="font-mono">{acc.accountNumber ?? "-"}</span>
                    </div>
                  </AnimatedCard>
                ))}
              </div>
            )}

            {/* TAB 5: REKONSILIASI & EKSPOR */}
            {activeTab === "rekonsiliasi" && (
              <AnimatedCard className="min-w-0 max-w-full overflow-hidden p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-text-primary">
                      Rekonsiliasi Saldo Akun & Ekspor Data
                    </h2>
                    <p className="text-xs text-text-secondary">
                      Pencocokan mutasi tercatat terhadap saldo akhir per rekening kas dan bank.
                    </p>
                  </div>
                  <Button variant="primary" size="sm" onClick={handleExportCsv}>
                    <Download className="h-3.5 w-3.5" />
                    Unduh CSV Mutasi ({data.transactions.length} baris)
                  </Button>
                </div>

                <div className="w-full max-w-full overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-xs text-text-secondary">
                      <tr>
                        <th className="py-2.5 pr-3 font-medium">Akun</th>
                        <th className="py-2.5 px-3 text-right font-medium">Mutasi Masuk</th>
                        <th className="py-2.5 px-3 text-right font-medium">Mutasi Keluar</th>
                        <th className="py-2.5 px-3 text-right font-medium">Saldo Awal Implied</th>
                        <th className="py-2.5 px-3 text-right font-medium">Saldo Buku</th>
                        <th className="py-2.5 pl-3 text-right font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {data.reconciliation.map((row) => (
                        <tr key={row.accountId}>
                          <td className="py-2.5 pr-3">
                            <div className="font-medium text-text-primary">{row.name}</div>
                            <div className="font-mono text-xs text-text-secondary">
                              {row.code} ({row.txCount} transaksi)
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-status-success">
                            +{formatRupiah(row.recordedInflows)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-status-danger">
                            -{formatRupiah(row.recordedOutflows)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-text-secondary">
                            {formatRupiah(row.impliedOpening)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-text-primary">
                            {formatRupiah(row.currentBalance)}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <span className="inline-flex items-center gap-1">
                              <CheckCircle2 className="h-3.5 w-3.5 text-status-success" />
                              <StatusBadge
                                status={row.status === "TEREKONSILIASI" ? "SELESAI" : "PERLU_CEK"}
                                label={row.status === "TEREKONSILIASI" ? "Terekonsiliasi" : "Perlu Cek"}
                                tone={row.status === "TEREKONSILIASI" ? "success" : "warning"}
                              />
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AnimatedCard>
            )}

            {/* TAB 6: KATEGORI & PENGATURAN */}
            {activeTab === "kategori" && (
              <AnimatedCard className="min-w-0 max-w-full p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-text-primary">
                    Kategori Transaksi & Aturan Pencatatan Keuangan
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Pemetaan kategori pemasukan, beban pokok (HPP), beban operasional, serta aturan pencairan dana marketplace.
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-md border border-border p-4 space-y-2 text-xs">
                    <div className="font-semibold text-text-primary">Kategori Pemasukan</div>
                    <ul className="space-y-1 text-text-secondary">
                      <li>PENJUALAN: Penjualan langsung (WhatsApp / Offline) & rekonsiliasi order</li>
                      <li>SALDO_AWAL: Penyesuaian saldo pembuka akun kas & bank</li>
                    </ul>
                  </div>
                  <div className="rounded-md border border-border p-4 space-y-2 text-xs">
                    <div className="font-semibold text-text-primary">Kategori Pengeluaran & Transfer</div>
                    <ul className="space-y-1 text-text-secondary">
                      <li>BAHAN_BAKU: Pembelian MDF, Kaca, Cat, Lem, dan komponen produksi (HPP)</li>
                      <li>GAJI: Pencairan penggajian mingguan/bulanan Lini 1, Lini 2, Packing, Admin</li>
                      <li>LISTRIK & OPERASIONAL: Utilitas workshop dan biaya umum</li>
                      <li>PENCAIRAN_MARKETPLACE: Transfer saldo dompet Shopee/Tokopedia/TikTok ke Bank</li>
                    </ul>
                  </div>
                </div>
              </AnimatedCard>
            )}
          </>
        )}
      </PageTransition>
    </AppShell>
  );
}
