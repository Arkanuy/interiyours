"use client";

import * as React from "react";
import {
  Plus,
  ArrowLeftRight,
  Search,
  Building2,
  Receipt,
  CheckCircle2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  Input,
  Select,
  Textarea,
  StatusBadge,
  DataTable,
  Modal,
  Tabs,
  SlideDrawer,
  PageTransition,
  AnimatedCard,
  KpiCard,
  type ColumnDef,
  useConfirm,
} from "@/components/ui";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/utils";

interface AccountRow {
  id: string;
  code: string;
  name: string;
  accountType: string;
  bankName: string | null;
  accountNumber: string | null;
  balance: number;
  isActive: boolean;
}

interface TransactionRow {
  id: string;
  txCode: string;
  accountId: string;
  type: "PEMASUKAN" | "PENGELUARAN" | "TRANSFER";
  category: string;
  amount: number;
  description: string;
  referenceCode: string | null;
  txDate: string;
  account: { id: string; code: string; name: string; accountType: string };
  createdBy: { id: string; name: string } | null;
}

interface BillRow {
  id: string;
  billCode: string;
  vendorName: string;
  category: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  status: "BELUM_BAYAR" | "JATUH_TEMPO" | "LUNAS";
  paidAt: string | null;
  notes: string | null;
  purchaseOrder?: { id: string; poCode: string; supplierName: string } | null;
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
}

const CATEGORIES = [
  "PENJUALAN",
  "BAHAN_BAKU",
  "GAJI",
  "OPERASIONAL",
  "LISTRIK",
  "PACKAGING",
  "TRANSFER",
  "SALDO_AWAL",
];

