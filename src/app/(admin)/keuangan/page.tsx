"use client";

import * as React from "react";
import Link from "next/link";
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
  Banknote,
  Calculator,
  Receipt,
  ChevronRight,
  Building2,
} from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  KpiCard,
  StatusBadge,
  PageTransition,
  StaggerContainer,
  StaggerItem,
  AnimatedCard,
  EmptyState,
} from "@/components/ui";
import { formatDate, formatRupiah } from "@/lib/utils";

interface OverviewResponse {
  summary: {
    totalBalance: number;
    monthlyIncome: number;
    monthlyExpense: number;
    netProfit: number;
    totalUnpaidAmount: number;
    unpaidBillCount: number;
    overdueBillCount: number;
    productsTotal: number;
    productsWithHpp: number;
    avgMargin: number;
    marketplacePending: number;
  };
  accounts: Array<{
    id: string;
    code: string;
    name: string;
    accountType: string;
    bankName: string | null;
    accountNumber: string | null;
    balance: number;
  }>;
  recentTransactions: Array<{
    id: string;
    txCode: string;
    type: "PEMASUKAN" | "PENGELUARAN" | "TRANSFER";
    category: string;
    amount: number;
    description: string;
    txDate: string;
    account: { id: string; name: string; code: string };
  }>;
  alertBills: Array<{
    id: string;
    billCode: string;
    vendorName: string;
    category: string;
    amount: number;
    dueDate: string;
    status: "BELUM_BAYAR" | "JATUH_TEMPO" | "LUNAS";
  }>;
  latestPayroll: {
    id: string;
    period: string;
    startDate: string;
    endDate: string;
    status: "DRAFT" | "FINAL" | "DIBAYAR";
    totalGross: number;
    totalNet: number;
    items: Array<{
      id: string;
      netPay: number;
      employee: { id: string; name: string; division: string; employeeType: string };
    }>;
  } | null;
}

