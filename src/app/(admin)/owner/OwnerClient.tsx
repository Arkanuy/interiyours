"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingUp,
  Wallet,
  Wrench,
  ShieldCheck,
  Truck,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  UserPlus,
  History,
  Bell,
  SlidersHorizontal,
} from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  Input,
  Select,
  Textarea,
  KpiCard,
  StatusBadge,
  ChannelTag,
  Tabs,
  Modal,
  EmptyState,
  PageTransition,
  STUDIO_EASE,
  useConfirm,
} from "@/components/ui";
import { ROLE_LABELS, type SessionUser } from "@/lib/auth";
import type { Role } from "@prisma/client";
import { cn, formatRupiah, formatDate, formatDateTime } from "@/lib/utils";

type OwnerTab = "dashboard" | "persetujuan" | "laporan" | "lainnya";
type ReportSub = "operasional" | "keuangan";
type MoreSub = "pengguna" | "kebijakan" | "keputusan" | "aktivitas";
type ApprovalFilter = "ALL" | "PENGADAAN" | "PENGGAJIAN" | "PEMBAYARAN_KHUSUS";

interface OwnerOrderRow {
  id: string;
  orderCode: string;
  channel: string;
  customerName: string;
  totalAmount: number;
  status: string;
  courier: string | null;
  trackingNumber: string | null;
  createdAt: string;
  items: { productName: string; qty: number; subtotal: number }[];
}

interface PendingApprovalRow {
  id: string;
  requestCode: string;
  qtyRequested: number;
  estimatedCost: number;
  urgency: string;
  reason: string | null;
  createdAt: string;
  material: {
    sku: string;
    name: string;
    unit: string;
    stock: number;
    minStock: number;
  };
  requestedBy: { name: string } | null;
}

interface PendingPayrollRow {
  id: string;
  payrollCode?: string | null;
  period: string;
  startDate: string;
  endDate: string;
  status: string;
  totalGross: number;
  totalNet: number;
  items: { id: string; netPay: number }[];
}

interface SpecialPaymentRow {
  id: string;
  code: string;
  title: string;
  vendorName: string;
  amount: number;
  status: string;
  notes: string | null;
  requestedBy: string;
  createdAt: string;
  decidedAt: string | null;
}

interface ApprovalDecisionRow {
  id: string;
  entityType: string;
  entityId: string;
  referenceCode: string;
  title: string;
  amount: number;
  decision: string;
  reason: string | null;
  decidedBy: string;
  decidedAt: string;
}

interface ApprovalPolicyRow {
  id: string;
  key: string;
  label: string;
  thresholdAmount: number;
  requiredRole: string;
  isActive: boolean;
}

interface ActivityLogRow {
  id: string;
  actorName: string;
  actorRole: string;
  module: string;
  action: string;
  targetCode: string | null;
  details: string | null;
  createdAt: string;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarInitials: string;
  isActive: boolean;
  createdAt: string;
}

interface AttentionItem {
  id: string;
  severity: "warning" | "danger" | "info";
  title: string;
  detail: string;
  tabTarget?: "persetujuan" | "laporan";
}

interface OwnerPayload {
  kpis: {
    omzet: number;
    totalIncome: number;
    totalExpense: number;
    netProfit: number;
    cashBalance: number;
    marketplaceBalance: number;
    netCashflow: number;
    totalOrders: number;
    activeOrders: number;
    lowStockMaterials: number;
    totalPendingApprovals: number;
  };
  financeReport: {
    penjualanKotor: number;
    hpp: number;
    labaKotor: number;
    biayaOperasional: number;
    labaBersih: number;
    cashBalance: number;
    marketplaceBalance: number;
  };
  efficiency: {
    lini1: {
      rate: number;
      done: number;
      target: number;
      qcPassedItems: number;
      totalItems: number;
    };
    lini2: {
      rate: number;
      activeBatches: number;
      totalOrders: number;
      qcPassed: number;
      qcRework: number;
    };
    packing: {
      rate: number;
      completed: number;
      total: number;
      inQueue: number;
      readyDropOff: number;
    };
  };
  accounts: {
    id: string;
    name: string;
    accountType: string;
    balance: number;
  }[];
  channels: {
    channel: string;
    orders: number;
    revenue: number;
  }[];
  statusCounts: Record<string, number>;
  monthlyTrend: {
    periodKey: string;
    month: string;
    income: number;
    expense: number;
    profit: number;
    isActual: boolean;
  }[];
  attentionItems: AttentionItem[];
  pendingApprovals: PendingApprovalRow[];
  pendingPayrolls: PendingPayrollRow[];
  specialPayments: SpecialPaymentRow[];
  approvalDecisions: ApprovalDecisionRow[];
  approvalPolicies: ApprovalPolicyRow[];
  activityLogs: ActivityLogRow[];
  users: UserRow[];
  recentOrders: OwnerOrderRow[];
}

const ORDER_STAGES = [
  "ALL",
  "BARU",
  "PROSES_LINI_2",
  "QC_PASS",
  "PACKING",
  "SIAP_KIRIM",
  "DIKIRIM",
  "SELESAI",
] as const;

const ALL_ROLES: Role[] = [
  "ADMIN_OPERASIONAL",
  "ADMIN_KEUANGAN",
  "KOORDINATOR_LINI_1",
  "KOORDINATOR_LINI_2",
  "PACKING",
  "OWNER",
];