export default function TransaksiKeuanganPage() {
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = React.useState("transactions");
  const [transactions, setTransactions] = React.useState<TransactionRow[]>([]);
  const [accounts, setAccounts] = React.useState<AccountRow[]>([]);
  const [bills, setBills] = React.useState<BillRow[]>([]);
  const [specialPayments, setSpecialPayments] = React.useState<SpecialPaymentRow[]>([]);
  const [summary, setSummary] = React.useState({ totalIn: 0, totalOut: 0, net: 0, count: 0 });
  const [loading, setLoading] = React.useState(true);
  const [feedback, setFeedback] = React.useState<{ tone: "success" | "error"; text: string } | null>(null);

  // Filters
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("ALL");
  const [accountFilter, setAccountFilter] = React.useState("ALL");

  // Detail Drawer
  const [selectedTx, setSelectedTx] = React.useState<TransactionRow | null>(null);

  // Modals
  const [txModalOpen, setTxModalOpen] = React.useState(false);
  const [transferModalOpen, setTransferModalOpen] = React.useState(false);
  const [accountModalOpen, setAccountModalOpen] = React.useState(false);
  const [billModalOpen, setBillModalOpen] = React.useState(false);
  const [specialPayModalOpen, setSpecialPayModalOpen] = React.useState(false);
  const [payBillTarget, setPayBillTarget] = React.useState<BillRow | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [specialPayForm, setSpecialPayForm] = React.useState({
    title: "",
    vendorName: "",
    amount: "",
    notes: "",
  });

  // Form states
  const [txForm, setTxForm] = React.useState({
    type: "PEMASUKAN" as "PEMASUKAN" | "PENGELUARAN",
    accountId: "",
    category: "PENJUALAN",
    amount: "",
    description: "",
    referenceCode: "",
    txDate: new Date().toISOString().slice(0, 10),
  });

  const [transferForm, setTransferForm] = React.useState({
    fromAccountId: "",
    toAccountId: "",
    amount: "",
    notes: "",
  });

  const [newAccForm, setNewAccForm] = React.useState({
    name: "",
    accountType: "BANK",
    bankName: "",
    accountNumber: "",
    balance: "0",
  });

  const [billForm, setBillForm] = React.useState({
    vendorName: "",
    category: "BAHAN_BAKU",
    amount: "",
    dueDate: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  const [payAccountId, setPayAccountId] = React.useState("");
  const [payAmountInput, setPayAmountInput] = React.useState("");
  const [openingBalances, setOpeningBalances] = React.useState<Record<string, string>>({});

  // Sync ?tab=bills|accounts|opening deep-links on mount
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (
      tabParam === "transactions" ||
      tabParam === "accounts" ||
      tabParam === "bills" ||
      tabParam === "opening"
    ) {
      setActiveTab(tabParam);
    }
  }, []);

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "ALL") params.set("type", typeFilter);
      if (accountFilter !== "ALL") params.set("accountId", accountFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/keuangan/transactions?${params.toString()}`);
      const json = (await res.json()) as {
        transactions: TransactionRow[];
        accounts: AccountRow[];
        bills: BillRow[];
        specialPayments?: SpecialPaymentRow[];
        summary: { totalIn: number; totalOut: number; net: number; count: number };
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat data transaksi.");
      setTransactions(json.transactions);
      setAccounts(json.accounts);
      setBills(json.bills);
      setSpecialPayments(json.specialPayments ?? []);
      setSummary(json.summary);

      if (json.accounts.length > 0) {
        setTxForm((prev) => ({
          ...prev,
          accountId: prev.accountId || json.accounts[0].id,
        }));
        setTransferForm((prev) => ({
          ...prev,
          fromAccountId: prev.fromAccountId || json.accounts[0].id,
          toAccountId: prev.toAccountId || (json.accounts[1]?.id ?? json.accounts[0].id),
        }));
        setPayAccountId((prev) => prev || json.accounts[0].id);
        setOpeningBalances((prev) => {
          const next = { ...prev };
          for (const a of json.accounts) {
            if (next[a.id] === undefined) next[a.id] = String(a.balance);
          }
          return next;
        });
      }
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "Gagal memuat data.",
      });
    } finally {
      setLoading(false);
    }
  }, [typeFilter, accountFilter, search]);

  React.useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleCreateTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Catat transaksi keuangan?", description: "Transaksi akan disimpan dan saldo akun langsung diperbarui.", confirmLabel: "Ya, Catat" });
    if (!ok) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_tx",
          ...txForm,
          amount: Number(txForm.amount),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencatat transaksi.");
      setTxModalOpen(false);
      setTxForm((p) => ({ ...p, amount: "", description: "", referenceCode: "" }));
      setFeedback({ tone: "success", text: "Transaksi berhasil dicatat dan saldo akun diperbarui." });
      await fetchData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal menyimpan." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Proses transfer antar akun?", description: "Saldo akun asal dan tujuan akan diperbarui.", confirmLabel: "Ya, Transfer", tone: "warning" });
    if (!ok) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transfer",
          ...transferForm,
          amount: Number(transferForm.amount),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memproses transfer antar akun.");
      setTransferModalOpen(false);
      setTransferForm((p) => ({ ...p, amount: "", notes: "" }));
      setFeedback({ tone: "success", text: "Transfer antar akun berhasil diproses." });
      await fetchData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal transfer." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Tambahkan akun kas/bank?", description: "Akun baru akan dibuat untuk pencatatan transaksi.", confirmLabel: "Ya, Tambahkan" });
    if (!ok) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          ...newAccForm,
          balance: Number(newAccForm.balance),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menambah akun.");
      setAccountModalOpen(false);
      setNewAccForm({ name: "", accountType: "BANK", bankName: "", accountNumber: "", balance: "0" });
      setFeedback({ tone: "success", text: "Akun kas atau bank baru berhasil ditambahkan." });
      await fetchData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal menambah akun." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Simpan tagihan baru?", description: "Tagihan akan ditambahkan ke daftar kewajiban pembayaran.", confirmLabel: "Ya, Simpan" });
    if (!ok) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_bill",
          ...billForm,
          amount: Number(billForm.amount),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menambah tagihan.");
      setBillModalOpen(false);
      setBillForm({
        vendorName: "",
        category: "BAHAN_BAKU",
        amount: "",
        dueDate: new Date().toISOString().slice(0, 10),
        notes: "",
      });
      setFeedback({ tone: "success", text: "Tagihan baru berhasil ditambahkan." });
      await fetchData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal menyimpan tagihan." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSpecialPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Ajukan pembayaran khusus?", description: "Pengajuan akan dikirim ke antrean persetujuan Owner.", confirmLabel: "Ya, Ajukan", tone: "warning" });
    if (!ok) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_special_payment",
          ...specialPayForm,
          amount: Number(specialPayForm.amount),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengajukan pembayaran khusus.");
      setSpecialPayModalOpen(false);
      setSpecialPayForm({ title: "", vendorName: "", amount: "", notes: "" });
      setFeedback({
        tone: "success",
        text: "Pengajuan Pembayaran Khusus (DP) dikirim ke Owner untuk persetujuan.",
      });
      await fetchData();
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "Gagal mengajukan pembayaran khusus.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayBill = async () => {
    const ok = await confirm({ title: "Konfirmasi pembayaran tagihan?", description: "Saldo akun yang dipilih akan dipotong sesuai nominal bayar.", confirmLabel: "Ya, Bayar", tone: "warning" });
    if (!ok) return;

    if (!payBillTarget || !payAccountId) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const remaining = Math.max(0, payBillTarget.amount - (payBillTarget.paidAmount ?? 0));
      const parsedPay = Number(payAmountInput || remaining);
      const res = await fetch("/api/keuangan/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pay_bill",
          billId: payBillTarget.id,
          accountId: payAccountId,
          payAmount: parsedPay,
        }),
      });
      const json = (await res.json()) as { error?: string; isFullyPaid?: boolean };
      if (!res.ok) throw new Error(json.error ?? "Gagal memproses pembayaran tagihan.");
      setPayBillTarget(null);
      setPayAmountInput("");
      setFeedback({
        tone: "success",
        text: json.isFullyPaid
          ? `Tagihan ${payBillTarget.billCode} berhasil dilunasi.`
          : `Pembayaran sebagian ${formatRupiah(parsedPay)} untuk ${payBillTarget.billCode} berhasil dicatat.`,
      });
      await fetchData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal melunasi tagihan." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveOpeningBalance = async (accountId: string) => {
    const ok = await confirm({ title: "Simpan saldo awal akun?", description: "Saldo awal akun akan diperbarui.", confirmLabel: "Ya, Simpan", tone: "warning" });
    if (!ok) return;

    const val = Number(openingBalances[accountId] ?? 0);
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "opening_balance",
          accountId,
          balance: val,
          notes: "Penyesuaian saldo awal periode",
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memperbarui saldo awal.");
      setFeedback({ tone: "success", text: "Saldo awal akun berhasil diperbarui." });
      await fetchData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal menyimpan." });
    } finally {
      setSubmitting(false);
    }
  };

  const txColumns: ColumnDef<TransactionRow>[] = [
    {
      key: "txDate",
      header: "Tanggal & Kode",
      sortable: true,
      sortValue: (r) => r.txDate,
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-text-primary">{r.txCode}</div>
          <div className="text-xs text-text-secondary">{formatDate(r.txDate)}</div>
        </div>
      ),
    },
    {
      key: "description",
      header: "Keterangan",
      render: (r) => (
        <div className="max-w-xs">
          <div className="truncate font-medium text-text-primary">{r.description}</div>
          <div className="text-xs text-text-secondary">
            {r.account.name}
            {r.referenceCode ? ` / Ref: ${r.referenceCode}` : ""}
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Kategori",
      render: (r) => (
        <span className="rounded-sm bg-subtle px-2 py-0.5 text-xs text-text-secondary">
          {r.category.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      key: "type",
      header: "Jenis",
      render: (r) => (
        <StatusBadge
          status={r.type}
          label={
            r.type === "PEMASUKAN"
              ? "Pemasukan"
              : r.type === "PENGELUARAN"
                ? "Pengeluaran"
                : "Transfer"
          }
          tone={
            r.type === "PEMASUKAN"
              ? "success"
              : r.type === "PENGELUARAN"
                ? "danger"
                : "info"
          }
        />
      ),
    },
    {
      key: "amount",
      header: "Nominal",
      align: "right",
      sortable: true,
      sortValue: (r) => r.amount,
      render: (r) => (
        <span
          className={`font-semibold tabular-nums ${
            r.type === "PEMASUKAN"
              ? "text-status-success"
              : r.type === "PENGELUARAN"
                ? "text-status-danger"
                : "text-action-primary"
          }`}
        >
          {r.type === "PEMASUKAN" ? "+" : r.type === "PENGELUARAN" ? "-" : ""}
          {formatRupiah(r.amount)}
        </span>
      ),
    },
  ];

  const unpaidBillsCount = bills.filter((b) => b.status !== "LUNAS").length;
  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);

  return (
    <AppShell role="ADMIN_KEUANGAN">
      <PageTransition className="min-w-0 max-w-full space-y-5">
        {/* Figma Header with Dark Icon Badge */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-dark text-white">
              <Receipt className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-text-primary">
                Transaksi Keuangan & Akun Kas
              </h1>
              <p className="text-sm text-text-secondary">
                Kelola arus masuk keluar, rekening kas dan bank, transfer internal, serta pembayaran tagihan.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setTransferModalOpen(true)}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Transfer Antar Akun
            </Button>
            <Button variant="primary" size="sm" onClick={() => setTxModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Tambah Transaksi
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

        {/* Top Summary */}
        <div className="grid gap-4 sm:grid-cols-3">
          <KpiCard
            label="Total Saldo Seluruh Akun"
            value={totalBalance}
            formatter={formatRupiah}
            emphasis="primary"
            helper={`${accounts.length} akun kas & bank`}
          />
          <KpiCard
            label="Total Pemasukan (Filter Aktif)"
            value={summary.totalIn}
            formatter={formatRupiah}
            delta={{ text: `${summary.count} mutasi ditampilkan`, tone: "neutral" }}
          />
          <KpiCard
            label="Total Pengeluaran (Filter Aktif)"
            value={summary.totalOut}
            formatter={formatRupiah}
            delta={{
              text: `Selisih bersih ${formatRupiah(summary.net)}`,
              tone: summary.net >= 0 ? "positive" : "negative",
            }}
          />
        </div>

        {/* Navigation Tabs */}
        <div className="w-full max-w-full overflow-x-auto">
          <Tabs
            layoutId="transaksi-tabs"
            activeId={activeTab}
            onChange={setActiveTab}
            items={[
              { id: "transactions", label: "Transaksi Keuangan", count: transactions.length },
              { id: "accounts", label: "Akun Kas & Bank", count: accounts.length },
              { id: "bills", label: "Tagihan & Pembayaran", count: unpaidBillsCount },
              { id: "opening", label: "Saldo Awal" },
            ]}
          />
        </div>

        {/* TAB 1: TRANSACTIONS */}
        {activeTab === "transactions" && (
          <div className="min-w-0 max-w-full space-y-4">
            <div className="flex min-w-0 max-w-full flex-col gap-3 rounded-lg border border-border bg-surface p-3.5 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kode transaksi, keterangan, atau referensi..."
                  className="h-10 w-full min-w-0 rounded-md border border-border-input bg-surface pl-9 pr-3 text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  aria-label="Filter jenis transaksi"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="h-10 max-w-full rounded-md border border-border-input bg-surface px-3 text-sm text-text-primary"
                >
                  <option value="ALL">Semua Jenis</option>
                  <option value="PEMASUKAN">Pemasukan</option>
                  <option value="PENGELUARAN">Pengeluaran</option>
                  <option value="TRANSFER">Transfer</option>
                </select>
                <select
                  aria-label="Filter akun kas atau bank"
                  value={accountFilter}
                  onChange={(e) => setAccountFilter(e.target.value)}
                  className="h-10 max-w-full rounded-md border border-border-input bg-surface px-3 text-sm text-text-primary"
                >
                  <option value="ALL">Semua Akun</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loading ? (
              <div className="rounded-lg border border-border bg-surface py-12 text-center text-xs text-text-secondary">
                Memuat daftar transaksi...
              </div>
            ) : (
              <DataTable
                data={transactions}
                columns={txColumns}
                keyExtractor={(r) => r.id}
                onRowClick={(row) => setSelectedTx(row)}
                emptyTitle="Belum ada transaksi sesuai filter"
                emptyDescription="Ubah kata kunci pencarian atau catat transaksi baru."
              />
            )}
          </div>
        )}

        {/* TAB 2: ACCOUNTS */}
        {activeTab === "accounts" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-text-secondary">
                Daftar tempat penyimpanan kas tunai, rekening bank, dan e-wallet operasional Interiyours.
              </p>
              <Button variant="secondary" size="sm" onClick={() => setAccountModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Tambah Akun
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {accounts.map((acc) => (
                <AnimatedCard key={acc.id} className="min-w-0 max-w-full p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs text-text-secondary">
                        {acc.code}
                      </span>
                      <h3 className="mt-0.5 text-sm font-semibold text-text-primary">
                        {acc.name}
                      </h3>
                    </div>
                    <StatusBadge
                      status={acc.accountType}
                      label={acc.accountType}
                      tone={acc.accountType === "BANK" ? "info" : "accent"}
                    />
                  </div>
                  <div className="mt-4 text-2xl font-semibold text-text-primary tabular-nums">
                    {formatRupiah(acc.balance)}
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-border/80 pt-2.5 text-xs text-text-secondary">
                    <span className="flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5" />
                      {acc.bankName ?? "Kas Internal"}
                    </span>
                    <span className="font-mono">{acc.accountNumber ?? "-"}</span>
                  </div>
                </AnimatedCard>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: BILLS */}
        {activeTab === "bills" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-text-secondary">
                Pantau tagihan bahan baku dan utilitas, atau ajukan Pembayaran Khusus (DP Pemasok) ke Owner.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => setSpecialPayModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Ajukan Pembayaran Khusus (DP)
                </Button>
                <Button variant="primary" size="sm" onClick={() => setBillModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Tagihan
                </Button>
              </div>
            </div>
            <div className="min-w-0 max-w-full overflow-hidden rounded-lg border border-border bg-surface shadow-card">
              <div className="w-full max-w-full overflow-x-auto">
                <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-subtle/55 text-xs text-text-secondary">
                  <tr>
                    <th className="px-4 py-3 font-medium">Kode & Vendor</th>
                    <th className="px-4 py-3 font-medium">Kategori</th>
                    <th className="px-4 py-3 font-medium">Jatuh Tempo</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Nominal</th>
                    <th className="px-4 py-3 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {bills.map((b) => {
                    const remaining = Math.max(0, b.amount - (b.paidAmount ?? 0));
                    return (
                      <tr key={b.id} className="hover:bg-canvas/60">
                        <td className="px-4 py-3">
                          <div className="font-medium text-text-primary">{b.vendorName}</div>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-text-secondary">
                            <span>{b.billCode}</span>
                            {b.purchaseOrder?.poCode && (
                              <span className="rounded-sm bg-subtle px-1.5 py-0.5 text-text-primary">
                                PO: {b.purchaseOrder.poCode}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-text-secondary">
                          {b.category.replace(/_/g, " ")}
                        </td>
                        <td className="px-4 py-3 text-xs text-text-secondary">
                          {formatDate(b.dueDate)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={b.status} showDot />
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <div className="font-semibold text-text-primary">
                            {formatRupiah(b.amount)}
                          </div>
                          {b.paidAmount > 0 && b.status !== "LUNAS" && (
                            <div className="text-xs text-text-secondary">
                              Terbayar {formatRupiah(b.paidAmount)} / Sisa {formatRupiah(remaining)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {b.status !== "LUNAS" ? (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => {
                                setPayBillTarget(b);
                                setPayAmountInput(String(remaining));
                              }}
                            >
                              Bayar
                            </Button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-status-success">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Lunas
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </div>

            {/* Pengajuan Pembayaran Khusus (DP Pemasok) */}
            {specialPayments.length > 0 && (
              <AnimatedCard className="min-w-0 max-w-full overflow-hidden p-5 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-text-primary">
                    Pengajuan Pembayaran Khusus (Persetujuan Owner)
                  </h3>
                  <p className="text-xs text-text-secondary">
                    Daftar pengajuan DP pemasok atau pembayaran di luar tagihan PO reguler.
                  </p>
                </div>
                <div className="w-full max-w-full overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-xs text-text-secondary">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Kode & Judul</th>
                        <th className="py-2 px-3 font-medium">Vendor</th>
                        <th className="py-2 px-3 font-medium">Status</th>
                        <th className="py-2 pl-3 text-right font-medium">Nominal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {specialPayments.map((sp) => (
                        <tr key={sp.id}>
                          <td className="py-2.5 pr-3">
                            <div className="font-medium text-text-primary">{sp.title}</div>
                            <div className="font-mono text-xs text-text-secondary">{sp.code}</div>
                          </td>
                          <td className="py-2.5 px-3 text-xs text-text-secondary">{sp.vendorName}</td>
                          <td className="py-2.5 px-3">
                            <StatusBadge
                              status={
                                sp.status === "DISETUJUI"
                                  ? "DISETUJUI"
                                  : sp.status === "DITOLAK"
                                    ? "DITOLAK"
                                    : "PENGAJUAN"
                              }
                              label={sp.status}
                            />
                          </td>
                          <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">
                            {formatRupiah(sp.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AnimatedCard>
            )}
          </div>
        )}

        {/* TAB 4: OPENING BALANCE */}
        {activeTab === "opening" && (
          <AnimatedCard className="min-w-0 max-w-full p-5">
            <div className="flex items-start gap-3">
              <SlidersHorizontal className="mt-0.5 h-4 w-4 text-action-primary" />
              <div>
                <h2 className="text-sm font-semibold text-text-primary">
                  Penyesuaian Saldo Awal Akun
                </h2>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Sesuaikan saldo awal masing-masing akun kas atau bank. Selisih perubahan otomatis dicatat sebagai mutasi penyesuaian.
                </p>
              </div>
            </div>

            <div className="mt-4 divide-y divide-border/80">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="text-sm font-medium text-text-primary">{acc.name}</div>
                    <div className="text-xs text-text-secondary">
                      Saldo saat ini: {formatRupiah(acc.balance)} ({acc.code})
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={openingBalances[acc.id] ?? String(acc.balance)}
                      onChange={(e) =>
                        setOpeningBalances((prev) => ({
                          ...prev,
                          [acc.id]: e.target.value,
                        }))
                      }
                      className="h-10 w-full max-w-full rounded-md border border-border-input bg-surface px-3 text-right text-base sm:text-sm tabular-nums text-text-primary sm:w-44"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={submitting}
                      onClick={() => void handleSaveOpeningBalance(acc.id)}
                    >
                      Simpan
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </AnimatedCard>
        )}

        {/* DETAIL DRAWER */}
        <SlideDrawer
          open={Boolean(selectedTx)}
          onClose={() => setSelectedTx(null)}
          ariaLabel="Detail transaksi keuangan"
        >
          {selectedTx && (
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <div>
                  <div className="font-mono text-xs text-text-secondary">
                    {selectedTx.txCode}
                  </div>
                  <h3 className="text-base font-semibold text-text-primary">
                    Detail Transaksi
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="rounded-sm p-1 text-text-secondary hover:bg-subtle"
                  aria-label="Tutup panel detail"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
                <div className="rounded-md border border-border bg-canvas/70 p-4">
                  <div className="text-xs text-text-secondary">Nominal Transaksi</div>
                  <div
                    className={`mt-1 text-2xl font-semibold tabular-nums ${
                      selectedTx.type === "PEMASUKAN"
                        ? "text-status-success"
                        : selectedTx.type === "PENGELUARAN"
                          ? "text-status-danger"
                          : "text-action-primary"
                    }`}
                  >
                    {selectedTx.type === "PEMASUKAN"
                      ? "+"
                      : selectedTx.type === "PENGELUARAN"
                        ? "-"
                        : ""}
                    {formatRupiah(selectedTx.amount)}
                  </div>
                  <div className="mt-2">
                    <StatusBadge status={selectedTx.type} />
                  </div>
                </div>

                <dl className="space-y-3 text-xs">
                  <div className="flex justify-between gap-2 border-b border-border/60 pb-2">
                    <dt className="text-text-secondary">Tanggal & Waktu</dt>
                    <dd className="font-medium text-text-primary">
                      {formatDateTime(selectedTx.txDate)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-border/60 pb-2">
                    <dt className="text-text-secondary">Akun Kas / Bank</dt>
                    <dd className="font-medium text-text-primary">
                      {selectedTx.account.name}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-border/60 pb-2">
                    <dt className="text-text-secondary">Kategori</dt>
                    <dd className="font-medium text-text-primary">
                      {selectedTx.category.replace(/_/g, " ")}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-border/60 pb-2">
                    <dt className="text-text-secondary">Referensi</dt>
                    <dd className="font-mono text-text-primary">
                      {selectedTx.referenceCode ?? "-"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-border/60 pb-2">
                    <dt className="text-text-secondary">Dicatat Oleh</dt>
                    <dd className="font-medium text-text-primary">
                      {selectedTx.createdBy?.name ?? "Admin Keuangan"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-secondary">Keterangan</dt>
                    <dd className="mt-1 rounded-md border border-border bg-canvas/50 p-3 text-text-primary">
                      {selectedTx.description}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="border-t border-border px-5 py-3">
                <Button variant="secondary" className="w-full" onClick={() => setSelectedTx(null)}>
                  Tutup
                </Button>
              </div>
            </div>
          )}
        </SlideDrawer>

        {/* MODAL: TAMBAH TRANSAKSI */}
        <Modal
          open={txModalOpen}
          onClose={() => setTxModalOpen(false)}
          title="Catat Pemasukan atau Pengeluaran"
          description="Saldo akun yang dipilih akan diperbarui otomatis setelah transaksi disimpan."
        >
          <form onSubmit={handleCreateTx} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Jenis Transaksi"
                value={txForm.type}
                onChange={(e) =>
                  setTxForm((p) => ({
                    ...p,
                    type: e.target.value as "PEMASUKAN" | "PENGELUARAN",
                  }))
                }
              >
                <option value="PEMASUKAN">Pemasukan</option>
                <option value="PENGELUARAN">Pengeluaran</option>
              </Select>
              <Select
                label="Akun Kas / Bank"
                value={txForm.accountId}
                onChange={(e) => setTxForm((p) => ({ ...p, accountId: e.target.value }))}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatRupiah(a.balance)})
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Kategori"
                value={txForm.category}
                onChange={(e) => setTxForm((p) => ({ ...p, category: e.target.value }))}
              >
                {CATEGORIES.filter((c) => c !== "TRANSFER" && c !== "SALDO_AWAL").map((c) => (
                  <option key={c} value={c}>
                    {c.replace(/_/g, " ")}
                  </option>
                ))}
              </Select>
              <Input
                label="Tanggal Transaksi"
                type="date"
                value={txForm.txDate}
                onChange={(e) => setTxForm((p) => ({ ...p, txDate: e.target.value }))}
                required
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Nominal (Rp)"
                type="number"
                min={1}
                placeholder="Contoh: 1500000"
                value={txForm.amount}
                onChange={(e) => setTxForm((p) => ({ ...p, amount: e.target.value }))}
                required
              />
              <Input
                label="Nomor Referensi (Opsional)"
                placeholder="PO / Invoice / Resi"
                value={txForm.referenceCode}
                onChange={(e) => setTxForm((p) => ({ ...p, referenceCode: e.target.value }))}
              />
            </div>
            <Textarea
              label="Keterangan Transaksi"
              placeholder="Tuliskan rincian pemasukan atau pengeluaran..."
              value={txForm.description}
              onChange={(e) => setTxForm((p) => ({ ...p, description: e.target.value }))}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setTxModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={submitting}>
                <Receipt className="h-3.5 w-3.5" />
                Simpan Transaksi
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: TRANSFER ANTAR AKUN */}
        <Modal
          open={transferModalOpen}
          onClose={() => setTransferModalOpen(false)}
          title="Transfer Antar Akun Kas & Bank"
          description="Pindahkan dana antar rekening atau pengisian kas kecil workshop."
        >
          <form onSubmit={handleTransfer} className="space-y-3.5">
            <Select
              label="Dari Akun Sumber"
              value={transferForm.fromAccountId}
              onChange={(e) =>
                setTransferForm((p) => ({ ...p, fromAccountId: e.target.value }))
              }
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatRupiah(a.balance)})
                </option>
              ))}
            </Select>
            <Select
              label="Ke Akun Tujuan"
              value={transferForm.toAccountId}
              onChange={(e) =>
                setTransferForm((p) => ({ ...p, toAccountId: e.target.value }))
              }
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatRupiah(a.balance)})
                </option>
              ))}
            </Select>
            <Input
              label="Nominal Transfer (Rp)"
              type="number"
              min={1}
              placeholder="Contoh: 2000000"
              value={transferForm.amount}
              onChange={(e) => setTransferForm((p) => ({ ...p, amount: e.target.value }))}
              required
            />
            <Input
              label="Catatan (Opsional)"
              placeholder="Contoh: Isi ulang kas kecil mingguan"
              value={transferForm.notes}
              onChange={(e) => setTransferForm((p) => ({ ...p, notes: e.target.value }))}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setTransferModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={submitting}>
                Proses Transfer
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: TAMBAH AKUN */}
        <Modal
          open={accountModalOpen}
          onClose={() => setAccountModalOpen(false)}
          title="Tambah Akun Kas atau Bank"
        >
          <form onSubmit={handleCreateAccount} className="space-y-3.5">
            <Input
              label="Nama Akun"
              placeholder="Contoh: BRI Operasional atau Saldo Shopee"
              value={newAccForm.name}
              onChange={(e) => setNewAccForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Tipe Akun"
                value={newAccForm.accountType}
                onChange={(e) => setNewAccForm((p) => ({ ...p, accountType: e.target.value }))}
              >
                <option value="BANK">Bank</option>
                <option value="KAS">Kas Tunai</option>
                <option value="EWALLET">E-Wallet / Marketplace</option>
              </Select>
              <Input
                label="Saldo Awal (Rp)"
                type="number"
                min={0}
                value={newAccForm.balance}
                onChange={(e) => setNewAccForm((p) => ({ ...p, balance: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Nama Bank / Penyedia"
                placeholder="BCA / BRI / Shopee"
                value={newAccForm.bankName}
                onChange={(e) => setNewAccForm((p) => ({ ...p, bankName: e.target.value }))}
              />
              <Input
                label="Nomor Rekening"
                placeholder="Opsional"
                value={newAccForm.accountNumber}
                onChange={(e) => setNewAccForm((p) => ({ ...p, accountNumber: e.target.value }))}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setAccountModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={submitting}>
                Simpan Akun
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: TAMBAH TAGIHAN */}
        <Modal
          open={billModalOpen}
          onClose={() => setBillModalOpen(false)}
          title="Tambah Tagihan Baru"
        >
          <form onSubmit={handleCreateBill} className="space-y-3.5">
            <Input
              label="Nama Pemasok / Vendor"
              placeholder="Contoh: CV Kayu Makmur"
              value={billForm.vendorName}
              onChange={(e) => setBillForm((p) => ({ ...p, vendorName: e.target.value }))}
              required
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Kategori"
                value={billForm.category}
                onChange={(e) => setBillForm((p) => ({ ...p, category: e.target.value }))}
              >
                <option value="BAHAN_BAKU">Bahan Baku</option>
                <option value="LISTRIK">Listrik & Utilitas</option>
                <option value="PACKAGING">Bahan Packing</option>
                <option value="OPERASIONAL">Operasional</option>
              </Select>
              <Input
                label="Jatuh Tempo"
                type="date"
                value={billForm.dueDate}
                onChange={(e) => setBillForm((p) => ({ ...p, dueDate: e.target.value }))}
                required
              />
            </div>
            <Input
              label="Nominal Tagihan (Rp)"
              type="number"
              min={1}
              value={billForm.amount}
              onChange={(e) => setBillForm((p) => ({ ...p, amount: e.target.value }))}
              required
            />
            <Textarea
              label="Catatan"
              placeholder="Nomor PO atau keterangan tagihan..."
              value={billForm.notes}
              onChange={(e) => setBillForm((p) => ({ ...p, notes: e.target.value }))}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setBillModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={submitting}>
                Simpan Tagihan
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: AJUKAN PEMBAYARAN KHUSUS (DP PEMASOK) */}
        <Modal
          open={specialPayModalOpen}
          onClose={() => setSpecialPayModalOpen(false)}
          title="Ajukan Pembayaran Khusus (DP Pemasok)"
          description="Pengajuan akan masuk ke antrean Persetujuan Owner dan otomatis membuat tagihan setelah disetujui."
        >
          <form onSubmit={handleCreateSpecialPayment} className="space-y-3.5">
            <Input
              label="Judul Pembayaran"
              placeholder="Contoh: DP Pemasok MDF Hijau 6mm Batch Januari"
              value={specialPayForm.title}
              onChange={(e) => setSpecialPayForm((p) => ({ ...p, title: e.target.value }))}
              required
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Nama Pemasok / Vendor"
                placeholder="Contoh: CV Kayu Makmur"
                value={specialPayForm.vendorName}
                onChange={(e) => setSpecialPayForm((p) => ({ ...p, vendorName: e.target.value }))}
                required
              />
              <Input
                label="Nominal Pengajuan (Rp)"
                type="number"
                min={10000}
                placeholder="Contoh: 1500000"
                value={specialPayForm.amount}
                onChange={(e) => setSpecialPayForm((p) => ({ ...p, amount: e.target.value }))}
                required
              />
            </div>
            <Textarea
              label="Alasan / Catatan untuk Owner"
              placeholder="Tuliskan urgensi dan syarat pembayaran DP..."
              value={specialPayForm.notes}
              onChange={(e) => setSpecialPayForm((p) => ({ ...p, notes: e.target.value }))}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setSpecialPayModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={submitting}>
                Kirim ke Owner
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: BAYAR TAGIHAN */}
        <Modal
          open={Boolean(payBillTarget)}
          onClose={() => setPayBillTarget(null)}
          title="Pembayaran Tagihan"
          description={
            payBillTarget
              ? `${payBillTarget.vendorName} (${payBillTarget.billCode}${payBillTarget.purchaseOrder?.poCode ? ` / ${payBillTarget.purchaseOrder.poCode}` : ""})`
              : undefined
          }
          footer={
            <>
              <Button variant="secondary" onClick={() => setPayBillTarget(null)}>
                Batal
              </Button>
              <Button loading={submitting} onClick={() => void handlePayBill()}>
                Proses Pembayaran
              </Button>
            </>
          }
        >
          {payBillTarget && (
            <div className="space-y-4">
              <div className="rounded-md border border-border bg-canvas/70 p-3.5">
                <div className="flex justify-between text-xs text-text-secondary">
                  <span>Total Tagihan: {formatRupiah(payBillTarget.amount)}</span>
                  <span>Sudah Dibayar: {formatRupiah(payBillTarget.paidAmount ?? 0)}</span>
                </div>
                <div className="mt-1 text-xl font-semibold text-text-primary tabular-nums">
                  Sisa: {formatRupiah(Math.max(0, payBillTarget.amount - (payBillTarget.paidAmount ?? 0)))}
                </div>
              </div>
              <Input
                label="Nominal Dibayarkan Sekarang (Rp)"
                type="number"
                min={1}
                max={Math.max(1, payBillTarget.amount - (payBillTarget.paidAmount ?? 0))}
                value={payAmountInput}
                onChange={(e) => setPayAmountInput(e.target.value)}
                helperText="Isi sesuai sisa tagihan untuk pelunasan penuh, atau sebagian untuk cicilan."
              />
              <Select
                label="Bayar Menggunakan Akun"
                value={payAccountId}
                onChange={(e) => setPayAccountId(e.target.value)}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatRupiah(a.balance)})
                  </option>
                ))}
              </Select>
            </div>
          )}
        </Modal>
      </PageTransition>
    </AppShell>
  );
}
