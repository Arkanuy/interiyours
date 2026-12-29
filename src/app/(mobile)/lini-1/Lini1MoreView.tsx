"use client";

import * as React from "react";
import {
  ArrowLeft,
  ChevronRight,
  Users,
  Package,
  PackageCheck,
  FileText,
  History,
  Archive,
  Bell,
  CheckCheck,
} from "lucide-react";
import { Button, Input, Select, Textarea, StatusBadge, EmptyState,
  useConfirm,
} from "@/components/ui";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import type {
  Lini1Payload,
  EmployeeItem,
  ProductRef,
  PoL1Row,
  ActivityLogRow,
} from "./types";

type MoreSection =
  | null
  | "absensi"
  | "produk"
  | "po"
  | "persediaan"
  | "aktivitas"
  | "arsip"
  | "notifikasi";

interface Lini1MoreViewProps {
  data: Lini1Payload;
  busyId: string | null;
  onRefresh: () => Promise<void>;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
  onAttendance: (employeeId: string, status: string) => Promise<void>;
}

export function Lini1MoreView({
  data,
  busyId,
  onRefresh,
  onNotice,
  onError,
  onAttendance,
}: Lini1MoreViewProps) {
  const confirm = useConfirm();
  const [section, setSection] = React.useState<MoreSection>(null);

  // Drill-down sub-states
  const [selectedEmp, setSelectedEmp] = React.useState<EmployeeItem | null>(null);
  const [showAttHistory, setShowAttHistory] = React.useState(false);

  const [selectedProduct, setSelectedProduct] = React.useState<ProductRef | null>(null);

  const [selectedPo, setSelectedPo] = React.useState<PoL1Row | null>(null);
  const [showPoForm, setShowPoForm] = React.useState(false);
  const [poGoodQty, setPoGoodQty] = React.useState("0");
  const [poDamagedQty, setPoDamagedQty] = React.useState("0");
  const [poNotes, setPoNotes] = React.useState("");

  const [showInvForm, setShowInvForm] = React.useState(false);
  const [invMatId, setInvMatId] = React.useState(data.materials[0]?.id ?? "");
  const [invStock, setInvStock] = React.useState("");
  const [invNotes, setInvNotes] = React.useState("");

  const [selectedActivity, setSelectedActivity] = React.useState<ActivityLogRow | null>(null);
  const [notifFilter, setNotifFilter] = React.useState<"ALL" | "UNREAD">("ALL");
  const [submitting, setSubmitting] = React.useState(false);

  const unreadCount = data.notifications.filter((n) => !n.isRead).length;

  const resetSection = () => {
    setSection(null);
    setSelectedEmp(null);
    setShowAttHistory(false);
    setSelectedProduct(null);
    setSelectedPo(null);
    setShowPoForm(false);
    setShowInvForm(false);
    setSelectedActivity(null);
  };

  const handleReceivePo = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Konfirmasi penerimaan PO?", description: "Stok bahan baku akan ditambah sesuai barang baik.", confirmLabel: "Ya, Konfirmasi", tone: "warning" });
    if (!ok) return;

    if (!selectedPo) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "receive_po",
          poId: selectedPo.id,
          receivedGoodQty: Number(poGoodQty),
          receivedDamagedQty: Number(poDamagedQty),
          damageNotes: poNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menerima PO.");
      setShowPoForm(false);
      setSelectedPo(null);
      onNotice("Penerimaan PO bahan baku Lini 1 berhasil disimpan.");
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal menerima PO.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitInv = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Kirim laporan stok fisik?", description: "Laporan LS-L1 akan dikirim untuk verifikasi Admin Operasional.", confirmLabel: "Ya, Kirim" });
    if (!ok) return;

    if (!invMatId || invStock === "") return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/produksi/lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_inventory_report",
          materialId: invMatId,
          stock: Number(invStock),
          notes: invNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengirim laporan persediaan.");
      setShowInvForm(false);
      setInvStock("");
      setInvNotes("");
      onNotice("Laporan Persediaan Fisik (LS-L1) dikirim ke Admin Operasional.");
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal mengirim laporan persediaan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkRead = async (notificationId?: string) => {
    try {
      await fetch("/api/produksi/lini-1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_notification_read", notificationId }),
      });
      await onRefresh();
    } catch {
      onError("Gagal memperbarui notifikasi.");
    }
  };

  // ==================== ROOT MENU LAINNYA (FIGMA LIST WITH CHEVRONS) ====================
  if (!section) {
    const items: {
      id: Exclude<MoreSection, null>;
      title: string;
      desc: string;
      badge?: string;
      icon: React.ComponentType<{ className?: string }>;
    }[] = [
      {
        id: "absensi",
        title: "Absensi",
        desc: `Kehadiran tim Lini 1 (${data.kpis.presentCount}/${data.kpis.totalEmployees} hadir)`,
        icon: Users,
      },
      {
        id: "produk",
        title: "Produk Lini 1",
        desc: `Daftar ${data.products.length} produk & standar komponen poin`,
        icon: Package,
      },
      {
        id: "po",
        title: "Penerimaan PO",
        desc: `${data.purchaseOrders.length} PO bahan baku & pemeriksaan barang masuk`,
        icon: PackageCheck,
      },
      {
        id: "persediaan",
        title: "Laporan Persediaan",
        desc: `Pemeriksaan stok fisik (LS-L1) · ${data.inventoryReports.length} laporan`,
        icon: FileText,
      },
      {
        id: "aktivitas",
        title: "Riwayat Aktivitas",
        desc: `Log pencatatan produksi, QC & stok (${data.activityLogs.length})`,
        icon: History,
      },
      {
        id: "arsip",
        title: "Ringkasan & Arsip",
        desc: `Ringkasan harian & arsip ${data.stps.length} dokumen STP`,
        icon: Archive,
      },
      {
        id: "notifikasi",
        title: "Notifikasi",
        desc: "Pemberitahuan STP baru, QC & pengadaan",
        badge: unreadCount > 0 ? `${unreadCount} baru` : undefined,
        icon: Bell,
      },
    ];

    return (
      <section className="rounded-xl border border-border bg-surface shadow-card overflow-hidden">
        <div className="border-b border-border px-4 py-3.5">
          <h2 className="text-sm font-semibold text-text-primary">Menu Lainnya · Lini 1</h2>
          <p className="text-xs text-text-secondary">
            Pilih modul operasional Lini 1 untuk membuka detail.
          </p>
        </div>
        <div className="divide-y divide-border">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-canvas transition-colors"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-brand-dark">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-text-primary">{item.title}</p>
                    <p className="truncate text-xs text-text-secondary">{item.desc}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {item.badge && <StatusBadge status="PENGAJUAN" label={item.badge} />}
                  <ChevronRight className="h-4 w-4 text-text-secondary" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  const BackHeader = ({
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

  // ==================== 1. ABSENSI ====================
  if (section === "absensi") {
    const hadirCount = data.employees.filter(
      (e) => e.todayAttendance?.status === "HADIR"
    ).length;
    const telatCount = data.employees.filter(
      (e) => e.todayAttendance?.status === "TERLAMBAT"
    ).length;
    const izinCount = data.employees.filter(
      (e) => e.todayAttendance?.status === "IZIN" || e.todayAttendance?.status === "SAKIT"
    ).length;
    const belumCount = data.employees.filter((e) => !e.todayAttendance).length;

    if (showAttHistory) {
      return (
        <div>
          <BackHeader
            title="Riwayat Absensi Lini 1"
            onBack={() => setShowAttHistory(false)}
          />
          <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
            {data.attendanceHistory.length > 0 ? (
              data.attendanceHistory.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-2 px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-text-primary">{h.employee.name}</p>
                    <p className="text-text-secondary">
                      {formatDate(h.date)} · {h.employee.position}
                    </p>
                  </div>
                  <StatusBadge status={h.status} showDot />
                </div>
              ))
            ) : (
              <div className="p-4">
                <EmptyState
                  title="Belum ada riwayat absensi"
                  description="Catat kehadiran harian untuk melihat riwayat 14 hari terakhir."
                />
              </div>
            )}
          </div>
        </div>
      );
    }

    if (selectedEmp) {
      const empLogs = data.attendanceHistory.filter(
        (h) => h.employee.empCode === selectedEmp.empCode
      );
      return (
        <div className="space-y-4">
          <BackHeader
            title="Detail Absensi Anggota"
            onBack={() => setSelectedEmp(null)}
          />
          <div className="rounded-xl border border-border bg-surface p-4 shadow-card space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-text-primary">{selectedEmp.name}</p>
                <p className="text-xs text-text-secondary">
                  {selectedEmp.position} · {selectedEmp.empCode}
                </p>
              </div>
              <StatusBadge
                status={selectedEmp.todayAttendance?.status ?? "PENDING"}
                label={selectedEmp.todayAttendance?.status ? undefined : "Belum Absen"}
                showDot
              />
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(["HADIR", "TERLAMBAT", "IZIN", "SAKIT"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  disabled={busyId === selectedEmp.id}
                  onClick={() => void onAttendance(selectedEmp.id, st)}
                  className={cn(
                    "min-h-[40px] rounded-md border text-xs font-medium",
                    selectedEmp.todayAttendance?.status === st
                      ? "border-action-primary bg-action-primary text-white font-semibold"
                      : "border-border-input bg-canvas text-text-primary hover:bg-subtle"
                  )}
                >
                  {st === "TERLAMBAT" ? "Telat" : st[0] + st.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-card">
            <p className="text-xs font-semibold text-text-primary mb-2">
              Riwayat Kehadiran ({empLogs.length})
            </p>
            <div className="divide-y divide-border">
              {empLogs.map((l) => (
                <div key={l.id} className="flex items-center justify-between py-2 text-xs">
                  <span className="text-text-secondary">{formatDate(l.date)}</span>
                  <StatusBadge status={l.status} />
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <BackHeader
          title="Absensi Harian Lini 1"
          onBack={resetSection}
          right={
            <Button size="sm" variant="secondary" onClick={() => setShowAttHistory(true)}>
              Riwayat
            </Button>
          }
        />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl border border-border bg-surface p-3 text-center">
            <p className="text-xs text-text-secondary">Hadir</p>
            <p className="mt-1 text-lg font-semibold text-status-success">{hadirCount}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3 text-center">
            <p className="text-xs text-text-secondary">Terlambat</p>
            <p className="mt-1 text-lg font-semibold text-action-accent">{telatCount}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3 text-center">
            <p className="text-xs text-text-secondary">Izin / Sakit</p>
            <p className="mt-1 text-lg font-semibold text-action-primary">{izinCount}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3 text-center">
            <p className="text-xs text-text-secondary">Belum Absen</p>
            <p className="mt-1 text-lg font-semibold text-text-primary">{belumCount}</p>
          </div>
        </div>

        <div className="space-y-2.5">
          {data.employees.map((emp) => (
            <div
              key={emp.id}
              className="rounded-xl border border-border bg-surface p-4 shadow-card"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedEmp(emp)}
                  className="min-w-0 text-left hover:underline"
                >
                  <p className="text-sm font-semibold text-text-primary">{emp.name}</p>
                  <p className="text-xs text-text-secondary">
                    {emp.position} · {emp.empCode}
                  </p>
                </button>
                <StatusBadge
                  status={emp.todayAttendance?.status ?? "PENDING"}
                  label={emp.todayAttendance?.status ? undefined : "Belum Absen"}
                  showDot
                />
              </div>
              <div className="mt-3 grid grid-cols-4 gap-1.5">
                {(["HADIR", "TERLAMBAT", "IZIN", "SAKIT"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busyId === emp.id}
                    onClick={() => void onAttendance(emp.id, st)}
                    className={cn(
                      "min-h-[40px] rounded-md border text-xs font-medium",
                      emp.todayAttendance?.status === st
                        ? "border-action-primary bg-action-primary text-white font-semibold"
                        : "border-border-input bg-canvas text-text-primary hover:bg-subtle"
                    )}
                  >
                    {st === "TERLAMBAT" ? "Telat" : st[0] + st.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== 2. PRODUK LINI 1 ====================
  if (section === "produk") {
    if (selectedProduct) {
      return (
        <div className="space-y-4">
          <BackHeader title="Detail Produk Lini 1" onBack={() => setSelectedProduct(null)} />
          <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3">
            <div>
              <p className="font-mono text-xs font-semibold text-brand-dark">
                {selectedProduct.sku}
              </p>
              <h3 className="text-base font-semibold text-text-primary">
                {selectedProduct.name}
              </h3>
              <p className="text-xs text-text-secondary">
                {selectedProduct.category} · {selectedProduct.type}
                {selectedProduct.size ? ` · ${selectedProduct.size}` : ""}
                {selectedProduct.color ? ` · ${selectedProduct.color}` : ""}
              </p>
            </div>
            <div className="border-t border-border pt-3">
              <p className="text-xs font-semibold text-text-primary mb-2">
                Komponen BOM & Standar Poin Lini 1
              </p>
              {selectedProduct.bomItems.length > 0 ? (
                <div className="divide-y divide-border">
                  {selectedProduct.bomItems.map((b, i) => (
                    <div key={i} className="flex items-center justify-between py-2 text-xs">
                      <div>
                        <p className="font-medium text-text-primary">{b.componentName}</p>
                        <p className="font-mono text-text-secondary">
                          {b.componentSku} · Tahap {b.stage}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-action-primary">
                        {b.pointsRequired} pt
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-text-secondary">Belum ada komponen BOM terdaftar.</p>
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <BackHeader title="Daftar Produk Lini 1" onBack={resetSection} />
        <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
          {data.products.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProduct(p)}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-canvas"
            >
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-brand-dark">{p.sku}</p>
                <p className="truncate text-sm font-medium text-text-primary">{p.name}</p>
                <p className="text-xs text-text-secondary">
                  {p.category} · {p.bomItems.length} komponen Lini 1
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-text-secondary" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ==================== 3. PENERIMAAN PO ====================
  if (section === "po") {
    if (selectedPo && showPoForm) {
      return (
        <div className="space-y-4">
          <BackHeader
            title="Form Penerimaan Barang PO"
            onBack={() => setShowPoForm(false)}
          />
          <form
            onSubmit={handleReceivePo}
            className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3"
          >
            <p className="font-mono text-xs font-semibold text-brand-dark">
              {selectedPo.poCode} · {selectedPo.procurement?.material.name ?? selectedPo.supplierName}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Jumlah Baik"
                type="number"
                min={0}
                step="0.5"
                value={poGoodQty}
                onChange={(e) => setPoGoodQty(e.target.value)}
                required
              />
              <Input
                label="Jumlah Rusak"
                type="number"
                min={0}
                step="0.5"
                value={poDamagedQty}
                onChange={(e) => setPoDamagedQty(e.target.value)}
              />
            </div>
            <Textarea
              label="Catatan Pemeriksaan Barang"
              placeholder="Contoh: Lembar MDF lengkap dan kering"
              value={poNotes}
              onChange={(e) => setPoNotes(e.target.value)}
            />
            <Button type="submit" className="w-full min-h-[44px]" loading={submitting}>
              Konfirmasi Penerimaan Barang
            </Button>
          </form>
        </div>
      );
    }

    if (selectedPo) {
      return (
        <div className="space-y-4">
          <BackHeader title="Detail Purchase Order" onBack={() => setSelectedPo(null)} />
          <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-sm font-semibold text-brand-dark">
                  {selectedPo.poCode}
                </p>
                <p className="text-xs text-text-secondary">{selectedPo.supplierName}</p>
              </div>
              <StatusBadge status={selectedPo.status} showDot />
            </div>
            <p className="text-sm font-medium text-text-primary">
              {selectedPo.procurement?.material.name ?? "Bahan Baku Lini 1"} (
              {selectedPo.procurement?.qtyRequested ?? 0}{" "}
              {selectedPo.procurement?.material.unit ?? "unit"})
            </p>
            {selectedPo.receivedDate && (
              <p className="text-xs text-text-secondary">
                Diterima pada {formatDate(selectedPo.receivedDate)} · Baik:{" "}
                {selectedPo.receivedGoodQty ?? selectedPo.procurement?.qtyRequested ?? 0} · Rusak:{" "}
                {selectedPo.receivedDamagedQty ?? 0}
              </p>
            )}
            {selectedPo.status !== "SELESAI" && selectedPo.status !== "DIBATALKAN" && (
              <Button
                className="w-full min-h-[44px]"
                onClick={() => {
                  setPoGoodQty(String(selectedPo.procurement?.qtyRequested ?? 0));
                  setPoDamagedQty("0");
                  setPoNotes("");
                  setShowPoForm(true);
                }}
              >
                <PackageCheck className="h-4 w-4" />
                Isi Form Penerimaan Barang
              </Button>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <BackHeader title="Penerimaan PO Bahan Baku" onBack={resetSection} />
        {data.purchaseOrders.length > 0 ? (
          <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
            {data.purchaseOrders.map((po) => (
              <button
                key={po.id}
                type="button"
                onClick={() => setSelectedPo(po)}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-canvas"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-brand-dark">{po.poCode}</p>
                  <p className="truncate text-sm font-medium text-text-primary">
                    {po.procurement?.material.name ?? po.supplierName}
                  </p>
                  <p className="text-xs text-text-secondary">
                    {po.supplierName} · {po.procurement?.qtyRequested ?? 0}{" "}
                    {po.procurement?.material.unit ?? "unit"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge status={po.status} />
                  <ChevronRight className="h-4 w-4 text-text-secondary" />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Belum ada PO Lini 1"
            description="PO bahan baku yang diterbitkan Admin Operasional akan muncul di sini."
          />
        )}
      </div>
    );
  }

  // ==================== 4. LAPORAN PERSEDIAAN (LS-L1) ====================
  if (section === "persediaan") {
    if (showInvForm) {
      return (
        <div className="space-y-4">
          <BackHeader
            title="Form Pemeriksaan Fisik (LS-L1)"
            onBack={() => setShowInvForm(false)}
          />
          <form
            onSubmit={handleSubmitInv}
            className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3"
          >
            <Select
              label="Pilih Bahan Baku"
              value={invMatId}
              onChange={(e) => setInvMatId(e.target.value)}
              required
            >
              {data.materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.sku} — {m.name} (Sistem: {m.stock} {m.unit})
                </option>
              ))}
            </Select>
            <Input
              label="Stok Fisik Hasil Hitung"
              type="number"
              min={0}
              step="0.5"
              value={invStock}
              onChange={(e) => setInvStock(e.target.value)}
              required
            />
            <Textarea
              label="Catatan Selisih / Kondisi"
              placeholder="Contoh: Selisih potongan tepi MDF"
              value={invNotes}
              onChange={(e) => setInvNotes(e.target.value)}
            />
            <Button type="submit" className="w-full min-h-[44px]" loading={submitting}>
              Kirim Laporan LS-L1
            </Button>
          </form>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <BackHeader
          title="Laporan Persediaan (LS-L1)"
          onBack={resetSection}
          right={
            <Button size="sm" onClick={() => setShowInvForm(true)}>
              + Periksa Fisik
            </Button>
          }
        />
        {data.inventoryReports.length > 0 ? (
          <div className="space-y-3">
            {data.inventoryReports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-xl border border-border bg-surface p-4 shadow-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-brand-dark">
                    {rep.reportCode}
                  </span>
                  <StatusBadge status={rep.status} showDot />
                </div>
                <p className="mt-1.5 text-xs text-text-primary">{rep.notes}</p>
                <p className="mt-1 text-xs text-text-secondary">
                  {rep.reporterName} · {formatDateTime(rep.createdAt)}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Belum ada laporan persediaan"
            description="Tekan + Periksa Fisik untuk mengirim laporan stok fisik akhir hari kerja."
          />
        )}
      </div>
    );
  }

  // ==================== 5. RIWAYAT AKTIVITAS ====================
  if (section === "aktivitas") {
    if (selectedActivity) {
      return (
        <div className="space-y-4">
          <BackHeader title="Detail Aktivitas" onBack={() => setSelectedActivity(null)} />
          <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-2 text-xs">
            <p className="font-mono font-semibold text-brand-dark">
              {selectedActivity.targetCode ?? "LINI-1"}
            </p>
            <p className="text-sm font-semibold text-text-primary">{selectedActivity.action}</p>
            <p className="text-text-secondary">Pelaku: {selectedActivity.actorName}</p>
            <p className="text-text-secondary">
              Waktu: {formatDateTime(selectedActivity.createdAt)}
            </p>
            {selectedActivity.details && (
              <p className="rounded-lg bg-canvas p-3 text-text-primary">
                {selectedActivity.details}
              </p>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <BackHeader title="Riwayat Aktivitas Lini 1" onBack={resetSection} />
        <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
          {data.activityLogs.length > 0 ? (
            data.activityLogs.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelectedActivity(a)}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-canvas"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-text-primary">
                    {a.action} {a.targetCode ? `· ${a.targetCode}` : ""}
                  </p>
                  <p className="truncate text-xs text-text-secondary">
                    {a.actorName} · {formatDateTime(a.createdAt)}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-text-secondary" />
              </button>
            ))
          ) : (
            <div className="p-4">
              <EmptyState
                title="Belum ada aktivitas"
                description="Log aktivitas Lini 1 akan muncul di sini."
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== 6. RINGKASAN & ARSIP ====================
  if (section === "arsip") {
    return (
      <div className="space-y-4">
        <BackHeader title="Ringkasan Harian & Arsip STP" onBack={resetSection} />
        <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="text-sm font-semibold text-text-primary">
            Ringkasan Harian · {formatDate(new Date())}
          </h3>
          <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
            <div className="rounded-lg bg-canvas p-3">
              <p className="text-text-secondary">Hasil Hari Ini</p>
              <p className="mt-1 font-mono text-base font-semibold text-action-primary">
                {data.kpis.doneToday} pcs
              </p>
            </div>
            <div className="rounded-lg bg-canvas p-3">
              <p className="text-text-secondary">Lolos QC</p>
              <p className="mt-1 font-mono text-base font-semibold text-status-success">
                {data.kpis.qcLolosQty} pcs
              </p>
            </div>
            <div className="rounded-lg bg-canvas p-3">
              <p className="text-text-secondary">Rework</p>
              <p className="mt-1 font-mono text-base font-semibold text-action-accent">
                {data.kpis.totalDefect} pcs
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 shadow-card">
          <h3 className="text-sm font-semibold text-text-primary mb-2">Arsip Dokumen STP</h3>
          <div className="divide-y divide-border">
            {data.stps.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 py-3 text-xs">
                <div className="min-w-0">
                  <p className="font-mono font-semibold text-brand-dark">{s.stpCode}</p>
                  <p className="text-text-secondary">
                    {formatDate(s.weekStartDate)} – {formatDate(s.weekEndDate)} · {s.items.length}{" "}
                    item
                  </p>
                </div>
                <StatusBadge status={s.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ==================== 7. NOTIFIKASI ====================
  const visibleNotifs =
    notifFilter === "UNREAD"
      ? data.notifications.filter((n) => !n.isRead)
      : data.notifications;

  return (
    <div className="space-y-4">
      <BackHeader
        title="Notifikasi Lini 1"
        onBack={resetSection}
        right={
          unreadCount > 0 ? (
            <Button size="sm" variant="secondary" onClick={() => void handleMarkRead()}>
              <CheckCheck className="h-3.5 w-3.5" />
              Tandai Semua
            </Button>
          ) : null
        }
      />
      <div className="flex gap-2">
        {(
          [
            { id: "ALL", label: `Semua (${data.notifications.length})` },
            { id: "UNREAD", label: `Belum dibaca (${unreadCount})` },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setNotifFilter(f.id)}
            className={cn(
              "min-h-[38px] rounded-md border px-3 text-xs font-medium",
              notifFilter === f.id
                ? "border-brand-dark bg-brand-dark text-white"
                : "border-border-input bg-surface text-text-secondary"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
        {visibleNotifs.length > 0 ? (
          visibleNotifs.map((n) => (
            <div
              key={n.id}
              className={cn(
                "flex items-start justify-between gap-3 px-4 py-3.5 text-xs",
                !n.isRead && "bg-[#F4F9F9]"
              )}
            >
              <div className="min-w-0">
                <p className="font-semibold text-text-primary">{n.title}</p>
                <p className="mt-0.5 text-text-secondary">{n.body}</p>
                <p className="mt-1 text-text-muted">{formatDateTime(n.createdAt)}</p>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => void handleMarkRead(n.id)}
                  className="shrink-0 text-xs font-semibold text-action-primary hover:underline"
                >
                  Baca
                </button>
              )}
            </div>
          ))
        ) : (
          <div className="p-4">
            <EmptyState
              title="Tidak ada notifikasi"
              description="Semua pemberitahuan Lini 1 sudah terbaca."
            />
          </div>
        )}
      </div>
    </div>
  );
}
