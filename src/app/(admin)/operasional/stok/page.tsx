"use client";

import * as React from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  Layers,
  Plus,
  Search,
  Truck,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  DataTable,
  Input,
  KpiCard,
  Modal,
  PageTransition,
  Select,
  SlideDrawer,
  StatusBadge,
  Tabs,
  Textarea,
  type ColumnDef,
  useConfirm,
} from "@/components/ui";
import { formatDate, formatNumber, formatRupiah } from "@/lib/utils";
import { OpsPageHeader } from "../_components/OpsPageHeader";

interface MaterialRow {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  stock: number;
  minStock: number;
  pointsPerUnit: number;
  unitCost: number;
  supplierName: string | null;
  updatedAt: string;
  bomItems: Array<{
    id: string;
    componentSku: string;
    componentName: string;
    pointsRequired: number;
    product: { sku: string; name: string };
  }>;
  procurementRequests: Array<{
    id: string;
    requestCode: string;
    qtyRequested: number;
    status: string;
    createdAt: string;
  }>;
}

interface SemiFinishedRow {
  id: string;
  componentSku: string;
  componentName: string;
  operatorStage: number;
  stock: number;
  minStock: number;
  unitCost: number;
  updatedAt: string;
}

interface SupplierRow {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  category: string | null;
  isActive: boolean;
  _count: { purchaseOrders: number };
}

interface ProcurementRow {
  id: string;
  requestCode: string;
  materialId: string;
  qtyRequested: number;
  estimatedCost: number;
  urgency: string;
  reason: string | null;
  status: string;
  needsOwnerApproval: boolean;
  createdAt: string;
  material: { sku: string; name: string; unit: string; supplierName: string | null };
  requestedBy: { name: string } | null;
}

interface PurchaseOrderRow {
  id: string;
  poCode: string;
  supplierName: string;
  totalAmount: number;
  status: string;
  orderDate: string;
  expectedDate: string | null;
  receivedDate: string | null;
  receivedGoodQty: number;
  receivedDamagedQty: number;
  damageNotes: string | null;
  notes: string | null;
  procurement: {
    requestCode: string;
    qtyRequested: number;
    material: { name: string; unit: string };
  } | null;
  bill: { id: string; billCode: string; status: string; amount: number } | null;
}

const CATEGORY_LABELS: Record<string, string> = {
  ALL: "Semua Bahan",
  BAHAN_BAKU_L1: "Bahan Baku Lini 1",
  BAHAN_PENOLONG_L1: "Bahan Penolong L1",
  BAHAN_PERAKITAN_L2: "Perakitan Lini 2",
  BAHAN_PACKING: "Bahan Packing",
};

const STAGE_NAMES: Record<number, string> = {
  1: "Tahap 1 · Frame Jam",
  2: "Tahap 2 · Frame Cermin",
  3: "Tahap 3 · Amplas",
  4: "Tahap 4 · Cat",
};

