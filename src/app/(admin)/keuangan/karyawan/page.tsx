"use client";

import * as React from "react";
import {
  UserPlus,
  CalendarCheck,
  Clock,
  ChevronLeft,
  ChevronRight,
  Wallet,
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
import { formatDate, formatRupiah } from "@/lib/utils";

type AttStatusType =
  | "HADIR"
  | "TERLAMBAT"
  | "IZIN"
  | "IZIN_MENDESAK"
  | "SAKIT"
  | "CUTI"
  | "LIBUR_TERJADWAL"
  | "ALPA";

interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  status: AttStatusType;
  overtimeMinutes: number;
  notes: string | null;
  employee?: {
    id: string;
    empCode: string;
    name: string;
    division: string;
    position: string;
  };
}

interface KasbonRecord {
  id: string;
  employeeId: string;
  amount: number;
  paidAmount: number;
  status: string;
  reason: string | null;
  createdAt: string;
  employee?: {
    id: string;
    empCode: string;
    name: string;
    division: string;
    position: string;
  };
}

interface EmployeeRow {
  id: string;
  empCode: string;
  name: string;
  division: string;
  position: string;
  employeeType: "TETAP" | "BORONGAN" | "HARIAN";
  baseSalary: number;
  dailyRate: number;
  isActive: boolean;
  joinedAt: string;
  attendances: AttendanceRecord[];
  kasbons?: KasbonRecord[];
}

interface EmployeesResponse {
  month: string;
  employees: EmployeeRow[];
  attendances: AttendanceRecord[];
  kasbons: KasbonRecord[];
  summary: {
    totalEmployees: number;
    activeCount: number;
    divisionCounts: { LINI_1: number; LINI_2: number; PACKING: number; ADMIN: number };
    attendanceSummary: {
      HADIR: number;
      TERLAMBAT: number;
      IZIN: number;
      SAKIT: number;
      CUTI: number;
      LIBUR_TERJADWAL: number;
      ALPA: number;
      totalOvertimeMinutes: number;
    };
    kasbonSummary: {
      activeCount: number;
      totalOutstanding: number;
    };
  };
}

const STATUS_CELL_COLOR: Record<AttStatusType, string> = {
  HADIR: "bg-[#E2F3EC] text-[#155339] border-[#B6DFCE]",
  TERLAMBAT: "bg-[#FBF0DF] text-[#784812] border-[#E7C99E]",
  IZIN: "bg-[#E3F0F2] text-[#1D4B53] border-[#BAD6DB]",
  IZIN_MENDESAK: "bg-[#E3F0F2] text-[#1D4B53] border-[#BAD6DB]",
  SAKIT: "bg-subtle text-text-secondary border-border",
  CUTI: "bg-[#E3F0F2] text-[#1D4B53] border-[#BAD6DB]",
  LIBUR_TERJADWAL: "bg-subtle text-text-secondary border-border",
  ALPA: "bg-[#FCE8E7] text-[#8B2320] border-[#EBBAB7]",
};

const STATUS_SHORT: Record<AttStatusType, string> = {
  HADIR: "H",
  TERLAMBAT: "T",
  IZIN: "I",
  IZIN_MENDESAK: "IM",
  SAKIT: "S",
  CUTI: "C",
  LIBUR_TERJADWAL: "L",
  ALPA: "A",
};