export function OwnerClient({ user }: { user: SessionUser | null }) {
  const confirm = useConfirm();
  const [tab, setTab] = React.useState<OwnerTab>("dashboard");
  const [reportSub, setReportSub] = React.useState<ReportSub>("operasional");
  const [moreSub, setMoreSub] = React.useState<MoreSub>("pengguna");
  const [approvalFilter, setApprovalFilter] = React.useState<ApprovalFilter>("ALL");
  const [data, setData] = React.useState<OwnerPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [selectedMonthIdx, setSelectedMonthIdx] = React.useState(0);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");

  // Decision modal
  const [decisionTarget, setDecisionTarget] = React.useState<{
    action: string;
    idField: string;
    idValue: string;
    title: string;
    amount: number;
    approve: boolean;
  } | null>(null);
  const [decisionReason, setDecisionReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  // Create User Modal
  const [userModalOpen, setUserModalOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newEmail, setNewEmail] = React.useState("");
  const [newRole, setNewRole] = React.useState<Role>("ADMIN_OPERASIONAL");
  const [newPassword, setNewPassword] = React.useState("demo123");

  // Policy edit modal
  const [policyModal, setPolicyModal] = React.useState<ApprovalPolicyRow | null>(null);
  const [policyThreshold, setPolicyThreshold] = React.useState("1000000");
  const [policyActive, setPolicyActive] = React.useState(true);

  const fetchData = React.useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/produksi/owner", { cache: "no-store" });
      const json = (await res.json()) as OwnerPayload & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat ringkasan Owner.");
      setData(json);
      setSelectedMonthIdx(Math.max(0, json.monthlyTrend.length - 1));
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

  const handleConfirmDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/produksi/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: decisionTarget.action,
          [decisionTarget.idField]: decisionTarget.idValue,
          reason: decisionReason,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memproses keputusan.");
      setDecisionTarget(null);
      setDecisionReason("");
      showNotice(
        decisionTarget.approve
          ? "Keputusan disetujui, notifikasi dikirim & tercatat di Riwayat Keputusan."
          : "Pengajuan ditolak dan tercatat di Riwayat Keputusan."
      );
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses keputusan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleUser = async (targetUser: UserRow) => {
    const ok = await confirm({
      title: targetUser.isActive
        ? `Nonaktifkan akun ${targetUser.name}?`
        : `Aktifkan kembali akun ${targetUser.name}?`,
      description: targetUser.isActive
        ? "Pengguna tidak akan bisa masuk ke sistem sampai diaktifkan kembali."
        : "Pengguna dapat langsung masuk kembali sesuai perannya.",
      confirmLabel: targetUser.isActive ? "Ya, Nonaktifkan" : "Ya, Aktifkan",
      tone: targetUser.isActive ? "danger" : "default",
    });
    if (!ok) return;
    setBusyId(targetUser.id);
    try {
      const res = await fetch("/api/produksi/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_user_active",
          userId: targetUser.id,
          isActive: !targetUser.isActive,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengubah status pengguna.");
      showNotice(
        !targetUser.isActive
          ? `Akun ${targetUser.name} diaktifkan.`
          : `Akun ${targetUser.name} dinonaktifkan.`
      );
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status pengguna.");
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_user",
          name: newName,
          email: newEmail,
          role: newRole,
          password: newPassword,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menambahkan pengguna.");
      setUserModalOpen(false);
      setNewName("");
      setNewEmail("");
      showNotice("Pengguna baru berhasil ditambahkan.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambahkan pengguna.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!policyModal) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_policy",
          policyId: policyModal.id,
          thresholdAmount: Number(policyThreshold),
          isActive: policyActive,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menyimpan kebijakan.");
      setPolicyModal(null);
      showNotice("Kebijakan persetujuan berhasil diperbarui.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan kebijakan.");
    } finally {
      setSubmitting(false);
    }
  };

  const maxChartVal = React.useMemo(() => {
    if (!data?.monthlyTrend.length) return 1;
    return Math.max(
      ...data.monthlyTrend.flatMap((m) => [m.income, m.expense]),
      1
    );
  }, [data]);

  const filteredOrders = React.useMemo(() => {
    if (!data?.recentOrders) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.recentOrders.filter((ord) => {
      const matchesStatus = statusFilter === "ALL" || ord.status === statusFilter;
      const matchesQuery =
        !q ||
        ord.orderCode.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.channel.toLowerCase().includes(q) ||
        (ord.trackingNumber?.toLowerCase().includes(q) ?? false);
      return matchesStatus && matchesQuery;
    });
  }, [data, searchQuery, statusFilter]);

  const pendingSpecials = React.useMemo(
    () => (data?.specialPayments ?? []).filter((sp) => sp.status === "MENUNGGU"),
    [data]
  );

  const selectedMonth = data?.monthlyTrend[selectedMonthIdx] ?? null;
  const totalChannelRev =
    data?.channels.reduce((acc, c) => acc + c.revenue, 0) || 1;

  return (
    <AppShell
      role="OWNER"
      user={user}
      activeTab={tab}
      onTabChange={(id) => setTab(id as OwnerTab)}
      title="Dashboard Eksekutif Owner"
      subtitle="Pantau kinerja usaha, persetujuan strategis, laporan terpadu, dan tata kelola akun."
      actions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void fetchData()}
          loading={loading}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Segarkan
        </Button>
      }
    >
      <PageTransition className="space-y-6 min-w-0 max-w-full">
        {feedback && (
          <div className="rounded-lg border border-[#B0DAC7] bg-[#E2F3EC] px-4 py-3 text-sm font-medium text-[#155339]">
            {feedback}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-[#EAB8B5] bg-[#FCEAEA] px-4 py-3 text-sm font-medium text-[#8F2623]">
            {error}
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: STUDIO_EASE }}
            className="space-y-6 min-w-0 max-w-full"
          >
            {/* ==================== TAB 1: DASHBOARD (RINGKASAN USAHA · WEB 01) ==================== */}
            {tab === "dashboard" && (
              <>
                {/* Exact 4 Figma KPI Cards: Penjualan, Saldo Kas & Bank, Pesanan aktif, Perlu keputusan */}
                <section
                  aria-label="Indikator Utama Owner"
                  className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 min-w-0"
                >
                  <KpiCard
                    label="Penjualan"
                    value={data?.kpis.omzet ?? 0}
                    formatter={formatRupiah}
                    emphasis="primary"
                    icon={<TrendingUp className="h-4 w-4" />}
                    delta={{
                      text:
                        data && data.kpis.totalIncome > 0
                          ? `Laba bersih ${formatRupiah(data.kpis.netProfit)}`
                          : "Menunggu transaksi",
                      tone: (data?.kpis.netProfit ?? 0) >= 0 ? "positive" : "negative",
                    }}
                  />
                  <KpiCard
                    label="Saldo Kas & Bank"
                    value={data?.kpis.cashBalance ?? 0}
                    formatter={formatRupiah}
                    icon={<Wallet className="h-4 w-4" />}
                    helper={`Dana Marketplace: ${formatRupiah(data?.kpis.marketplaceBalance ?? 0)}`}
                  />
                  <KpiCard
                    label="Pesanan aktif"
                    value={data?.kpis.activeOrders ?? 0}
                    helper={`${data?.kpis.totalOrders ?? 0} total pesanan tercatat`}
                  />
                  <KpiCard
                    label="Perlu keputusan"
                    value={data?.kpis.totalPendingApprovals ?? 0}
                    emphasis="accent"
                    helper="Pengadaan, penggajian & pembayaran khusus"
                  />
                </section>

                {/* 2-Col Middle: Perlu Perhatian (left) + Antrean Persetujuan (right) */}
                <section className="grid gap-6 lg:grid-cols-12 min-w-0 max-w-full">
                  <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface p-5 shadow-card lg:col-span-6">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Bell className="h-4 w-4 text-action-accent" />
                        <h2 className="text-base font-semibold text-text-primary">
                          Perlu Perhatian
                        </h2>
                      </div>
                      <span className="font-mono text-xs text-text-secondary">
                        {data?.attentionItems.length ?? 0} item
                      </span>
                    </div>

                    <div className="mt-3 divide-y divide-border border-t border-border">
                      {data?.attentionItems && data.attentionItems.length > 0 ? (
                        data.attentionItems.map((att) => (
                          <div
                            key={att.id}
                            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-text-primary">
                                {att.title}
                              </p>
                              <p className="text-xs text-text-secondary">{att.detail}</p>
                            </div>
                            {att.tabTarget && (
                              <Button
                                size="sm"
                                variant="secondary"
                                className="shrink-0"
                                onClick={() => setTab(att.tabTarget!)}
                              >
                                Tinjau
                              </Button>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="py-4 text-xs text-text-secondary">
                          Semua indikator operasional dalam kondisi aman.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Antrean Persetujuan */}
                  <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface p-5 shadow-card lg:col-span-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-semibold text-text-primary">
                          Antrean Persetujuan
                        </h2>
                        <Button
                          size="sm"
                          variant="accent"
                          onClick={() => setTab("persetujuan")}
                        >
                          Buka Persetujuan
                        </Button>
                      </div>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        Menunggu keputusan Owner untuk Pengadaan, Penggajian, dan Pembayaran Khusus.
                      </p>

                      <div className="mt-3 divide-y divide-border border-t border-border text-xs">
                        {(data?.pendingApprovals ?? []).slice(0, 2).map((pr) => (
                          <div
                            key={pr.id}
                            className="flex items-center justify-between gap-2 py-3"
                          >
                            <div className="min-w-0">
                              <p className="font-mono font-semibold text-brand-dark">
                                {pr.requestCode} · Pengadaan
                              </p>
                              <p className="truncate text-text-primary">{pr.material.name}</p>
                            </div>
                            <span className="shrink-0 font-mono font-semibold text-text-primary">
                              {formatRupiah(pr.estimatedCost)}
                            </span>
                          </div>
                        ))}
                        {(data?.pendingPayrolls ?? []).slice(0, 1).map((pay) => (
                          <div
                            key={pay.id}
                            className="flex items-center justify-between gap-2 py-3"
                          >
                            <div className="min-w-0">
                              <p className="font-mono font-semibold text-brand-dark">
                                {pay.payrollCode ?? `GJI-${pay.period}`} · Penggajian
                              </p>
                              <p className="truncate text-text-primary">
                                Periode {pay.period} ({pay.items.length} karyawan)
                              </p>
                            </div>
                            <span className="shrink-0 font-mono font-semibold text-text-primary">
                              {formatRupiah(pay.totalNet)}
                            </span>
                          </div>
                        ))}
                        {pendingSpecials.slice(0, 2).map((sp) => (
                          <div
                            key={sp.id}
                            className="flex items-center justify-between gap-2 py-3"
                          >
                            <div className="min-w-0">
                              <p className="font-mono font-semibold text-brand-dark">
                                {sp.code} · Pembayaran Khusus
                              </p>
                              <p className="truncate text-text-primary">{sp.title}</p>
                            </div>
                            <span className="shrink-0 font-mono font-semibold text-text-primary">
                              {formatRupiah(sp.amount)}
                            </span>
                          </div>
                        ))}
                        {(data?.kpis.totalPendingApprovals ?? 0) === 0 && (
                          <p className="py-4 text-xs text-text-secondary">
                            Tidak ada pengajuan menunggu keputusan.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </section>

                {/* Ringkasan Operasional 3-Col Bar (Lini 1 | Lini 2 | Packing) */}
                <section
                  aria-label="Ringkasan Operasional 3 Lini"
                  className="rounded-xl border border-border bg-surface p-5 shadow-card"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-text-primary">
                        Ringkasan Operasional
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Capaian produksi dan kelolosan QC lintas Lini 1, Lini 2, dan Packing.
                      </p>
                    </div>
                    {(data?.kpis.lowStockMaterials ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E3C29B] bg-[#FBF1E3] px-2.5 py-1 text-xs font-medium text-[#6C4212]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {data?.kpis.lowStockMaterials} bahan di bawah minimum
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-lg border border-border bg-canvas p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-text-primary">
                          <Wrench className="h-3.5 w-3.5 text-action-primary" />
                          Lini 1
                        </span>
                        <span className="font-mono font-semibold text-brand-dark">
                          {data?.efficiency.lini1.rate ?? 0}%
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-subtle">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${Math.min(100, data?.efficiency.lini1.rate ?? 0)}%`,
                          }}
                          transition={{ duration: 0.5, ease: STUDIO_EASE }}
                          className="h-full rounded-full bg-action-primary"
                        />
                      </div>
                      <p className="mt-2 text-xs text-text-secondary">
                        {data?.efficiency.lini1.done ?? 0}/{data?.efficiency.lini1.target ?? 0} pcs ·{" "}
                        {data?.efficiency.lini1.qcPassedItems ?? 0}/{data?.efficiency.lini1.totalItems ?? 0} lolos QC
                      </p>
                    </div>

                    <div className="rounded-lg border border-border bg-canvas p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-text-primary">
                          <ShieldCheck className="h-3.5 w-3.5 text-status-success" />
                          Lini 2
                        </span>
                        <span className="font-mono font-semibold text-status-success">
                          {data?.efficiency.lini2.rate ?? 0}%
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-subtle">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${Math.min(100, data?.efficiency.lini2.rate ?? 0)}%`,
                          }}
                          transition={{ duration: 0.5, delay: 0.08, ease: STUDIO_EASE }}
                          className="h-full rounded-full bg-status-success"
                        />
                      </div>
                      <p className="mt-2 text-xs text-text-secondary">
                        {data?.efficiency.lini2.activeBatches ?? 0} batch aktif ·{" "}
                        {data?.efficiency.lini2.qcPassed ?? 0} lolos ·{" "}
                        {data?.efficiency.lini2.qcRework ?? 0} rework
                      </p>
                    </div>

                    <div className="rounded-lg border border-border bg-canvas p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-text-primary">
                          <Truck className="h-3.5 w-3.5 text-action-accent" />
                          Packing
                        </span>
                        <span className="font-mono font-semibold text-action-accent">
                          {data?.efficiency.packing.rate ?? 0}%
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-subtle">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${Math.min(100, data?.efficiency.packing.rate ?? 0)}%`,
                          }}
                          transition={{ duration: 0.5, delay: 0.16, ease: STUDIO_EASE }}
                          className="h-full rounded-full bg-action-accent"
                        />
                      </div>
                      <p className="mt-2 text-xs text-text-secondary">
                        {data?.efficiency.packing.completed ?? 0}/{data?.efficiency.packing.total ?? 0} siap/terkirim ·{" "}
                        {data?.efficiency.packing.inQueue ?? 0} antre
                      </p>
                    </div>
                  </div>
                </section>

                {/* Real 3-Month Financial Trend Chart */}
                <section className="min-w-0 max-w-full rounded-xl border border-border bg-surface p-5 shadow-card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-text-primary">
                        Tren Pemasukan vs Pengeluaran Aktual per Bulan
                      </h2>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        Dihitung langsung dari buku kas tercatat ({data?.monthlyTrend.length ?? 0} periode).
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-text-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-[2px] bg-action-primary" />
                        Pemasukan
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-[2px] bg-action-accent" />
                        Pengeluaran
                      </span>
                    </div>
                  </div>

                  {data?.monthlyTrend && data.monthlyTrend.length > 0 ? (
                    <>
                      <div className="mt-6 w-full max-w-full overflow-x-auto">
                        <div
                          className="grid gap-3 items-end h-52 border-b border-border pb-3 min-w-[260px]"
                          style={{
                            gridTemplateColumns: `repeat(${data.monthlyTrend.length}, minmax(0, 1fr))`,
                          }}
                        >
                          {data.monthlyTrend.map((item, idx) => {
                            const incH = Math.max(
                              8,
                              Math.round((item.income / maxChartVal) * 100)
                            );
                            const expH = Math.max(
                              8,
                              Math.round((item.expense / maxChartVal) * 100)
                            );
                            const isSelected = idx === selectedMonthIdx;
                            return (
                              <button
                                key={item.periodKey}
                                type="button"
                                onClick={() => setSelectedMonthIdx(idx)}
                                className={cn(
                                  "group min-w-0 flex h-full flex-col justify-end items-center rounded-md px-2 pt-2 transition-colors",
                                  isSelected ? "bg-subtle/80" : "hover:bg-subtle/40"
                                )}
                              >
                                <div className="flex w-full flex-1 items-end justify-center gap-2 px-1">
                                  <motion.div
                                    initial={{ height: 0 }}
                                    animate={{ height: `${incH}%` }}
                                    transition={{
                                      duration: 0.5,
                                      delay: idx * 0.06,
                                      ease: STUDIO_EASE,
                                    }}
                                    className="w-6 sm:w-8 rounded-t-[4px] bg-action-primary"
                                    title={`Pemasukan ${item.month}: ${formatRupiah(item.income)}`}
                                  />
                                  <motion.div
                                    initial={{ height: 0 }}
                                    animate={{ height: `${expH}%` }}
                                    transition={{
                                      duration: 0.5,
                                      delay: idx * 0.06 + 0.04,
                                      ease: STUDIO_EASE,
                                    }}
                                    className="w-6 sm:w-8 rounded-t-[4px] bg-action-accent"
                                    title={`Pengeluaran ${item.month}: ${formatRupiah(item.expense)}`}
                                  />
                                </div>
                                <span
                                  className={cn(
                                    "mt-2 text-xs font-medium",
                                    isSelected
                                      ? "text-brand-dark font-semibold"
                                      : "text-text-secondary"
                                  )}
                                >
                                  {item.month}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {selectedMonth && (
                        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg bg-canvas px-4 py-3 text-xs">
                          <div>
                            <p className="text-text-secondary">
                              Pemasukan ({selectedMonth.month})
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-text-primary tabular-nums">
                              {formatRupiah(selectedMonth.income)}
                            </p>
                          </div>
                          <div>
                            <p className="text-text-secondary">
                              Pengeluaran ({selectedMonth.month})
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-action-accent tabular-nums">
                              {formatRupiah(selectedMonth.expense)}
                            </p>
                          </div>
                          <div>
                            <p className="text-text-secondary">Selisih Bersih</p>
                            <p
                              className={cn(
                                "mt-0.5 text-sm font-semibold tabular-nums",
                                selectedMonth.profit >= 0
                                  ? "text-status-success"
                                  : "text-status-danger"
                              )}
                            >
                              {formatRupiah(selectedMonth.profit)}
                            </p>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="mt-6">
                      <EmptyState
                        title="Belum ada transaksi bulanan"
                        description="Catat transaksi di Keuangan untuk menampilkan grafik tren."
                      />
                    </div>
                  )}
                </section>
              </>
            )}

            {/* ==================== TAB 2: PERSETUJUAN (WEB 02) ==================== */}
            {tab === "persetujuan" && (() => {
              const rows: {
                key: string;
                code: string;
                title: string;
                jenis: string;
                filterKey: ApprovalFilter;
                requester: string;
                amount: number;
                approveAction: string;
                rejectAction: string;
                idField: string;
                idValue: string;
              }[] = [
                ...(data?.pendingApprovals ?? []).map((pr) => ({
                  key: `pr-${pr.id}`,
                  code: pr.requestCode,
                  title: `${pr.material.name} (${pr.qtyRequested} ${pr.material.unit})`,
                  jenis: "Pengadaan",
                  filterKey: "PENGADAAN" as const,
                  requester: pr.requestedBy?.name ?? "Tim Produksi",
                  amount: pr.estimatedCost,
                  approveAction: "approve_procurement",
                  rejectAction: "reject_procurement",
                  idField: "procurementId",
                  idValue: pr.id,
                })),
                ...(data?.pendingPayrolls ?? []).map((pay) => ({
                  key: `pay-${pay.id}`,
                  code: pay.payrollCode ?? `GJI-${pay.period}`,
                  title: `Penggajian Periode ${pay.period} (${pay.items.length} karyawan)`,
                  jenis: "Penggajian",
                  filterKey: "PENGGAJIAN" as const,
                  requester: "Admin Keuangan",
                  amount: pay.totalNet,
                  approveAction: "approve_payroll",
                  rejectAction: "reject_payroll",
                  idField: "payrollRunId",
                  idValue: pay.id,
                })),
                ...pendingSpecials.map((sp) => ({
                  key: `sp-${sp.id}`,
                  code: sp.code,
                  title: `${sp.title} (${sp.vendorName})`,
                  jenis: "Pembayaran Khusus",
                  filterKey: "PEMBAYARAN_KHUSUS" as const,
                  requester: sp.requestedBy,
                  amount: sp.amount,
                  approveAction: "approve_special_payment",
                  rejectAction: "reject_special_payment",
                  idField: "specialPaymentId",
                  idValue: sp.id,
                })),
              ].filter((r) => approvalFilter === "ALL" || r.filterKey === approvalFilter);

              return (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-text-primary">
                        Menunggu Keputusan
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Tinjau pengajuan Pengadaan (&gt;= Rp 1 Jt), Penggajian, dan Pembayaran Khusus.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setMoreSub("keputusan");
                        setTab("lainnya");
                      }}
                    >
                      <History className="h-4 w-4" />
                      Riwayat Keputusan
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "ALL", label: "Semua" },
                        { id: "PENGADAAN", label: "Pengadaan" },
                        { id: "PENGGAJIAN", label: "Penggajian" },
                        { id: "PEMBAYARAN_KHUSUS", label: "Pembayaran Khusus" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setApprovalFilter(f.id)}
                        className={cn(
                          "min-h-[38px] rounded-md border px-3 text-xs font-medium transition-colors",
                          approvalFilter === f.id
                            ? "border-brand-dark bg-brand-dark text-white"
                            : "border-border-input bg-surface text-text-secondary hover:bg-subtle hover:text-text-primary"
                        )}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {rows.length > 0 ? (
                    <>
                      {/* Desktop Table: Pengajuan | Jenis | Diajukan oleh | Total | Aksi */}
                      <div className="hidden md:block w-full max-w-full overflow-x-auto rounded-xl border border-border bg-surface shadow-card">
                        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-border bg-subtle/60 text-text-secondary">
                              <th className="px-4 py-3 font-semibold">Pengajuan</th>
                              <th className="px-4 py-3 font-semibold">Jenis</th>
                              <th className="px-4 py-3 font-semibold">Diajukan oleh</th>
                              <th className="px-4 py-3 text-right font-semibold">Total</th>
                              <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {rows.map((r) => (
                              <tr key={r.key} className="hover:bg-subtle/30">
                                <td className="px-4 py-3">
                                  <p className="font-mono font-semibold text-brand-dark">
                                    {r.code}
                                  </p>
                                  <p className="font-medium text-text-primary">{r.title}</p>
                                </td>
                                <td className="px-4 py-3">
                                  <StatusBadge status="PENGAJUAN" label={r.jenis} />
                                </td>
                                <td className="px-4 py-3 text-text-secondary">{r.requester}</td>
                                <td className="px-4 py-3 text-right font-mono font-semibold text-text-primary tabular-nums">
                                  {formatRupiah(r.amount)}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex justify-end gap-2">
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      onClick={() => {
                                        setDecisionReason("");
                                        setDecisionTarget({
                                          action: r.rejectAction,
                                          idField: r.idField,
                                          idValue: r.idValue,
                                          title: `${r.code} · ${r.title}`,
                                          amount: r.amount,
                                          approve: false,
                                        });
                                      }}
                                    >
                                      <XCircle className="h-4 w-4 text-status-danger" />
                                      Tolak
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="primary"
                                      onClick={() => {
                                        setDecisionReason("");
                                        setDecisionTarget({
                                          action: r.approveAction,
                                          idField: r.idField,
                                          idValue: r.idValue,
                                          title: `${r.code} · ${r.title}`,
                                          amount: r.amount,
                                          approve: true,
                                        });
                                      }}
                                    >
                                      <CheckCircle2 className="h-4 w-4" />
                                      Setujui
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile Cards */}
                      <div className="space-y-3 md:hidden">
                        {rows.map((r) => (
                          <div
                            key={r.key}
                            className="rounded-xl border border-border bg-surface p-4 shadow-card space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-brand-dark">
                                {r.code}
                              </span>
                              <StatusBadge status="PENGAJUAN" label={r.jenis} />
                            </div>
                            <p className="text-sm font-semibold text-text-primary">{r.title}</p>
                            <p className="text-xs text-text-secondary">
                              {r.requester} ·{" "}
                              <strong className="font-mono text-text-primary">
                                {formatRupiah(r.amount)}
                              </strong>
                            </p>
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setDecisionReason("");
                                  setDecisionTarget({
                                    action: r.rejectAction,
                                    idField: r.idField,
                                    idValue: r.idValue,
                                    title: `${r.code} · ${r.title}`,
                                    amount: r.amount,
                                    approve: false,
                                  });
                                }}
                              >
                                Tolak
                              </Button>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => {
                                  setDecisionReason("");
                                  setDecisionTarget({
                                    action: r.approveAction,
                                    idField: r.idField,
                                    idValue: r.idValue,
                                    title: `${r.code} · ${r.title}`,
                                    amount: r.amount,
                                    approve: true,
                                  });
                                }}
                              >
                                Setujui
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <EmptyState
                      icon={<CheckCircle2 className="h-5 w-5" />}
                      title="Semua persetujuan selesai"
                      description="Tidak ada pengajuan menunggu keputusan pada kategori ini."
                    />
                  )}

                  {/* Pencatatan Keputusan Note Card */}
                  <div className="rounded-xl border border-border bg-canvas p-4 text-xs text-text-secondary">
                    <p className="font-semibold text-text-primary">Pencatatan keputusan</p>
                    <p className="mt-1">
                      Setiap keputusan persetujuan atau penolakan Owner tercatat permanen beserta alasan dan stempel waktu pada menu Riwayat Keputusan serta mengirimkan notifikasi otomatis ke Admin terkait.
                    </p>
                  </div>
                </section>
              );
            })()}

            {/* ==================== TAB 3: LAPORAN (EMBEDDED OPERASIONAL & KEUANGAN INSIDE OWNER SHELL) ==================== */}
            {tab === "laporan" && (
              <div className="space-y-5">
                <div className="w-full max-w-full overflow-x-auto pb-0.5">
                  <Tabs
                    layoutId="owner-report-tabs"
                    activeId={reportSub}
                    onChange={(id) => setReportSub(id as ReportSub)}
                    items={[
                      { id: "operasional", label: "Laporan Operasional" },
                      { id: "keuangan", label: "Laporan Keuangan" },
                    ]}
                  />
                </div>

                {reportSub === "operasional" && (
                  <section className="grid gap-6 lg:grid-cols-12 min-w-0 max-w-full">
                    <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface p-5 shadow-card lg:col-span-4">
                      <h2 className="text-base font-semibold text-text-primary">
                        Kontribusi Kanal Penjualan
                      </h2>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        Distribusi omzet dari seluruh kanal omnichannel aktif.
                      </p>
                      <div className="mt-4 space-y-3.5">
                        {data?.channels.map((ch) => {
                          const share = Math.round((ch.revenue / totalChannelRev) * 100);
                          return (
                            <div key={ch.channel} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <ChannelTag channel={ch.channel} />
                                <span className="font-mono font-semibold text-text-primary">
                                  {formatRupiah(ch.revenue)}
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                                <div
                                  className="h-full rounded-full bg-brand-dark"
                                  style={{ width: `${share}%` }}
                                />
                              </div>
                              <p className="text-xs text-text-secondary">
                                {ch.orders} pesanan · {share}% dari total omzet
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface p-5 shadow-card lg:col-span-8">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h2 className="text-base font-semibold text-text-primary">
                            Lacak Status Pesanan Omnichannel
                          </h2>
                          <p className="mt-0.5 text-xs text-text-secondary">
                            Pantauan status operasional pesanan secara langsung.
                          </p>
                        </div>
                        <div className="relative w-full sm:w-64">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                          <input
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari ORD / pelanggan / resi..."
                            className="h-10 w-full rounded-md border border-border-input bg-surface pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20"
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {ORDER_STAGES.map((st) => {
                          const count =
                            st === "ALL"
                              ? data?.recentOrders.length ?? 0
                              : data?.statusCounts[st] ?? 0;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setStatusFilter(st)}
                              className={cn(
                                "rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                                statusFilter === st
                                  ? "border-brand-dark bg-brand-dark text-white"
                                  : "border-border-input bg-canvas text-text-secondary hover:bg-subtle hover:text-text-primary"
                              )}
                            >
                              {st === "ALL" ? "Semua" : st.replace(/_/g, " ")} ({count})
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-4 w-full max-w-full overflow-x-auto rounded-lg border border-border">
                        {filteredOrders.length > 0 ? (
                          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-border bg-subtle/60 text-text-secondary">
                                <th className="px-3.5 py-3 font-semibold">Kode & Kanal</th>
                                <th className="px-3.5 py-3 font-semibold">Pelanggan</th>
                                <th className="px-3.5 py-3 font-semibold">Status</th>
                                <th className="px-3.5 py-3 font-semibold">Kurir / Resi</th>
                                <th className="px-3.5 py-3 text-right font-semibold">Nilai</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {filteredOrders.map((ord) => (
                                <tr key={ord.id} className="hover:bg-subtle/30">
                                  <td className="px-3.5 py-3">
                                    <div className="font-mono font-semibold text-brand-dark">
                                      {ord.orderCode}
                                    </div>
                                    <div className="mt-1 flex items-center gap-1.5">
                                      <ChannelTag channel={ord.channel} />
                                      <span className="text-xs text-text-secondary">
                                        {formatDate(ord.createdAt)}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-3.5 py-3">
                                    <div className="font-medium text-text-primary">
                                      {ord.customerName}
                                    </div>
                                    <div className="max-w-[200px] truncate text-xs text-text-secondary">
                                      {ord.items
                                        .map((i) => `${i.productName} (${i.qty})`)
                                        .join(", ")}
                                    </div>
                                  </td>
                                  <td className="px-3.5 py-3">
                                    <StatusBadge status={ord.status} showDot />
                                  </td>
                                  <td className="px-3.5 py-3 font-mono text-xs text-text-secondary">
                                    {ord.courier ?? "—"}
                                    {ord.trackingNumber ? ` · ${ord.trackingNumber}` : ""}
                                  </td>
                                  <td className="px-3.5 py-3 text-right font-mono font-semibold text-text-primary tabular-nums">
                                    {formatRupiah(ord.totalAmount)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : (
                          <div className="p-4">
                            <EmptyState
                              title="Pesanan tidak ditemukan"
                              description="Ubah kata kunci pencarian atau pilih filter status lain."
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </section>
                )}

                {reportSub === "keuangan" && (
                  <section className="grid gap-6 lg:grid-cols-12 min-w-0 max-w-full">
                    <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface p-5 shadow-card lg:col-span-7">
                      <h2 className="text-base font-semibold text-text-primary">
                        Ringkasan Laba Rugi Multi-Tahap (Read-Only)
                      </h2>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        Tersinkronisasi langsung dengan buku kas Admin Keuangan.
                      </p>

                      <div className="mt-4 divide-y divide-border border-t border-border text-sm">
                        <div className="flex items-center justify-between py-3">
                          <span className="text-text-secondary">Penjualan / Pemasukan Kotor</span>
                          <span className="font-mono font-semibold text-text-primary tabular-nums">
                            {formatRupiah(data?.financeReport.penjualanKotor ?? 0)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-3">
                          <span className="text-text-secondary">(-) Beban Pokok / Bahan & Kemas (HPP)</span>
                          <span className="font-mono font-semibold text-action-accent tabular-nums">
                            ({formatRupiah(data?.financeReport.hpp ?? 0)})
                          </span>
                        </div>
                        <div className="flex items-center justify-between bg-canvas px-3 py-3 font-semibold">
                          <span className="text-text-primary">Laba Kotor</span>
                          <span className="font-mono text-action-primary tabular-nums">
                            {formatRupiah(data?.financeReport.labaKotor ?? 0)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-3">
                          <span className="text-text-secondary">(-) Biaya Operasional & Gaji</span>
                          <span className="font-mono font-semibold text-action-accent tabular-nums">
                            ({formatRupiah(data?.financeReport.biayaOperasional ?? 0)})
                          </span>
                        </div>
                        <div className="flex items-center justify-between bg-[#F4F9F9] px-3 py-3.5 font-semibold">
                          <span className="text-brand-dark">Laba Bersih</span>
                          <span
                            className={cn(
                              "font-mono text-base tabular-nums",
                              (data?.financeReport.labaBersih ?? 0) >= 0
                                ? "text-status-success"
                                : "text-status-danger"
                            )}
                          >
                            {formatRupiah(data?.financeReport.labaBersih ?? 0)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="min-w-0 max-w-full rounded-xl border border-border bg-surface p-5 shadow-card lg:col-span-5">
                      <h2 className="text-base font-semibold text-text-primary">
                        Posisi Kas, Bank & Dompet Marketplace
                      </h2>
                      <div className="mt-4 divide-y divide-border border-t border-border">
                        {(data?.accounts ?? []).map((acc) => (
                          <div
                            key={acc.id}
                            className="flex items-center justify-between gap-2 py-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-text-primary">{acc.name}</p>
                              <p className="text-xs text-text-secondary">{acc.accountType}</p>
                            </div>
                            <span className="shrink-0 font-mono text-sm font-semibold text-brand-dark tabular-nums">
                              {formatRupiah(acc.balance)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* ==================== TAB 4: LAINNYA (PENGGUNA, KEBIJAKAN, KEPUTUSAN, AKTIVITAS) ==================== */}
            {tab === "lainnya" && (
              <div className="space-y-5">
                <div className="w-full max-w-full overflow-x-auto pb-0.5">
                  <Tabs
                    layoutId="owner-more-tabs"
                    activeId={moreSub}
                    onChange={(id) => setMoreSub(id as MoreSub)}
                    items={[
                      { id: "pengguna", label: "Manajemen Pengguna", count: data?.users.length },
                      {
                        id: "kebijakan",
                        label: "Kebijakan Persetujuan",
                        count: data?.approvalPolicies.length,
                      },
                      {
                        id: "keputusan",
                        label: "Riwayat Keputusan",
                        count: data?.approvalDecisions.length,
                      },
                      { id: "aktivitas", label: "Riwayat Aktivitas" },
                    ]}
                  />
                </div>

                {moreSub === "pengguna" && (
                  <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-semibold text-text-primary">
                          Manajemen Pengguna Sistem
                        </h2>
                        <p className="text-xs text-text-secondary">
                          Akun yang dinonaktifkan otomatis diblokir saat login.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => setUserModalOpen(true)}
                      >
                        <UserPlus className="h-4 w-4" />
                        Tambah Pengguna
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                      {(data?.users ?? []).map((u) => (
                        <div
                          key={u.id}
                          className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-card"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-dark font-mono text-xs font-semibold text-white">
                                {u.avatarInitials}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-text-primary">
                                  {u.name}
                                </p>
                                <p className="truncate text-xs text-text-secondary">{u.email}</p>
                              </div>
                            </div>
                            <StatusBadge
                              status={u.isActive ? "LOLOS" : "REJECT"}
                              label={u.isActive ? "Aktif" : "Nonaktif"}
                              showDot
                            />
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
                            <span className="rounded-sm bg-subtle px-2 py-1 text-xs font-medium text-text-primary">
                              {ROLE_LABELS[u.role]}
                            </span>
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={busyId === u.id}
                              onClick={() => void handleToggleUser(u)}
                            >
                              {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {moreSub === "kebijakan" && (
                  <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="h-4 w-4 text-action-primary" />
                      <h2 className="text-base font-semibold text-text-primary">
                        Kebijakan Persetujuan Owner
                      </h2>
                    </div>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      Atur ambang batas nominal dan status aktif persetujuan untuk pengadaan, penggajian, dan pembayaran khusus.
                    </p>

                    <div className="mt-4 divide-y divide-border border-t border-border">
                      {(data?.approvalPolicies ?? []).map((pol) => (
                        <div
                          key={pol.id}
                          className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-text-primary">
                                {pol.label}
                              </p>
                              <StatusBadge
                                status={pol.isActive ? "LOLOS" : "DRAFT"}
                                label={pol.isActive ? "Aktif" : "Nonaktif"}
                              />
                            </div>
                            <p className="mt-0.5 text-xs text-text-secondary">
                              Kode: <span className="font-mono">{pol.key}</span> · Batas:{" "}
                              <strong className="font-mono text-text-primary">
                                {pol.thresholdAmount > 0
                                  ? formatRupiah(pol.thresholdAmount)
                                  : "Semua Nominal"}
                              </strong>{" "}
                              · Wewenang: {pol.requiredRole}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setPolicyModal(pol);
                              setPolicyThreshold(String(pol.thresholdAmount));
                              setPolicyActive(pol.isActive);
                            }}
                          >
                            Ubah Aturan
                          </Button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {moreSub === "keputusan" && (
                  <section className="space-y-4">
                    {data?.approvalDecisions && data.approvalDecisions.length > 0 ? (
                      <>
                        <div className="hidden md:block w-full max-w-full overflow-x-auto rounded-xl border border-border bg-surface shadow-card">
                          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-border bg-subtle/60 text-text-secondary">
                                <th className="px-4 py-3 font-semibold">Referensi & Jenis</th>
                                <th className="px-4 py-3 font-semibold">Uraian</th>
                                <th className="px-4 py-3 text-right font-semibold">Nominal</th>
                                <th className="px-4 py-3 font-semibold">Keputusan</th>
                                <th className="px-4 py-3 font-semibold">Waktu & Pemutus</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {data.approvalDecisions.map((dec) => (
                                <tr key={dec.id} className="hover:bg-subtle/30">
                                  <td className="px-4 py-3">
                                    <div className="font-mono font-semibold text-brand-dark">
                                      {dec.referenceCode}
                                    </div>
                                    <div className="text-xs text-text-secondary">
                                      {dec.entityType.replace(/_/g, " ")}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3">
                                    <div className="font-medium text-text-primary">{dec.title}</div>
                                    {dec.reason && (
                                      <div className="text-xs text-text-secondary">
                                        {dec.reason}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono font-semibold text-text-primary tabular-nums">
                                    {formatRupiah(dec.amount)}
                                  </td>
                                  <td className="px-4 py-3">
                                    <StatusBadge status={dec.decision} showDot />
                                  </td>
                                  <td className="px-4 py-3 text-xs text-text-secondary">
                                    <div className="font-medium text-text-primary">
                                      {dec.decidedBy}
                                    </div>
                                    <div>{formatDateTime(dec.decidedAt)}</div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="space-y-3 md:hidden">
                          {data.approvalDecisions.map((dec) => (
                            <div
                              key={dec.id}
                              className="rounded-xl border border-border bg-surface p-4 shadow-card"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-mono text-xs font-semibold text-brand-dark">
                                    {dec.referenceCode}
                                  </p>
                                  <p className="text-xs text-text-secondary">
                                    {dec.entityType.replace(/_/g, " ")}
                                  </p>
                                </div>
                                <StatusBadge status={dec.decision} showDot />
                              </div>
                              <p className="mt-2 text-sm font-semibold text-text-primary">
                                {dec.title}
                              </p>
                              <p className="mt-1 font-mono text-xs font-semibold text-text-primary">
                                {formatRupiah(dec.amount)}
                              </p>
                              <p className="mt-2 text-xs text-text-secondary">
                                {dec.decidedBy} · {formatDateTime(dec.decidedAt)}
                              </p>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <EmptyState
                        icon={<History className="h-5 w-5" />}
                        title="Belum ada riwayat keputusan"
                        description="Keputusan persetujuan atau penolakan Owner akan tercatat di sini."
                      />
                    )}
                  </section>
                )}

                {moreSub === "aktivitas" && (
                  <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
                    <h2 className="text-base font-semibold text-text-primary">
                      Riwayat Aktivitas Lintas Modul
                    </h2>
                    {data?.activityLogs && data.activityLogs.length > 0 ? (
                      <div className="mt-3 divide-y divide-border border-t border-border">
                        {data.activityLogs.map((a) => (
                          <div
                            key={a.id}
                            className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-text-primary">
                                [{a.module}] {a.action} {a.targetCode ? `· ${a.targetCode}` : ""}
                              </p>
                              <p className="text-xs text-text-secondary">
                                {a.actorName} {a.details ? `— ${a.details}` : ""}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs text-text-secondary">
                              {formatDateTime(a.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        title="Belum ada aktivitas tercatat"
                        description="Aktivitas penting dari seluruh modul akan tampil di sini."
                      />
                    )}
                  </section>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </PageTransition>

      {/* Modal: Konfirmasi Persetujuan / Penolakan */}
      <Modal
        open={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        title={decisionTarget?.approve ? "Konfirmasi Persetujuan" : "Konfirmasi Penolakan"}
        description={
          decisionTarget
            ? `${decisionTarget.title} · ${formatRupiah(decisionTarget.amount)}`
            : undefined
        }
      >
        <form onSubmit={handleConfirmDecision} className="space-y-3">
          <Textarea
            label="Catatan / Alasan Keputusan (opsional)"
            placeholder={
              decisionTarget?.approve
                ? "Contoh: Disetujui sesuai anggaran bulan ini"
                : "Contoh: Tunda pembelian sampai stok dicek ulang"
            }
            value={decisionReason}
            onChange={(e) => setDecisionReason(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDecisionTarget(null)}>
              Batal
            </Button>
            <Button
              type="submit"
              variant={decisionTarget?.approve ? "primary" : "danger"}
              loading={submitting}
            >
              {decisionTarget?.approve ? "Ya, Setujui" : "Ya, Tolak"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Tambah Pengguna */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Tambah Pengguna Baru"
        description="Buat akun baru untuk staf operasional, keuangan, atau workshop."
      >
        <form onSubmit={handleCreateUser} className="space-y-3">
          <Input
            label="Nama Lengkap"
            placeholder="Contoh: Raka Pratama"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <Input
            label="Email Kerja"
            type="email"
            placeholder="raka@interiyours.id"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Peran"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as Role)}
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
            <Input
              label="Kata Sandi Awal"
              type="text"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setUserModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Simpan Pengguna
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Ubah Kebijakan Persetujuan */}
      <Modal
        open={Boolean(policyModal)}
        onClose={() => setPolicyModal(null)}
        title="Ubah Kebijakan Persetujuan"
        description={policyModal?.label}
      >
        <form onSubmit={handleSavePolicy} className="space-y-3">
          <Input
            label="Ambang Batas Nominal (IDR, 0 = semua nominal)"
            type="number"
            min={0}
            step={50000}
            value={policyThreshold}
            onChange={(e) => setPolicyThreshold(e.target.value)}
            required
          />
          <label className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-medium text-text-primary">
            <input
              type="checkbox"
              checked={policyActive}
              onChange={(e) => setPolicyActive(e.target.checked)}
              className="h-4 w-4 accent-action-primary"
            />
            Kebijakan persetujuan aktif diberlakukan
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPolicyModal(null)}>
              Batal
            </Button>
            <Button type="submit" loading={submitting}>
              Simpan Kebijakan
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