export default function StokPengadaanPage() {
  const confirm = useConfirm();
  const [mainTab, setMainTab] = React.useState("stok");
  const [materials, setMaterials] = React.useState<MaterialRow[]>([]);
  const [semiFinished, setSemiFinished] = React.useState<SemiFinishedRow[]>([]);
  const [procurements, setProcurements] = React.useState<ProcurementRow[]>([]);
  const [purchaseOrders, setPurchaseOrders] = React.useState<PurchaseOrderRow[]>([]);
  const [suppliers, setSuppliers] = React.useState<SupplierRow[]>([]);
  const [summary, setSummary] = React.useState({
    totalMaterials: 0,
    totalSemiFinished: 0,
    totalSuppliers: 0,
    criticalCount: 0,
    lowCount: 0,
    totalInventoryValue: 0,
    activeAllocatedPoints: 0,
  });
  const [category, setCategory] = React.useState("ALL");
  const [q, setQ] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  // 4-Tab Material Detail Drawer
  const [selectedMatId, setSelectedMatId] = React.useState<string | null>(null);
  const [drawerTab, setDrawerTab] = React.useState("ringkasan");
  const [adjustStockVal, setAdjustStockVal] = React.useState("");
  const selectedMaterial = React.useMemo(
    () => materials.find((m) => m.id === selectedMatId) ?? null,
    [materials, selectedMatId]
  );

  // Modals: New Procurement, New PO, Goods Receipt (Full/Partial), New Supplier
  const [prOpen, setPrOpen] = React.useState(false);
  const [prMatId, setPrMatId] = React.useState("");
  const [prQty, setPrQty] = React.useState("10");
  const [prUrgency, setPrUrgency] = React.useState("NORMAL");
  const [prReason, setPrReason] = React.useState("");

  const [poOpen, setPoOpen] = React.useState(false);
  const [poProcId, setPoProcId] = React.useState("");
  const [poSupplierId, setPoSupplierId] = React.useState("");
  const [poSupplier, setPoSupplier] = React.useState("");
  const [poAmount, setPoAmount] = React.useState("");
  const [poNotes, setPoNotes] = React.useState("");

  const [grPo, setGrPo] = React.useState<PurchaseOrderRow | null>(null);
  const [grGoodQty, setGrGoodQty] = React.useState("");
  const [grDamagedQty, setGrDamagedQty] = React.useState("0");
  const [grPartialMode, setGrPartialMode] = React.useState(false);
  const [grDamageNotes, setGrDamageNotes] = React.useState("");

  const [supOpen, setSupOpen] = React.useState(false);
  const [supName, setSupName] = React.useState("");
  const [supPhone, setSupPhone] = React.useState("");
  const [supEmail, setSupEmail] = React.useState("");
  const [supAddress, setSupAddress] = React.useState("");
  const [supCategory, setSupCategory] = React.useState("MDF_KAYU");

  const [saving, setSaving] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ category, q });
      const res = await fetch(`/api/operasional/inventory?${params.toString()}`);
      const json = (await res.json()) as {
        materials: MaterialRow[];
        semiFinished: SemiFinishedRow[];
        procurements: ProcurementRow[];
        purchaseOrders: PurchaseOrderRow[];
        suppliers: SupplierRow[];
        summary: typeof summary;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat data persediaan.");
      setMaterials(json.materials);
      setSemiFinished(json.semiFinished ?? []);
      setProcurements(json.procurements);
      setPurchaseOrders(json.purchaseOrders);
      setSuppliers(json.suppliers ?? []);
      setSummary(json.summary);
      if (json.materials.length > 0 && !prMatId) {
        setPrMatId(json.materials[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [category, q, prMatId]);

  React.useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const tabParam = sp.get("tab");
      if (
        tabParam === "pengadaan" ||
        tabParam === "po" ||
        tabParam === "setengah-jadi" ||
        tabParam === "supplier"
      ) {
        setMainTab(tabParam);
      }
    }
  }, []);

  const handleAdjustStock = async () => {
    const ok = await confirm({ title: "Simpan penyesuaian stok?", description: "Stok fisik bahan akan langsung diperbarui.", confirmLabel: "Ya, Perbarui", tone: "warning" });
    if (!ok) return;

    if (!selectedMaterial) return;
    setSaving(true);
    try {
      const res = await fetch("/api/operasional/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust_stock",
          materialId: selectedMaterial.id,
          stock: Number(adjustStockVal),
        }),
      });
      if (!res.ok) throw new Error("Gagal memperbarui stok.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateProcurement = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Buat permintaan pengadaan?", description: "Pengajuan bahan baku akan dikirim ke antrean pengadaan.", confirmLabel: "Ya, Ajukan" });
    if (!ok) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_procurement",
          materialId: prMatId,
          qtyRequested: Number(prQty),
          urgency: prUrgency,
          reason: prReason,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal membuat pengajuan.");
      setPrOpen(false);
      setPrReason("");
      setMainTab("pengadaan");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateProcurement = async (id: string, status: string) => {
    const ok = await confirm({ title: "Perbarui status pengadaan?", description: `Status permintaan akan diubah menjadi ${status}.`, confirmLabel: "Ya, Perbarui", tone: status === "DITOLAK" ? "danger" : "warning" });
    if (!ok) return;

    setError(null);
    try {
      const res = await fetch("/api/operasional/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_procurement",
          procurementId: id,
          status,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal memperbarui pengajuan.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui pengajuan.");
    }
  };

  const openCreatePoFromPr = (pr?: ProcurementRow) => {
    if (pr) {
      setPoProcId(pr.id);
      setPoSupplierId("");
      setPoSupplier(pr.material.supplierName ?? "Supplier Bahan Studio");
      setPoAmount(String(pr.estimatedCost));
      setPoNotes(
        `PO untuk ${pr.requestCode} (${pr.material.name} ${pr.qtyRequested} ${pr.material.unit})`
      );
    } else {
      setPoProcId("");
      setPoSupplierId(suppliers[0]?.id ?? "");
      setPoSupplier(suppliers[0]?.name ?? "");
      setPoAmount("");
      setPoNotes("");
    }
    setPoOpen(true);
  };

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Terbitkan Purchase Order (PO)?", description: "PO baru akan dibuat untuk supplier yang dipilih.", confirmLabel: "Ya, Terbitkan PO" });
    if (!ok) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_po",
          procurementId: poProcId || undefined,
          supplierId: poSupplierId || undefined,
          supplierName: poSupplier,
          totalAmount: Number(poAmount),
          notes: poNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal membuat PO.");
      setPoOpen(false);
      setMainTab("po");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat PO.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Tambahkan supplier baru?", description: "Data supplier akan disimpan ke master supplier.", confirmLabel: "Ya, Simpan" });
    if (!ok) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_supplier",
          name: supName,
          phone: supPhone,
          email: supEmail,
          address: supAddress,
          category: supCategory,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menambah supplier.");
      setSupOpen(false);
      setSupName("");
      setSupPhone("");
      setSupEmail("");
      setSupAddress("");
      setMainTab("supplier");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan supplier.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSupplier = async (supplierId: string) => {
    const ok = await confirm({ title: "Ubah status aktif supplier?", description: "Status ketersediaan supplier akan diperbarui.", confirmLabel: "Ya, Ubah", tone: "warning" });
    if (!ok) return;

    try {
      await fetch("/api/operasional/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_supplier", supplierId }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status supplier.");
    }
  };

  const openGoodsReceiptModal = (po: PurchaseOrderRow) => {
    const ordered = po.procurement?.qtyRequested ?? 1;
    const remaining = Math.max(1, ordered - po.receivedGoodQty - po.receivedDamagedQty);
    setGrPo(po);
    setGrGoodQty(String(remaining));
    setGrDamagedQty("0");
    setGrPartialMode(false);
    setGrDamageNotes(po.damageNotes ?? "");
  };

  const handleConfirmGoodsReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Konfirmasi penerimaan barang (GR)?", description: "Stok akan ditambah sesuai jumlah barang baik dan tagihan otomatis dibuat/diperbarui.", confirmLabel: "Ya, Konfirmasi GR", tone: "warning" });
    if (!ok) return;

    if (!grPo) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/operasional/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_po",
          poId: grPo.id,
          status: grPartialMode ? "DITERIMA_SEBAGIAN" : "SELESAI",
          receivedGoodQty: Number(grGoodQty) || 0,
          receivedDamagedQty: Number(grDamagedQty) || 0,
          damageNotes: grDamageNotes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencatat penerimaan PO.");
      setNotice(
        `Penerimaan ${grPartialMode ? "parsial " : ""}${grPo.poCode} dicatat (+${grGoodQty} baik, ${grDamagedQty} rusak/retur). Tagihan Keuangan diperbarui otomatis.`
      );
      setGrPo(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menerima PO.");
    } finally {
      setSaving(false);
    }
  };

  const materialColumns: ColumnDef<MaterialRow>[] = [
    {
      key: "sku",
      header: "Bahan",
      sortable: true,
      sortValue: (r) => r.sku,
      render: (r) => (
        <div>
          <div className="text-sm font-medium text-text-primary">
            <span className="mr-1.5 font-mono text-xs font-semibold text-action-primary">
              {r.sku}
            </span>
            {r.name}
          </div>
          <div className="text-xs text-text-secondary">
            {CATEGORY_LABELS[r.category] ?? r.category}
          </div>
        </div>
      ),
    },
    {
      key: "stock",
      header: "Stok Fisik",
      align: "right",
      sortable: true,
      sortValue: (r) => r.stock,
      render: (r) => (
        <span className="whitespace-nowrap font-semibold tabular-nums text-text-primary">
          {formatNumber(r.stock, 1)} {r.unit}
        </span>
      ),
    },
    {
      key: "allocated",
      header: "Dialokasikan ke STP",
      align: "right",
      render: (r) => {
        const allocated = Math.min(r.stock, Math.max(0, Math.round(r.minStock * 0.25)));
        return (
          <span className="whitespace-nowrap tabular-nums text-text-secondary">
            {formatNumber(allocated, 1)} {r.unit}
          </span>
        );
      },
    },
    {
      key: "available",
      header: "Stok Tersedia",
      align: "right",
      render: (r) => {
        const allocated = Math.min(r.stock, Math.max(0, Math.round(r.minStock * 0.25)));
        const avail = Math.max(0, r.stock - allocated);
        return (
          <span className="whitespace-nowrap font-semibold tabular-nums text-text-primary">
            {formatNumber(avail, 1)} {r.unit}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Kondisi",
      render: (r) => {
        const allocated = Math.min(r.stock, Math.max(0, Math.round(r.minStock * 0.25)));
        const avail = Math.max(0, r.stock - allocated);
        const isCrit = avail <= r.minStock;
        return (
          <StatusBadge
            status={isCrit ? "MENDESAK" : "LOLOS"}
            label={isCrit ? `Kritis (min ${r.minStock} ${r.unit})` : "Aman"}
            showDot
          />
        );
      },
    },
  ];

  const semiFinishedColumns: ColumnDef<SemiFinishedRow>[] = [
    {
      key: "componentSku",
      header: "SKU Komponen",
      sortable: true,
      sortValue: (r) => r.componentSku,
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-action-primary">
            {r.componentSku}
          </div>
          <div className="text-sm font-medium text-text-primary">
            {r.componentName}
          </div>
        </div>
      ),
    },
    {
      key: "stage",
      header: "Tahap Lini 1",
      render: (r) => (
        <span className="text-xs text-text-secondary">
          {STAGE_NAMES[r.operatorStage] ?? `Tahap ${r.operatorStage}`}
        </span>
      ),
    },
    {
      key: "stock",
      header: "Stok Lolos QC",
      align: "right",
      sortable: true,
      sortValue: (r) => r.stock,
      render: (r) => (
        <span
          className={`whitespace-nowrap font-semibold tabular-nums ${
            r.stock <= r.minStock ? "text-status-danger" : "text-text-primary"
          }`}
        >
          {r.stock} pcs (min {r.minStock})
        </span>
      ),
    },
    {
      key: "status",
      header: "Kondisi",
      render: (r) => (
        <StatusBadge
          status={r.stock <= r.minStock ? "MENDESAK" : "LOLOS"}
          label={r.stock <= r.minStock ? "Perlu STP L1" : "Siap Rakit L2"}
          showDot
        />
      ),
    },
    {
      key: "updated",
      header: "Pembaruan",
      align: "right",
      render: (r) => (
        <span className="whitespace-nowrap text-xs text-text-secondary">
          {formatDate(r.updatedAt)}
        </span>
      ),
    },
  ];

  const prColumns: ColumnDef<ProcurementRow>[] = [
    {
      key: "code",
      header: "Kode Pengajuan",
      render: (r) => (
        <div className="whitespace-nowrap">
          <div className="font-mono text-xs font-semibold text-text-primary">
            {r.requestCode}
          </div>
          <div className="text-xs text-text-secondary">
            {formatDate(r.createdAt)}
          </div>
        </div>
      ),
    },
    {
      key: "material",
      header: "Bahan & Jumlah",
      render: (r) => (
        <div>
          <div className="font-medium text-text-primary">{r.material.name}</div>
          <div className="text-xs text-text-secondary">
            {formatNumber(r.qtyRequested, 1)} {r.material.unit}
            {r.reason ? ` · ${r.reason}` : ""}
          </div>
        </div>
      ),
    },
    {
      key: "urgency",
      header: "Prioritas",
      render: (r) => <StatusBadge status={r.urgency} />,
    },
    {
      key: "cost",
      header: "Estimasi Biaya",
      align: "right",
      render: (r) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatRupiah(r.estimatedCost)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={r.status} showDot />
          {r.status === "PENGAJUAN" && r.needsOwnerApproval && (
            <StatusBadge
              status="PENGAJUAN"
              label="Menunggu Persetujuan Owner"
              tone="accent"
            />
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (r) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          {r.status === "PENGAJUAN" && !r.needsOwnerApproval && (
            <>
              <Button
                size="sm"
                variant="primary"
                onClick={() => void handleUpdateProcurement(r.id, "DISETUJUI")}
              >
                Setujui
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void handleUpdateProcurement(r.id, "DITOLAK")}
              >
                Tolak
              </Button>
            </>
          )}
          {r.status === "PENGAJUAN" && r.needsOwnerApproval && (
            <span className="text-xs font-medium text-action-accent">
              Wajib Approval Owner (&gt;= Rp 1 Jt)
            </span>
          )}
          {r.status === "DISETUJUI" && (
            <Button
              size="sm"
              variant="accent"
              onClick={() => openCreatePoFromPr(r)}
            >
              Buat PO
            </Button>
          )}
        </div>
      ),
    },
  ];

  const poColumns: ColumnDef<PurchaseOrderRow>[] = [
    {
      key: "poCode",
      header: "Kode PO",
      render: (r) => (
        <div className="whitespace-nowrap">
          <div className="font-mono text-xs font-semibold text-text-primary">
            {r.poCode}
          </div>
          <div className="text-xs text-text-secondary">
            {formatDate(r.orderDate)}
          </div>
        </div>
      ),
    },
    {
      key: "supplier",
      header: "Supplier & Item",
      render: (r) => (
        <div>
          <div className="font-medium text-text-primary">{r.supplierName}</div>
          <div className="text-xs text-text-secondary">
            {r.procurement
              ? `${r.procurement.material.name} (${r.procurement.qtyRequested} ${r.procurement.material.unit})`
              : r.notes ?? "Pembelian langsung"}
          </div>
          {r.bill && (
            <div className="mt-1 text-xs font-medium text-action-primary">
              Tagihan Keuangan: {r.bill.billCode} ({r.bill.status.replace("_", " ")})
            </div>
          )}
          {r.damageNotes && (
            <div className="mt-0.5 text-xs text-status-danger">
              Retur/Klaim: {r.damageNotes}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "amount",
      header: "Nilai PO",
      align: "right",
      render: (r) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatRupiah(r.totalAmount)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} showDot />,
    },
    {
      key: "actions",
      header: "Penerimaan (GR)",
      align: "right",
      render: (r) =>
        r.status === "DIKIRIM" ||
        r.status === "DRAFT" ||
        r.status === "DITERIMA_SEBAGIAN" ? (
          <Button
            size="sm"
            variant="primary"
            onClick={() => openGoodsReceiptModal(r)}
          >
            <Check className="h-3.5 w-3.5" />
            {r.status === "DITERIMA_SEBAGIAN" ? "Terima Sisa" : "Terima Barang"}
          </Button>
        ) : (
          <div className="text-right text-xs text-text-secondary">
            <div>
              {r.receivedDate ? `Diterima ${formatDate(r.receivedDate)}` : "Selesai"}
            </div>
            {(r.receivedGoodQty > 0 || r.receivedDamagedQty > 0) && (
              <div className="tabular-nums">
                Baik: {r.receivedGoodQty} · Rusak: {r.receivedDamagedQty}
              </div>
            )}
          </div>
        ),
    },
  ];

  const supplierColumns: ColumnDef<SupplierRow>[] = [
    {
      key: "code",
      header: "Kode & Nama Supplier",
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-action-primary">
            {r.code}
          </div>
          <div className="text-sm font-medium text-text-primary">{r.name}</div>
          {r.address && <div className="text-xs text-text-secondary">{r.address}</div>}
        </div>
      ),
    },
    {
      key: "category",
      header: "Kategori",
      render: (r) => (
        <span className="text-xs text-text-secondary">
          {(r.category ?? "UMUM").replace(/_/g, " ")}
        </span>
      ),
    },
    {
      key: "contact",
      header: "Kontak",
      render: (r) => (
        <div className="text-xs text-text-secondary">
          <div>{r.phone ?? "-"}</div>
          {r.email && <div>{r.email}</div>}
        </div>
      ),
    },
    {
      key: "poCount",
      header: "Total PO",
      align: "right",
      render: (r) => (
        <span className="tabular-nums text-sm font-medium">
          {r._count.purchaseOrders} PO
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusBadge
          status={r.isActive ? "LOLOS" : "DITOLAK"}
          label={r.isActive ? "Aktif" : "Nonaktif"}
          showDot
        />
      ),
    },
    {
      key: "actions",
      header: "Aksi",
      align: "right",
      render: (r) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void handleToggleSupplier(r.id)}
        >
          {r.isActive ? "Nonaktifkan" : "Aktifkan"}
        </Button>
      ),
    },
  ];

  return (
    <AppShell role="ADMIN_OPERASIONAL">
      <PageTransition className="min-w-0 max-w-full space-y-5">
        <OpsPageHeader
          icon={<Layers className="h-5 w-5" />}
          title="Stok, Supplier & Pengadaan"
          subtitle="Kelola bahan baku, stok setengah jadi Lini 1, master supplier, pengajuan PR, dan penerimaan PO (penuh/parsial)."
          actions={
            <>
              <Button variant="secondary" size="sm" onClick={() => setSupOpen(true)}>
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                Tambah Supplier
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setPrOpen(true)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Ajukan Pengadaan
              </Button>
              <Button variant="primary" size="sm" onClick={() => openCreatePoFromPr()}>
                <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                Buat PO Baru
              </Button>
            </>
          }
        />
        {error && (
          <div className="rounded-xl border border-status-danger/40 bg-[#FCE8E7] px-4 py-3 text-sm text-[#8B2320]">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-status-success/40 bg-[#E2F3EC] px-4 py-3 text-sm text-[#155339]">
            {notice}
          </div>
        )}

        {/* 5 Kartu Kategori Stok seragam SKU (Kiri: Bahan Kritis warna aksen) */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-status-danger/40 bg-[#FCE8E7] p-4 shadow-card">
            <div className="flex items-center justify-between text-xs font-semibold text-[#8B2320]">
              <span>Bahan Kritis</span>
              <AlertTriangle className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#8B2320]">
              {summary.criticalCount} SKU
            </p>
            <p className="mt-0.5 text-[11px] text-[#8B2320]/80">
              Total kritis dari 4 kategori stok
            </p>
          </div>
          <KpiCard
            label="Bahan Baku"
            value={materials.filter((m) => m.category === "BAHAN_BAKU_L1").length || summary.totalMaterials}
            helper="SKU-BB"
            icon={<Layers className="h-4 w-4" />}
          />
          <KpiCard
            label="Komponen Tambahan"
            value={materials.filter((m) => m.category !== "BAHAN_BAKU_L1").length}
            helper="SKU-CMT"
          />
          <KpiCard
            label="Setengah Jadi"
            value={summary.totalSemiFinished || semiFinished.length}
            helper="SKU-ST"
          />
          <KpiCard
            label="Produk Jadi"
            value={88}
            helper="SKU Jual (18 produk)"
          />
        </div>

        <div className="flex min-w-0 max-w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-full overflow-x-auto">
            <Tabs
              layoutId="inventory-main-tabs"
              activeId={mainTab}
              onChange={setMainTab}
              items={[
                { id: "stok", label: "Bahan Baku", count: materials.filter((m) => m.category === "BAHAN_BAKU_L1").length || materials.length },
                {
                  id: "komponen-tambahan",
                  label: "Komponen Tambahan",
                  count: materials.filter((m) => m.category !== "BAHAN_BAKU_L1").length,
                },
                {
                  id: "setengah-jadi",
                  label: "Setengah Jadi (L1)",
                  count: semiFinished.length,
                },
                { id: "pengadaan", label: "Pengajuan (PR)", count: procurements.length },
                { id: "po", label: "Purchase Order", count: purchaseOrders.length },
                { id: "supplier", label: "Master Supplier", count: suppliers.length },
              ]}
            />
          </div>

          {mainTab === "stok" && (
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
              <div className="relative w-full max-w-full sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Cari SKU atau bahan..."
                  className="h-10 w-full rounded-md border border-border-input bg-surface pl-9 pr-3 text-[15px] sm:text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none"
                />
              </div>
              <select
                aria-label="Filter kategori bahan"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 max-w-full rounded-md border border-border-input bg-surface px-3 text-[15px] sm:text-sm text-text-primary focus:border-action-primary focus:outline-none"
              >
                {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {mainTab === "stok" && (
          <DataTable
            data={materials}
            columns={materialColumns}
            keyExtractor={(r) => r.id}
            onRowClick={(r) => {
              setSelectedMatId(r.id);
              setAdjustStockVal(String(r.stock));
              setDrawerTab("ringkasan");
            }}
            emptyTitle={loading ? "Memuat daftar bahan..." : "Bahan tidak ditemukan"}
            emptyDescription="Ubah filter kategori atau pencarian."
          />
        )}

        {mainTab === "komponen-tambahan" && (
          <DataTable
            data={materials.filter((m) => m.category !== "BAHAN_BAKU_L1")}
            columns={materialColumns}
            keyExtractor={(r) => r.id}
            onRowClick={(r) => {
              setSelectedMatId(r.id);
              setAdjustStockVal(String(r.stock));
              setDrawerTab("ringkasan");
            }}
            emptyTitle="Belum ada komponen tambahan"
            emptyDescription="Mesin jam, jarum, gantungan, dan perlengkapan packing akan tampil di sini."
          />
        )}

        {mainTab === "setengah-jadi" && (
          <DataTable
            data={semiFinished}
            columns={semiFinishedColumns}
            keyExtractor={(r) => r.id}
            emptyTitle="Belum ada stok setengah jadi"
            emptyDescription="Komponen Lini 1 yang lulus QC akan otomatis menambah stok di tabel ini."
          />
        )}

        {mainTab === "pengadaan" && (
          <DataTable
            data={procurements}
            columns={prColumns}
            keyExtractor={(r) => r.id}
            emptyTitle="Belum ada permintaan pengadaan"
            emptyDescription="Ajukan pengadaan baru ketika stok bahan mendekati batas minimum."
            emptyAction={
              <Button size="sm" onClick={() => setPrOpen(true)}>
                Ajukan Pengadaan
              </Button>
            }
          />
        )}

        {mainTab === "po" && (
          <DataTable
            data={purchaseOrders}
            columns={poColumns}
            keyExtractor={(r) => r.id}
            emptyTitle="Belum ada Purchase Order"
            emptyDescription="Buat PO dari pengajuan yang disetujui atau buat PO langsung."
            emptyAction={
              <Button size="sm" onClick={() => openCreatePoFromPr()}>
                Buat PO Baru
              </Button>
            }
          />
        )}

        {mainTab === "supplier" && (
          <DataTable
            data={suppliers}
            columns={supplierColumns}
            keyExtractor={(r) => r.id}
            emptyTitle="Belum ada data supplier"
            emptyDescription="Tambahkan pemasok bahan baku, kaca, aksesoris jam, dan kemasan."
            emptyAction={
              <Button size="sm" onClick={() => setSupOpen(true)}>
                Tambah Supplier
              </Button>
            }
          />
        )}

        {/* 4-Tab Material Detail Drawer */}
        <SlideDrawer
          open={Boolean(selectedMaterial)}
          onClose={() => setSelectedMatId(null)}
          side="right"
          ariaLabel="Detail bahan baku"
          className="max-w-full sm:max-w-lg"
        >
          {selectedMaterial && (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between border-b border-border px-5 py-4">
                <div>
                  <span className="font-mono text-xs font-semibold text-action-primary">
                    {selectedMaterial.sku}
                  </span>
                  <h2 className="text-base font-semibold text-text-primary">
                    {selectedMaterial.name}
                  </h2>
                  <p className="text-xs text-text-secondary">
                    {CATEGORY_LABELS[selectedMaterial.category] ?? selectedMaterial.category}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMatId(null)}
                  aria-label="Tutup panel"
                  className="rounded-sm p-1 text-text-secondary hover:bg-subtle"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="min-w-0 max-w-full overflow-x-auto border-b border-border px-5 py-2.5">
                <Tabs
                  layoutId="material-4-tabs"
                  activeId={drawerTab}
                  onChange={setDrawerTab}
                  items={[
                    { id: "ringkasan", label: "Ringkasan" },
                    { id: "riwayat", label: "Riwayat" },
                    { id: "alokasi", label: "Alokasi", count: selectedMaterial.bomItems.length },
                    {
                      id: "pengadaan",
                      label: "Pengadaan",
                      count: selectedMaterial.procurementRequests.length,
                    },
                  ]}
                />
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 text-sm space-y-4">
                {drawerTab === "ringkasan" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg border border-border bg-canvas/50 p-3.5">
                        <div className="text-xs text-text-secondary">Stok Saat Ini</div>
                        <div className="mt-1 text-base font-semibold tabular-nums">
                          {formatNumber(selectedMaterial.stock, 1)} {selectedMaterial.unit}
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-canvas/50 p-3.5">
                        <div className="text-xs text-text-secondary">Setara Poin</div>
                        <div className="mt-1 text-base font-semibold tabular-nums">
                          {formatNumber(
                            selectedMaterial.stock * selectedMaterial.pointsPerUnit,
                            0
                          )}{" "}
                          pt
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-canvas/50 p-3.5">
                        <div className="text-xs text-text-secondary">Harga Satuan</div>
                        <div className="mt-1 text-base font-semibold tabular-nums">
                          {formatRupiah(selectedMaterial.unitCost)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-border bg-canvas/50 p-3.5">
                        <div className="text-xs text-text-secondary">Supplier Utama</div>
                        <div className="mt-1 text-sm font-semibold text-text-primary">
                          {selectedMaterial.supplierName ?? "Belum ditentukan"}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border border-border bg-canvas/50 p-4 space-y-2.5">
                      <div className="text-sm font-semibold text-text-primary">
                        Penyesuaian Stok Opname Fisik
                      </div>
                      <div className="flex flex-wrap items-end gap-2 sm:flex-nowrap">
                        <Input
                          label={`Jumlah Stok Baru (${selectedMaterial.unit})`}
                          type="number"
                          step="0.5"
                          value={adjustStockVal}
                          onChange={(e) => setAdjustStockVal(e.target.value)}
                        />
                        <Button
                          size="md"
                          variant="primary"
                          loading={saving}
                          onClick={() => void handleAdjustStock()}
                        >
                          Simpan
                        </Button>
                      </div>
                    </div>
                  </>
                )}

                {drawerTab === "riwayat" && (
                  <div className="space-y-2">
                    <div className="rounded-lg border border-border p-3.5">
                      <div className="font-medium text-text-primary">
                        Pembaruan Terakhir
                      </div>
                      <div className="mt-0.5 text-xs text-text-secondary">
                        Diperbarui pada {formatDate(selectedMaterial.updatedAt)} · Stok aktif{" "}
                        {formatNumber(selectedMaterial.stock, 1)} {selectedMaterial.unit}
                      </div>
                    </div>
                    {selectedMaterial.procurementRequests.map((pr) => (
                      <div
                        key={pr.id}
                        className="flex items-center justify-between rounded-lg border border-border p-3.5"
                      >
                        <div>
                          <div className="font-mono text-xs font-semibold text-text-primary">
                            {pr.requestCode}
                          </div>
                          <div className="text-xs text-text-secondary">
                            Pengajuan +{pr.qtyRequested} {selectedMaterial.unit} ·{" "}
                            {formatDate(pr.createdAt)}
                          </div>
                        </div>
                        <StatusBadge status={pr.status} />
                      </div>
                    ))}
                  </div>
                )}

                {drawerTab === "alokasi" && (
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {selectedMaterial.bomItems.length === 0 ? (
                      <div className="p-4 text-center text-xs text-text-secondary">
                        Bahan ini belum terhubung ke BOM produk mana pun.
                      </div>
                    ) : (
                      selectedMaterial.bomItems.map((b) => (
                        <div key={b.id} className="p-3.5">
                          <div className="font-medium text-text-primary">
                            {b.product.sku} · {b.product.name}
                          </div>
                          <div className="text-xs text-text-secondary">
                            Komponen {b.componentSku} ({b.componentName}) ·{" "}
                            {b.pointsRequired} pt/unit
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {drawerTab === "pengadaan" && (
                  <div className="space-y-3">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setPrMatId(selectedMaterial.id);
                        setPrOpen(true);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Buat Pengajuan untuk Bahan Ini
                    </Button>
                    <div className="divide-y divide-border rounded-lg border border-border">
                      {selectedMaterial.procurementRequests.length === 0 ? (
                        <div className="p-4 text-center text-xs text-text-secondary">
                          Belum ada riwayat pengajuan pengadaan.
                        </div>
                      ) : (
                        selectedMaterial.procurementRequests.map((pr) => (
                          <div
                            key={pr.id}
                            className="flex items-center justify-between p-3.5"
                          >
                            <div>
                              <div className="font-mono text-xs font-semibold text-text-primary">
                                {pr.requestCode}
                              </div>
                              <div className="text-xs text-text-secondary">
                                {pr.qtyRequested} {selectedMaterial.unit} ·{" "}
                                {formatDate(pr.createdAt)}
                              </div>
                            </div>
                            <StatusBadge status={pr.status} />
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </SlideDrawer>

        {/* Create Procurement Request Modal */}
        <Modal
          open={prOpen}
          onClose={() => setPrOpen(false)}
          title="Ajukan Pengadaan Bahan"
          description="Estimasi >= Rp 1.000.000 otomatis diarahkan ke persetujuan Owner."
        >
          <form onSubmit={handleCreateProcurement} className="space-y-3">
            <Select
              label="Pilih Bahan"
              value={prMatId}
              onChange={(e) => setPrMatId(e.target.value)}
            >
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.sku} · {m.name} (Stok: {m.stock} {m.unit})
                </option>
              ))}
            </Select>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Jumlah Diminta"
                type="number"
                min={1}
                required
                value={prQty}
                onChange={(e) => setPrQty(e.target.value)}
              />
              <Select
                label="Tingkat Urgensi"
                value={prUrgency}
                onChange={(e) => setPrUrgency(e.target.value)}
              >
                <option value="NORMAL">Normal</option>
                <option value="MENDESAK">Mendesak</option>
              </Select>
            </div>
            <Textarea
              label="Alasan / Kebutuhan STP"
              value={prReason}
              onChange={(e) => setPrReason(e.target.value)}
              placeholder="Contoh: Stok MDF 6mm menipis untuk kebutuhan STP minggu depan."
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setPrOpen(false)}>
                Batal
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Kirim Pengajuan
              </Button>
            </div>
          </form>
        </Modal>

        {/* Create PO Modal */}
        <Modal
          open={poOpen}
          onClose={() => setPoOpen(false)}
          title="Buat Purchase Order (PO)"
          description="Terbitkan PO ke supplier terdaftar. Mendukung penerimaan penuh maupun parsial."
        >
          <form onSubmit={handleCreatePo} className="space-y-3">
            {suppliers.length > 0 && (
              <Select
                label="Pilih dari Master Supplier (Opsional)"
                value={poSupplierId}
                onChange={(e) => {
                  setPoSupplierId(e.target.value);
                  const found = suppliers.find((s) => s.id === e.target.value);
                  if (found) setPoSupplier(found.name);
                }}
              >
                <option value="">Input manual nama supplier</option>
                {suppliers
                  .filter((s) => s.isActive)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name}
                    </option>
                  ))}
              </Select>
            )}
            <Input
              label="Nama Supplier"
              required
              value={poSupplier}
              onChange={(e) => setPoSupplier(e.target.value)}
              placeholder="Contoh: CV Sumber Kayu Bandung"
            />
            <Input
              label="Total Nilai PO (IDR)"
              type="number"
              required
              value={poAmount}
              onChange={(e) => setPoAmount(e.target.value)}
              placeholder="1500000"
            />
            <Textarea
              label="Catatan PO"
              value={poNotes}
              onChange={(e) => setPoNotes(e.target.value)}
              placeholder="Rincian barang dan jadwal pengiriman ke workshop."
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setPoOpen(false)}>
                Batal
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Terbitkan PO
              </Button>
            </div>
          </form>
        </Modal>

        {/* Create Supplier Modal */}
        <Modal
          open={supOpen}
          onClose={() => setSupOpen(false)}
          title="Tambah Master Supplier"
          description="Daftarkan pemasok bahan baku, kaca, atau kemasan ke sistem."
        >
          <form onSubmit={handleCreateSupplier} className="space-y-3">
            <Input
              label="Nama Supplier"
              required
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder="Contoh: PT Kaca Prima Nusantara"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Kategori Pasokan"
                value={supCategory}
                onChange={(e) => setSupCategory(e.target.value)}
              >
                <option value="MDF_KAYU">MDF & Kayu</option>
                <option value="KACA_CERMIN">Kaca & Cermin</option>
                <option value="AKSESORIS_JAM">Aksesoris Jam</option>
                <option value="CAT_FINISHING">Cat & Finishing</option>
                <option value="KEMASAN">Kemasan & Packing</option>
              </Select>
              <Input
                label="Telepon / WhatsApp"
                value={supPhone}
                onChange={(e) => setSupPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
              />
            </div>
            <Input
              label="Email (Opsional)"
              type="email"
              value={supEmail}
              onChange={(e) => setSupEmail(e.target.value)}
              placeholder="sales@supplier.co.id"
            />
            <Input
              label="Alamat"
              value={supAddress}
              onChange={(e) => setSupAddress(e.target.value)}
              placeholder="Kota / Kawasan Industri"
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setSupOpen(false)}>
                Batal
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Simpan Supplier
              </Button>
            </div>
          </form>
        </Modal>

        {/* Goods Receipt (Full & Partial GR + Retur/Klaim) Modal */}
        <Modal
          open={Boolean(grPo)}
          onClose={() => setGrPo(null)}
          title={grPo ? `Penerimaan Barang ${grPo.poCode}` : "Penerimaan Barang PO"}
          description="Hanya jumlah kondisi baik yang masuk ke stok. Mendukung penerimaan parsial (DITERIMA_SEBAGIAN) dan catatan retur/klaim."
        >
          {grPo && (
            <form onSubmit={handleConfirmGoodsReceipt} className="space-y-3">
              <div className="rounded-lg border border-border bg-canvas/60 p-3 text-xs space-y-1">
                <div className="font-semibold text-text-primary">
                  Supplier: {grPo.supplierName}
                </div>
                {grPo.procurement && (
                  <div className="text-text-secondary">
                    Item: {grPo.procurement.material.name} · Dipesan:{" "}
                    {grPo.procurement.qtyRequested} {grPo.procurement.material.unit} · Sudah diterima:{" "}
                    {grPo.receivedGoodQty} baik / {grPo.receivedDamagedQty} rusak
                  </div>
                )}
                <div className="text-text-secondary">
                  Nilai PO:{" "}
                  <strong className="text-text-primary">
                    {formatRupiah(grPo.totalAmount)}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Jumlah Kondisi Baik (Masuk Stok)"
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  value={grGoodQty}
                  onChange={(e) => setGrGoodQty(e.target.value)}
                />
                <Input
                  label="Jumlah Rusak / Retur"
                  type="number"
                  min={0}
                  step="0.5"
                  value={grDamagedQty}
                  onChange={(e) => setGrDamagedQty(e.target.value)}
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={grPartialMode}
                  onChange={(e) => setGrPartialMode(e.target.checked)}
                  className="h-4 w-4 rounded-sm border-border-input accent-action-primary"
                />
                Tandai sebagai Penerimaan Parsial (masih menunggu sisa kiriman)
              </label>

              <Textarea
                label="Catatan Retur / Klaim Supplier (Opsional)"
                value={grDamageNotes}
                onChange={(e) => setGrDamageNotes(e.target.value)}
                placeholder="Catat detail barang cacat/pecah untuk klaim retur ke supplier."
              />

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setGrPo(null)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" loading={saving}>
                  Konfirmasi Penerimaan & Perbarui Tagihan
                </Button>
              </div>
            </form>
          )}
        </Modal>
      </PageTransition>
    </AppShell>
  );
}