export default function KaryawanAbsensiPage() {
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = React.useState("employees");
  const [month, setMonth] = React.useState("2026-12");
  const [divisionFilter, setDivisionFilter] = React.useState("ALL");
  const [data, setData] = React.useState<EmployeesResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [feedback, setFeedback] = React.useState<{ tone: "success" | "error"; text: string } | null>(null);

  // Detail Drawer
  const [selectedEmp, setSelectedEmp] = React.useState<EmployeeRow | null>(null);

  // Modals
  const [empModalOpen, setEmpModalOpen] = React.useState(false);
  const [attModalOpen, setAttModalOpen] = React.useState(false);
  const [kasbonModalOpen, setKasbonModalOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const [kasbonForm, setKasbonForm] = React.useState({
    employeeId: "",
    amount: "",
    reason: "",
  });

  const [empForm, setEmpForm] = React.useState({
    name: "",
    division: "LINI_1",
    position: "",
    employeeType: "BORONGAN" as "TETAP" | "BORONGAN" | "HARIAN",
    baseSalary: "0",
    dailyRate: "0",
  });

  const [attForm, setAttForm] = React.useState({
    employeeId: "",
    date: "2026-12-21",
    status: "HADIR" as AttendanceRecord["status"],
    overtimeMinutes: "0",
    notes: "",
  });

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ month });
      if (divisionFilter !== "ALL") params.set("division", divisionFilter);
      const res = await fetch(`/api/keuangan/employees?${params.toString()}`);
      const json = (await res.json()) as EmployeesResponse & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat data karyawan.");
      setData(json);
      if (json.employees.length > 0) {
        setAttForm((prev) => ({
          ...prev,
          employeeId: prev.employeeId || json.employees[0].id,
        }));
        setKasbonForm((prev) => ({
          ...prev,
          employeeId: prev.employeeId || json.employees[0].id,
        }));
      }
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "Gagal memuat data.",
      });
    } finally {
      setLoading(false);
    }
  }, [month, divisionFilter]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const shiftMonth = (delta: number) => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(Date.UTC(y, (m || 12) - 1 + delta, 1));
    const next = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    setMonth(next);
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Tambahkan karyawan baru?", description: "Data karyawan baru akan disimpan ke sistem SDM & Penggajian.", confirmLabel: "Ya, Tambahkan" });
    if (!ok) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_employee",
          ...empForm,
          baseSalary: Number(empForm.baseSalary),
          dailyRate: Number(empForm.dailyRate),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menambah karyawan.");
      setEmpModalOpen(false);
      setEmpForm({
        name: "",
        division: "LINI_1",
        position: "",
        employeeType: "BORONGAN",
        baseSalary: "0",
        dailyRate: "0",
      });
      setFeedback({ tone: "success", text: "Data karyawan baru berhasil ditambahkan." });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal menyimpan." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateKasbon = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Catat kasbon karyawan?", description: "Pinjaman kasbon akan dicatat dan mempengaruhi perhitungan gaji.", confirmLabel: "Ya, Catat", tone: "warning" });
    if (!ok) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_kasbon",
          employeeId: kasbonForm.employeeId,
          amount: Number(kasbonForm.amount),
          reason: kasbonForm.reason,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencatat kasbon.");
      setKasbonModalOpen(false);
      setKasbonForm((p) => ({ ...p, amount: "", reason: "" }));
      setFeedback({ tone: "success", text: "Kasbon karyawan berhasil dicatat." });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal menyimpan kasbon." });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayKasbon = async (kasbon: KasbonRecord) => {
    const ok = await confirm({ title: "Tandai kasbon dibayar?", description: "Pembayaran kasbon karyawan akan diperbarui.", confirmLabel: "Ya, Konfirmasi" });
    if (!ok) return;

    const remaining = Math.max(0, kasbon.amount - kasbon.paidAmount);
    if (remaining <= 0) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pay_kasbon",
          kasbonId: kasbon.id,
          payAmount: remaining,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal melunasi kasbon.");
      setFeedback({ tone: "success", text: "Pelunasan kasbon karyawan berhasil dicatat." });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal memperbarui kasbon." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Simpan absensi karyawan?", description: "Status kehadiran tanggal yang dipilih akan diperbarui.", confirmLabel: "Ya, Simpan" });
    if (!ok) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/keuangan/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "record_attendance",
          ...attForm,
          overtimeMinutes: Number(attForm.overtimeMinutes),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menyimpan absensi.");
      setAttModalOpen(false);
      setFeedback({ tone: "success", text: "Catatan kehadiran berhasil diperbarui." });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "error", text: err instanceof Error ? err.message : "Gagal menyimpan." });
    } finally {
      setSubmitting(false);
    }
  };

  const openAttendanceCell = (emp: EmployeeRow, day: number) => {
    const dateStr = `${month}-${String(day).padStart(2, "0")}`;
    const existing = emp.attendances.find((a) => a.date.slice(0, 10) === dateStr);
    setAttForm({
      employeeId: emp.id,
      date: dateStr,
      status: existing?.status ?? "HADIR",
      overtimeMinutes: String(existing?.overtimeMinutes ?? 0),
      notes: existing?.notes ?? "",
    });
    setAttModalOpen(true);
  };

  const daysInMonth = React.useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const total = new Date(Date.UTC(y || 2026, m || 12, 0)).getUTCDate();
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }, [month]);

  const empColumns: ColumnDef<EmployeeRow>[] = [
    {
      key: "name",
      header: "Karyawan",
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => (
        <div>
          <div className="font-medium text-text-primary">{r.name}</div>
          <div className="font-mono text-xs text-text-secondary">{r.empCode}</div>
        </div>
      ),
    },
    {
      key: "division",
      header: "Departemen & Jabatan",
      render: (r) => (
        <div>
          <div className="text-xs font-medium text-text-primary">
            {r.division.replace(/_/g, " ")}
          </div>
          <div className="text-xs text-text-secondary">{r.position}</div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Skema Upah",
      render: (r) => (
        <StatusBadge
          status={r.employeeType}
          label={
            r.employeeType === "BORONGAN"
              ? "Borongan"
              : r.employeeType === "TETAP"
                ? "Gaji Tetap"
                : "Harian"
          }
          tone={r.employeeType === "BORONGAN" ? "accent" : "info"}
        />
      ),
    },
    {
      key: "salary",
      header: "Gaji Pokok / Tarif",
      align: "right",
      render: (r) => (
        <span className="tabular-nums text-xs font-medium text-text-primary">
          {r.employeeType === "BORONGAN"
            ? "Per pcs lolos QC"
            : formatRupiah(r.baseSalary)}
        </span>
      ),
    },
    {
      key: "attendance",
      header: `Hadir (${month})`,
      align: "center",
      render: (r) => {
        const hadirCount = r.attendances.filter(
          (a) => a.status === "HADIR" || a.status === "TERLAMBAT"
        ).length;
        return (
          <span className="font-mono text-xs font-semibold text-text-primary tabular-nums">
            {hadirCount} hari
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusBadge
          status={r.isActive ? "AKTIF" : "NONAKTIF"}
          label={r.isActive ? "Aktif" : "Nonaktif"}
          tone={r.isActive ? "success" : "neutral"}
          showDot
        />
      ),
    },
  ];

  const historyColumns: ColumnDef<AttendanceRecord>[] = [
    {
      key: "date",
      header: "Tanggal",
      sortable: true,
      sortValue: (r) => r.date,
      render: (r) => <span className="text-xs font-medium">{formatDate(r.date)}</span>,
    },
    {
      key: "employee",
      header: "Karyawan",
      render: (r) => (
        <div>
          <div className="text-sm font-medium text-text-primary">
            {r.employee?.name ?? "-"}
          </div>
          <div className="text-xs text-text-secondary">
            {r.employee?.empCode} / {r.employee?.division.replace("_", " ")}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Kehadiran",
      render: (r) => <StatusBadge status={r.status} showDot />,
    },
    {
      key: "overtime",
      header: "Lembur",
      align: "right",
      render: (r) => (
        <span className="text-xs tabular-nums text-text-secondary">
          {r.overtimeMinutes > 0 ? `${r.overtimeMinutes} menit` : "-"}
        </span>
      ),
    },
    {
      key: "notes",
      header: "Catatan",
      render: (r) => (
        <span className="text-xs text-text-secondary">{r.notes ?? "-"}</span>
      ),
    },
  ];

  const summary = data?.summary;

  return (
    <AppShell role="ADMIN_KEUANGAN">
      <PageTransition className="min-w-0 max-w-full space-y-5">
        {/* Figma Header with Dark Icon Badge */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-dark text-white">
              <CalendarCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-text-primary">
                Karyawan & Absensi
              </h1>
              <p className="text-sm text-text-secondary">
                Kelola data personel Lini 1, Lini 2, Packing, kasbon, serta kalender kehadiran harian.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setAttModalOpen(true)}>
              <CalendarCheck className="h-3.5 w-3.5" />
              Catat Absensi
            </Button>
            <Button variant="primary" size="sm" onClick={() => setEmpModalOpen(true)}>
              <UserPlus className="h-3.5 w-3.5" />
              Tambah Karyawan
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

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Total Karyawan Aktif"
            value={summary?.activeCount ?? 0}
            emphasis="primary"
            helper={`Lini 1: ${summary?.divisionCounts.LINI_1 ?? 0}, Lini 2: ${summary?.divisionCounts.LINI_2 ?? 0}, Packing: ${summary?.divisionCounts.PACKING ?? 0}`}
          />
          <KpiCard
            label={`Catatan Hadir (${month})`}
            value={summary?.attendanceSummary.HADIR ?? 0}
            helper={`${summary?.attendanceSummary.TERLAMBAT ?? 0} terlambat`}
          />
          <KpiCard
            label="Izin / Sakit / Alpa"
            value={
              (summary?.attendanceSummary.IZIN ?? 0) +
              (summary?.attendanceSummary.SAKIT ?? 0) +
              (summary?.attendanceSummary.ALPA ?? 0)
            }
            helper={`Alpa: ${summary?.attendanceSummary.ALPA ?? 0}`}
          />
          <KpiCard
            label="Total Lembur Tercatat"
            value={`${Math.round((summary?.attendanceSummary.totalOvertimeMinutes ?? 0) / 60)} jam`}
            icon={<Clock className="h-4 w-4 text-action-accent" />}
            helper={`${summary?.attendanceSummary.totalOvertimeMinutes ?? 0} menit pada ${month}`}
          />
        </div>

        {/* Controls row */}
        <div className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3">
          <div className="max-w-full overflow-x-auto">
            <Tabs
              layoutId="karyawan-tabs"
              activeId={activeTab}
              onChange={setActiveTab}
              items={[
                { id: "employees", label: "Daftar Karyawan", count: data?.employees.length ?? 0 },
                { id: "calendar", label: "Kalender Absensi" },
                { id: "history", label: "Riwayat Absensi", count: data?.attendances.length ?? 0 },
                { id: "kasbon", label: "Kasbon & Lembur", count: data?.summary.kasbonSummary.activeCount ?? 0 },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter departemen"
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value)}
              className="h-10 max-w-full rounded-md border border-border-input bg-surface px-3 text-sm text-text-primary"
            >
              <option value="ALL">Semua Departemen</option>
              <option value="LINI_1">Lini 1</option>
              <option value="LINI_2">Lini 2</option>
              <option value="PACKING">Packing</option>
              <option value="OPERASIONAL">Operasional</option>
              <option value="KEUANGAN">Keuangan</option>
            </select>

            <div className="inline-flex h-10 items-center rounded-md border border-border-input bg-surface">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="p-2 text-text-secondary hover:bg-subtle"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-2.5 font-mono text-xs font-medium text-text-primary">
                {month}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Bulan berikutnya"
                className="p-2 text-text-secondary hover:bg-subtle"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* TAB 1: DAFTAR KARYAWAN */}
        {activeTab === "employees" && (
          loading ? (
            <div className="rounded-lg border border-border bg-surface py-12 text-center text-xs text-text-secondary">
              Memuat data karyawan...
            </div>
          ) : (
            <DataTable
              data={data?.employees ?? []}
              columns={empColumns}
              keyExtractor={(r) => r.id}
              onRowClick={(r) => setSelectedEmp(r)}
              emptyTitle="Belum ada karyawan pada departemen ini"
              emptyDescription="Tambahkan karyawan baru atau ubah filter departemen."
            />
          )
        )}

        {/* TAB 2: KALENDER ABSENSI INTERAKTIF */}
        {activeTab === "calendar" && (
          <AnimatedCard className="min-w-0 max-w-full overflow-hidden p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="text-text-secondary">
                Klik sel tanggal pada baris karyawan untuk mencatat atau mengoreksi kehadiran.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {(["HADIR", "TERLAMBAT", "IZIN", "IZIN_MENDESAK", "SAKIT", "CUTI", "LIBUR_TERJADWAL", "ALPA"] as const).map((st) => (
                  <span
                    key={st}
                    className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium ${STATUS_CELL_COLOR[st]}`}
                  >
                    {STATUS_SHORT[st]}: {st.replace(/_/g, " ")}
                  </span>
                ))}
              </div>
            </div>

            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-subtle/50">
                    <th className="sticky left-0 z-10 min-w-[130px] sm:min-w-[170px] bg-subtle/90 px-3 py-2 text-left font-medium text-text-secondary">
                      Karyawan
                    </th>
                    {daysInMonth.map((day) => (
                      <th
                        key={day}
                        className="min-w-[32px] px-1 py-2 text-center font-mono text-xs font-medium text-text-secondary"
                      >
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {(data?.employees ?? []).map((emp) => {
                    const attByDay = new Map<number, AttendanceRecord>();
                    for (const a of emp.attendances) {
                      const d = Number(a.date.slice(8, 10));
                      attByDay.set(d, a);
                    }
                    return (
                      <tr key={emp.id} className="hover:bg-canvas/50">
                        <td className="sticky left-0 z-10 bg-surface px-3 py-2">
                          <div className="text-sm font-medium text-text-primary">{emp.name}</div>
                          <div className="text-xs text-text-secondary">
                            {emp.division.replace("_", " ")}
                          </div>
                        </td>
                        {daysInMonth.map((day) => {
                          const rec = attByDay.get(day);
                          return (
                            <td key={day} className="p-0.5 text-center">
                              <button
                                type="button"
                                onClick={() => openAttendanceCell(emp, day)}
                                title={`${emp.name} (${month}-${String(day).padStart(2, "0")})`}
                                className={`h-7 w-7 rounded-sm border text-xs font-semibold transition-colors ${
                                  rec
                                    ? STATUS_CELL_COLOR[rec.status]
                                    : "border-transparent bg-canvas/50 text-text-muted hover:border-border-input hover:bg-subtle"
                                }`}
                              >
                                {rec ? STATUS_SHORT[rec.status] : "."}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </AnimatedCard>
        )}

        {/* TAB 3: RIWAYAT ABSENSI */}
        {activeTab === "history" && (
          <DataTable
            data={data?.attendances ?? []}
            columns={historyColumns}
            keyExtractor={(r) => r.id}
            emptyTitle="Belum ada riwayat absensi pada periode ini"
            emptyDescription="Catat kehadiran melalui tombol Catat Absensi atau langsung pada tab Kalender."
          />
        )}

        {/* TAB 4: KASBON & LEMBUR */}
        {activeTab === "kasbon" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">
                  Daftar Kasbon Karyawan & Rekap Lembur ({month})
                </h2>
                <p className="text-xs text-text-secondary">
                  Total sisa kasbon aktif:{" "}
                  <span className="font-semibold text-text-primary">
                    {formatRupiah(summary?.kasbonSummary.totalOutstanding ?? 0)}
                  </span>
                </p>
              </div>
              <Button variant="primary" size="sm" onClick={() => setKasbonModalOpen(true)}>
                <Wallet className="h-3.5 w-3.5" />
                Catat Kasbon
              </Button>
            </div>

            <AnimatedCard className="min-w-0 max-w-full overflow-hidden p-5">
              {!data?.kasbons.length ? (
                <p className="py-6 text-center text-sm text-text-secondary">
                  Belum ada catatan kasbon karyawan. Klik Catat Kasbon untuk menambah pinjaman karyawan.
                </p>
              ) : (
                <div className="w-full max-w-full overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-xs text-text-secondary">
                      <tr>
                        <th className="py-2.5 pr-3 font-medium">Karyawan</th>
                        <th className="py-2.5 px-3 font-medium">Keperluan</th>
                        <th className="py-2.5 px-3 text-right font-medium">Nominal</th>
                        <th className="py-2.5 px-3 text-right font-medium">Sisa</th>
                        <th className="py-2.5 px-3 font-medium">Status</th>
                        <th className="py-2.5 pl-3 text-right font-medium">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {data.kasbons.map((k) => {
                        const rem = Math.max(0, k.amount - k.paidAmount);
                        return (
                          <tr key={k.id}>
                            <td className="py-2.5 pr-3">
                              <div className="font-medium text-text-primary">
                                {k.employee?.name ?? "-"}
                              </div>
                              <div className="font-mono text-xs text-text-secondary">
                                {k.employee?.empCode} / {formatDate(k.createdAt)}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-xs text-text-secondary">
                              {k.reason ?? "-"}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums">
                              {formatRupiah(k.amount)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                              {formatRupiah(rem)}
                            </td>
                            <td className="py-2.5 px-3">
                              <StatusBadge
                                status={k.status === "LUNAS" ? "LUNAS" : "BELUM_BAYAR"}
                                label={k.status === "LUNAS" ? "Lunas" : "Aktif"}
                                tone={k.status === "LUNAS" ? "success" : "warning"}
                              />
                            </td>
                            <td className="py-2.5 pl-3 text-right">
                              {k.status !== "LUNAS" && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  loading={submitting}
                                  onClick={() => void handlePayKasbon(k)}
                                >
                                  Tandai Lunas
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </AnimatedCard>
          </div>
        )}

        {/* DETAIL DRAWER KARYAWAN */}
        <SlideDrawer
          open={Boolean(selectedEmp)}
          onClose={() => setSelectedEmp(null)}
          ariaLabel="Detail karyawan"
        >
          {selectedEmp && (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between border-b border-border px-5 py-4">
                <div>
                  <span className="font-mono text-xs text-text-secondary">
                    {selectedEmp.empCode}
                  </span>
                  <h3 className="text-base font-semibold text-text-primary">
                    {selectedEmp.name}
                  </h3>
                  <p className="text-xs text-text-secondary">{selectedEmp.position}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEmp(null)}
                  className="rounded-sm p-1 text-text-secondary hover:bg-subtle"
                  aria-label="Tutup panel karyawan"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
                <dl className="space-y-2.5">
                  <div className="flex justify-between border-b border-border/60 pb-2">
                    <dt className="text-text-secondary">Departemen</dt>
                    <dd className="font-medium text-text-primary">
                      {selectedEmp.division.replace("_", " ")}
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-border/60 pb-2">
                    <dt className="text-text-secondary">Skema Upah</dt>
                    <dd className="font-medium text-text-primary">
                      {selectedEmp.employeeType}
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-border/60 pb-2">
                    <dt className="text-text-secondary">Gaji Pokok</dt>
                    <dd className="font-semibold tabular-nums text-text-primary">
                      {selectedEmp.baseSalary > 0
                        ? formatRupiah(selectedEmp.baseSalary)
                        : "Borongan QC"}
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-border/60 pb-2">
                    <dt className="text-text-secondary">Tanggal Bergabung</dt>
                    <dd className="font-medium text-text-primary">
                      {formatDate(selectedEmp.joinedAt)}
                    </dd>
                  </div>
                </dl>

                <div>
                  <div className="mb-2 font-semibold text-text-primary">
                    Absensi Bulan {month} ({selectedEmp.attendances.length})
                  </div>
                  {selectedEmp.attendances.length === 0 ? (
                    <p className="rounded-md border border-dashed border-border p-3 text-text-secondary">
                      Belum ada catatan kehadiran pada bulan ini.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedEmp.attendances.map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between rounded-md border border-border bg-canvas/50 px-3 py-2"
                        >
                          <div>
                            <div className="font-medium text-text-primary">
                              {formatDate(a.date)}
                            </div>
                            {a.notes && (
                              <div className="text-xs text-text-secondary">
                                {a.notes}
                              </div>
                            )}
                          </div>
                          <StatusBadge status={a.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="border-t border-border px-5 py-3">
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={() => {
                    setAttForm((p) => ({ ...p, employeeId: selectedEmp.id }));
                    setSelectedEmp(null);
                    setAttModalOpen(true);
                  }}
                >
                  Catat Absensi Karyawan Ini
                </Button>
              </div>
            </div>
          )}
        </SlideDrawer>

        {/* MODAL: TAMBAH KARYAWAN */}
        <Modal
          open={empModalOpen}
          onClose={() => setEmpModalOpen(false)}
          title="Tambah Karyawan Baru"
        >
          <form onSubmit={handleCreateEmployee} className="space-y-3.5">
            <Input
              label="Nama Lengkap"
              placeholder="Contoh: Hendra Wijaya"
              value={empForm.name}
              onChange={(e) => setEmpForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Departemen / Lini"
                value={empForm.division}
                onChange={(e) => setEmpForm((p) => ({ ...p, division: e.target.value }))}
              >
                <option value="LINI_1">Lini 1 (Komponen)</option>
                <option value="LINI_2">Lini 2 (Perakitan & QC)</option>
                <option value="PACKING">Packing & Pengiriman</option>
                <option value="OPERASIONAL">Admin Operasional</option>
                <option value="KEUANGAN">Admin Keuangan</option>
              </Select>
              <Select
                label="Skema Pengupahan"
                value={empForm.employeeType}
                onChange={(e) =>
                  setEmpForm((p) => ({
                    ...p,
                    employeeType: e.target.value as "TETAP" | "BORONGAN" | "HARIAN",
                  }))
                }
              >
                <option value="BORONGAN">Borongan (Lini 1)</option>
                <option value="TETAP">Gaji Tetap</option>
                <option value="HARIAN">Harian</option>
              </Select>
            </div>
            <Input
              label="Jabatan"
              placeholder="Contoh: Operator 3 (Amplas & Lem)"
              value={empForm.position}
              onChange={(e) => setEmpForm((p) => ({ ...p, position: e.target.value }))}
              required
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Gaji Pokok Bulanan (Rp)"
                type="number"
                min={0}
                value={empForm.baseSalary}
                onChange={(e) => setEmpForm((p) => ({ ...p, baseSalary: e.target.value }))}
              />
              <Input
                label="Tarif Harian (Rp)"
                type="number"
                min={0}
                value={empForm.dailyRate}
                onChange={(e) => setEmpForm((p) => ({ ...p, dailyRate: e.target.value }))}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setEmpModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={submitting}>
                Simpan Karyawan
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: CATAT ABSENSI */}
        <Modal
          open={attModalOpen}
          onClose={() => setAttModalOpen(false)}
          title="Catat atau Koreksi Absensi"
        >
          <form onSubmit={handleRecordAttendance} className="space-y-3.5">
            <Select
              label="Karyawan"
              value={attForm.employeeId}
              onChange={(e) => setAttForm((p) => ({ ...p, employeeId: e.target.value }))}
            >
              {(data?.employees ?? []).map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.empCode} - {emp.name} ({emp.division.replace("_", " ")})
                </option>
              ))}
            </Select>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Tanggal"
                type="date"
                value={attForm.date}
                onChange={(e) => setAttForm((p) => ({ ...p, date: e.target.value }))}
                required
              />
              <Select
                label="Status Kehadiran"
                value={attForm.status}
                onChange={(e) =>
                  setAttForm((p) => ({
                    ...p,
                    status: e.target.value as AttendanceRecord["status"],
                  }))
                }
              >
                <option value="HADIR">Hadir</option>
                <option value="TERLAMBAT">Terlambat</option>
                <option value="IZIN">Izin (Jatah 2 hari berbayar)</option>
                <option value="IZIN_MENDESAK">Izin Mendesak</option>
                <option value="SAKIT">Sakit</option>
                <option value="CUTI">Cuti</option>
                <option value="LIBUR_TERJADWAL">Libur Terjadwal</option>
                <option value="ALPA">Alpa (Potong Harian)</option>
              </Select>
            </div>
            <Input
              label="Durasi Lembur (Menit)"
              type="number"
              min={0}
              value={attForm.overtimeMinutes}
              onChange={(e) =>
                setAttForm((p) => ({ ...p, overtimeMinutes: e.target.value }))
              }
            />
            <Textarea
              label="Catatan Koreksi (Opsional)"
              placeholder="Contoh: Lembur finishing batch cermin bulat"
              value={attForm.notes}
              onChange={(e) => setAttForm((p) => ({ ...p, notes: e.target.value }))}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setAttModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={submitting}>
                Simpan Absensi
              </Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: CATAT KASBON */}
        <Modal
          open={kasbonModalOpen}
          onClose={() => setKasbonModalOpen(false)}
          title="Catat Kasbon Karyawan"
          description="Kasbon aktif akan ditampilkan pada slip penggajian karyawan terkait."
        >
          <form onSubmit={handleCreateKasbon} className="space-y-3.5">
            <Select
              label="Karyawan"
              value={kasbonForm.employeeId}
              onChange={(e) => setKasbonForm((p) => ({ ...p, employeeId: e.target.value }))}
            >
              {(data?.employees ?? []).map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.empCode} - {emp.name} ({emp.division.replace("_", " ")})
                </option>
              ))}
            </Select>
            <Input
              label="Nominal Kasbon (Rp)"
              type="number"
              min={10000}
              placeholder="Contoh: 300000"
              value={kasbonForm.amount}
              onChange={(e) => setKasbonForm((p) => ({ ...p, amount: e.target.value }))}
              required
            />
            <Textarea
              label="Keperluan / Catatan"
              placeholder="Contoh: Kebutuhan mendadak keluarga, potong gaji minggu depan"
              value={kasbonForm.reason}
              onChange={(e) => setKasbonForm((p) => ({ ...p, reason: e.target.value }))}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setKasbonModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={submitting}>
                Simpan Kasbon
              </Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </AppShell>
  );
}