export default function KeuanganDashboardPage() {
  const [data, setData] = React.useState<OverviewResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/keuangan/overview");
      const json = (await res.json()) as OverviewResponse & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat ringkasan keuangan.");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const summary = data?.summary;

  return (
    <AppShell role="ADMIN_KEUANGAN">
      <PageTransition className="min-w-0 max-w-full space-y-6">
        {/* Figma Header with Dark Icon Badge */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-dark text-white">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-text-primary">
                Ringkasan Keuangan & Manajemen
              </h1>
              <p className="text-sm text-text-secondary">
                Pantau posisi saldo kas, arus pemasukan, tagihan jatuh tempo, dan status penggajian.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/keuangan/transaksi">
              <Button variant="primary" size="sm">
                <Receipt className="h-3.5 w-3.5" />
                Catat Transaksi
              </Button>
            </Link>
            <Link href="/keuangan/penggajian">
              <Button variant="secondary" size="sm">
                <Banknote className="h-3.5 w-3.5" />
                Kelola Penggajian
              </Button>
            </Link>
          </div>
        </div>
        {error && (
          <div className="flex items-center justify-between rounded-lg border border-status-danger/30 bg-[#FBEAE9] px-4 py-3 text-sm text-[#96312D]">
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={() => void loadData()}>
              Muat Ulang
            </Button>
          </div>
        )}

        {/* Primary Financial KPIs */}
        <StaggerContainer className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StaggerItem>
            <KpiCard
              label="Total Saldo Kas & Bank"
              value={summary?.totalBalance ?? 0}
              formatter={formatRupiah}
              emphasis="primary"
              icon={<Wallet className="h-4 w-4 text-action-primary" />}
              helper={`${data?.accounts.length ?? 0} akun aktif`}
            />
          </StaggerItem>
          <StaggerItem>
            <KpiCard
              label="Pemasukan Tercatat"
              value={summary?.monthlyIncome ?? 0}
              formatter={formatRupiah}
              icon={<ArrowDownLeft className="h-4 w-4 text-status-success" />}
              helper={
                summary && summary.marketplacePending > 0
                  ? `Dana marketplace tertahan ${formatRupiah(summary.marketplacePending)}`
                  : "Pencairan marketplace & kas"
              }
            />
          </StaggerItem>
          <StaggerItem>
            <KpiCard
              label="Pengeluaran Tercatat"
              value={summary?.monthlyExpense ?? 0}
              formatter={formatRupiah}
              icon={<ArrowUpRight className="h-4 w-4 text-status-danger" />}
              helper="Bahan baku, gaji, dan operasional"
            />
          </StaggerItem>
          <StaggerItem>
            <KpiCard
              label="Laba Bersih Periode"
              value={summary?.netProfit ?? 0}
              formatter={formatRupiah}
              emphasis={summary && summary.netProfit >= 0 ? "default" : "accent"}
              icon={<TrendingUp className="h-4 w-4 text-action-accent" />}
              delta={
                summary
                  ? {
                      text: summary.netProfit >= 0 ? "Surplus kas" : "Defisit kas",
                      tone: summary.netProfit >= 0 ? "positive" : "negative",
                    }
                  : undefined
              }
              helper={
                summary ? `Rata-rata margin HPP ${summary.avgMargin}%` : undefined
              }
            />
          </StaggerItem>
        </StaggerContainer>

        {/* Alert Tagihan & Status Penggajian */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Alert Tagihan */}
          <AnimatedCard className="min-w-0 max-w-full p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">
                  Tagihan Perlu Tindak Lanjut
                </h2>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {summary?.overdueBillCount
                    ? `${summary.overdueBillCount} tagihan melewati jatuh tempo dari total ${summary.unpaidBillCount} belum lunas.`
                    : "Daftar kewajiban pembayaran pemasok dan operasional workshop."}
                </p>
              </div>
              <Link
                href="/keuangan/transaksi?tab=bills"
                className="inline-flex items-center gap-1 text-xs font-medium text-action-primary hover:underline"
              >
                Kelola Tagihan
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 divide-y divide-border/80">
              {loading ? (
                <div className="py-8 text-center text-xs text-text-secondary">
                  Memuat daftar tagihan...
                </div>
              ) : !data?.alertBills.length ? (
                <EmptyState
                  title="Tidak ada tagihan tertunggak"
                  description="Seluruh tagihan pemasok dan utilitas workshop sudah dilunasi."
                />
              ) : (
                data.alertBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {bill.status === "JATUH_TEMPO" && (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-status-danger" />
                        )}
                        <span className="truncate text-sm font-medium text-text-primary">
                          {bill.vendorName}
                        </span>
                        <StatusBadge status={bill.status} />
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-text-secondary">
                        <span className="font-mono">{bill.billCode}</span>
                        <span>Jatuh tempo {formatDate(bill.dueDate)}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold text-text-primary tabular-nums">
                        {formatRupiah(bill.amount)}
                      </div>
                      <div className="text-xs text-text-secondary">
                        {bill.category.replace(/_/g, " ")}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </AnimatedCard>

          {/* Status Penggajian Mingguan */}
          <AnimatedCard className="min-w-0 max-w-full p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">
                  Status Penggajian Terkini
                </h2>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Ringkasan upah borongan Lini 1 dan gaji tetap Lini 2 / Packing.
                </p>
              </div>
              {data?.latestPayroll && (
                <StatusBadge status={data.latestPayroll.status} showDot />
              )}
            </div>

            {loading ? (
              <div className="py-10 text-center text-xs text-text-secondary">
                Memuat status penggajian...
              </div>
            ) : !data?.latestPayroll ? (
              <EmptyState
                title="Belum ada periode penggajian"
                description="Buat periode penggajian baru untuk mulai menghitung upah karyawan."
                action={
                  <Link href="/keuangan/penggajian">
                    <Button size="sm">Buka Penggajian</Button>
                  </Link>
                }
              />
            ) : (
              <div className="mt-4 space-y-4">
                <div className="border-b border-border/80 pb-3.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-medium text-text-secondary">
                      Periode {data.latestPayroll.period}
                    </span>
                    <span className="text-xs text-text-secondary">
                      {data.latestPayroll.items.length} karyawan
                    </span>
                  </div>
                  <div className="mt-1.5 text-2xl font-bold text-text-primary tabular-nums">
                    {formatRupiah(data.latestPayroll.totalNet)}
                  </div>
                  <div className="mt-1 text-xs text-text-secondary">
                    Rentang {formatDate(data.latestPayroll.startDate)} s.d.{" "}
                    {formatDate(data.latestPayroll.endDate)}
                  </div>
                </div>

                <div className="grid grid-cols-1 divide-y divide-border/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  {(["LINI_1", "LINI_2", "PACKING"] as const).map((div) => {
                    const divItems = data.latestPayroll?.items.filter(
                      (i) => i.employee.division === div
                    ) ?? [];
                    const subtotal = divItems.reduce((s, i) => s + i.netPay, 0);
                    return (
                      <div
                        key={div}
                        className="min-w-0 py-2 sm:px-3 sm:py-1 sm:first:pl-0 sm:last:pr-0"
                      >
                        <div className="text-xs font-medium text-text-secondary">
                          {div.replace("_", " ")}
                        </div>
                        <div className="mt-0.5 text-sm font-semibold text-text-primary tabular-nums">
                          {formatRupiah(subtotal)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <Link href="/keuangan/penggajian" className="block">
                  <Button variant="secondary" className="w-full" size="sm">
                    Periksa & Setujui Penggajian
                  </Button>
                </Link>
              </div>
            )}
          </AnimatedCard>
        </div>

        {/* Distribusi Akun Kas & Bank + Transaksi Terbaru */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Saldo per Akun */}
          <AnimatedCard className="min-w-0 max-w-full p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-text-primary">
                Posisi Saldo per Akun
              </h2>
              <Link
                href="/keuangan/transaksi?tab=accounts"
                className="text-xs font-medium text-action-primary hover:underline"
              >
                Transfer Akun
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {data?.accounts.map((acc) => {
                const share =
                  summary && summary.totalBalance > 0
                    ? Math.round((acc.balance / summary.totalBalance) * 100)
                    : 0;
                return (
                  <div key={acc.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-text-secondary" />
                        <span className="truncate font-medium text-text-primary">
                          {acc.name}
                        </span>
                      </div>
                      <span className="font-semibold text-text-primary tabular-nums">
                        {formatRupiah(acc.balance)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                      <div
                        className="h-full rounded-full bg-action-primary transition-all duration-500"
                        style={{ width: `${Math.max(4, share)}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-text-secondary">
                      <span>
                        {acc.accountType}
                        {acc.accountNumber ? ` (${acc.accountNumber})` : ""}
                      </span>
                      <span className="tabular-nums">{share}% dari total saldo</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex items-center justify-between rounded-md border border-border bg-canvas/70 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-text-secondary">
                <Calculator className="h-3.5 w-3.5 text-action-primary" />
                <span>Cakupan HPP Produk</span>
              </div>
              <Link
                href="/keuangan/hpp"
                className="font-semibold text-action-primary hover:underline tabular-nums"
              >
                {summary?.productsWithHpp ?? 0} / {summary?.productsTotal ?? 0} SKU
              </Link>
            </div>
          </AnimatedCard>

          {/* Transaksi Terbaru */}
          <AnimatedCard className="min-w-0 max-w-full p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-text-primary">
                Mutasi Transaksi Terbaru
              </h2>
              <Link
                href="/keuangan/transaksi"
                className="inline-flex items-center gap-1 text-xs font-medium text-action-primary hover:underline"
              >
                Lihat Semua
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 divide-y divide-border/80">
              {loading ? (
                <div className="py-8 text-center text-xs text-text-secondary">
                  Memuat mutasi transaksi...
                </div>
              ) : !data?.recentTransactions.length ? (
                <EmptyState
                  title="Belum ada transaksi tercatat"
                  description="Catat pemasukan atau pengeluaran pertama dari halaman Transaksi."
                />
              ) : (
                data.recentTransactions.map((tx) => {
                  const isIn = tx.type === "PEMASUKAN";
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-text-primary">
                          {tx.description}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-text-secondary">
                          <span className="font-mono">{tx.txCode}</span>
                          <span>{tx.account.name}</span>
                          <span>{formatDate(tx.txDate)}</span>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div
                          className={`text-sm font-semibold tabular-nums ${
                            isIn
                              ? "text-status-success"
                              : tx.type === "TRANSFER"
                                ? "text-action-primary"
                                : "text-status-danger"
                          }`}
                        >
                          {isIn ? "+" : tx.type === "PENGELUARAN" ? "-" : ""}
                          {formatRupiah(tx.amount)}
                        </div>
                        <div className="text-xs text-text-secondary">
                          {tx.category.replace(/_/g, " ")}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </AnimatedCard>
        </div>
      </PageTransition>
    </AppShell>
  );
}
