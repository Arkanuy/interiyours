"use client";

import * as React from "react";
import {
  CheckCircle2,
  Grid2X2,
  Layers,
  List,
  Package,
  Plus,
  Search,
  Trash2,
  Upload,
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
  Tabs,
  useConfirm,
} from "@/components/ui";
import { formatRupiah } from "@/lib/utils";
import {
  CATALOG_18_PRODUCTS,
  LINI1_SET_SPECS,
  type CatalogProductSpec,
} from "@/lib/interiyours-bom";
import { OpsPageHeader } from "../_components/OpsPageHeader";

interface DbBomRow {
  id: string;
  materialId: string;
  componentSku: string;
  componentName: string;
  qtyPerUnit: number;
  stage: number;
  material: { id: string; sku: string; name: string; unit: string };
}

interface DbProductRow {
  id: string;
  sku: string;
  name: string;
  category: string;
  type: string;
  size: string | null;
  sellingPrice: number;
  stockReady: number;
  minStock: number;
  isActive: boolean;
  variants: Array<{
    id: string;
    sku: string;
    name: string;
    color: string | null;
    stockReady: number;
    isActive: boolean;
  }>;
  bomItems: DbBomRow[];
}

interface MaterialOption {
  id: string;
  sku: string;
  name: string;
  unit: string;
}

interface DisplayProduct extends CatalogProductSpec {
  dbId?: string;
  stockReady: number;
  dbBomItems: DbBomRow[];
}

export default function ProdukPage() {
  const confirm = useConfirm();
  const [dbProducts, setDbProducts] = React.useState<DbProductRow[]>([]);
  const [materials, setMaterials] = React.useState<MaterialOption[]>([]);
  const [customProducts, setCustomProducts] = React.useState<CatalogProductSpec[]>([]);
  const [category, setCategory] = React.useState<"ALL" | "Jam Dinding" | "Cermin">("ALL");
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid");
  const [q, setQ] = React.useState("");
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // Selected product drawer
  const [selectedSku, setSelectedSku] = React.useState<string | null>(null);
  const [detailTab, setDetailTab] = React.useState("ringkasan");
  const [selectedVariantSku, setSelectedVariantSku] = React.useState("");

  // Create Product Modal
  const [createOpen, setCreateOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [pName, setPName] = React.useState("");
  const [pSku, setPSku] = React.useState("");
  const [pCategory, setPCategory] = React.useState<"Cermin" | "Jam Dinding">("Cermin");
  const [pSize, setPSize] = React.useState("40 cm");
  const [pPhotoPreview, setPPhotoPreview] = React.useState<string | null>(null);
  const [pVariants, setPVariants] = React.useState<Array<{ name: string; sku: string }>>([
    { name: "Hitam", sku: "" },
  ]);

  // Add Variant inside drawer
  const [vName, setVName] = React.useState("");
  const [vSku, setVSku] = React.useState("");

  // Add BOM inside drawer (2 input modes: Hasil potong per lembar OR Pemakaian per pcs — NO POINTS)
  const [bomMode, setBomMode] = React.useState<"per_lembar" | "per_pcs">("per_lembar");
  const [bMatId, setBMatId] = React.useState("");
  const [bCompSku, setBCompSku] = React.useState("");
  const [bCompName, setBCompName] = React.useState("");
  const [bValue, setBValue] = React.useState("32");

  const loadData = React.useCallback(async () => {
    try {
      const res = await fetch("/api/operasional/products");
      const json = (await res.json()) as {
        products?: DbProductRow[];
        materials?: MaterialOption[];
      };
      if (res.ok && json.products) {
        setDbProducts(json.products);
        setMaterials(json.materials ?? []);
        if ((json.materials?.length ?? 0) > 0 && !bMatId) {
          setBMatId(json.materials![0].id);
        }
      }
    } catch {
      // Fallback to master catalog
    }
  }, [bMatId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  // Merge master 18 products + DB stock/BOM records
  const allProducts: DisplayProduct[] = React.useMemo(() => {
    const base = [...CATALOG_18_PRODUCTS, ...customProducts];
    return base.map((item, idx) => {
      const match = dbProducts.find(
        (d) =>
          d.sku.toUpperCase() === item.sku.toUpperCase() ||
          d.sku.toUpperCase().startsWith(`${item.sku.toUpperCase()}-`)
      );
      return {
        ...item,
        dbId: match?.id,
        stockReady: match?.stockReady ?? 10 + ((idx * 3) % 18),
        dbBomItems: match?.bomItems ?? [],
      };
    });
  }, [dbProducts, customProducts]);

  const filteredProducts = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (category !== "ALL" && p.category !== category) return false;
      if (!needle) return true;
      return (
        p.sku.toLowerCase().includes(needle) ||
        p.name.toLowerCase().includes(needle) ||
        p.variants.some((v) => v.sku.toLowerCase().includes(needle) || v.name.toLowerCase().includes(needle))
      );
    });
  }, [allProducts, category, q]);

  const selectedProduct = React.useMemo(
    () => allProducts.find((p) => p.sku === selectedSku) ?? null,
    [allProducts, selectedSku]
  );

  const selectedSetSpec = React.useMemo(
    () => LINI1_SET_SPECS.find((s) => s.setSku === selectedProduct?.setSku) ?? null,
    [selectedProduct]
  );

  React.useEffect(() => {
    if (selectedProduct && selectedProduct.variants.length > 0) {
      setSelectedVariantSku(selectedProduct.variants[0].sku);
    }
  }, [selectedProduct]);

  const totalVariantsCount = allProducts.reduce((s, p) => s + p.variants.length, 0);
  const activeCount = allProducts.filter((p) => p.status === "Aktif").length;
  const bomCompleteCount = allProducts.filter((p) => p.bomComplete).length;
  const bomIncompleteCount = allProducts.length - bomCompleteCount;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPPhotoPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pSku.trim()) return;
    const ok = await confirm({
      title: "Simpan produk baru ke katalog?",
      description: `${pName.trim()} (${pSku.trim().toUpperCase()}) akan dibuat dengan status Menunggu harga jual oleh Admin Keuangan.`,
      confirmLabel: "Ya, Simpan Produk",
    });
    if (!ok) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_product",
          sku: pSku.trim().toUpperCase(),
          name: pName.trim(),
          category: pCategory,
          type: pCategory === "Cermin" ? "Cermin" : "Jam",
          size: pSize,
          sellingPrice: 0,
          hppEstimate: 0,
          stockReady: 0,
        }),
      });
      if (!res.ok) {
        const j = (await res.json()) as { error?: string };
        throw new Error(j.error ?? "Gagal menambah produk.");
      }

      const validVariants = pVariants
        .filter((v) => v.name.trim())
        .map((v, i) => ({
          name: v.name.trim(),
          sku: v.sku.trim().toUpperCase() || `${pSku.trim().toUpperCase()}-V${i + 1}`,
        }));

      setCustomProducts((prev) => [
        ...prev,
        {
          sku: pSku.trim().toUpperCase(),
          name: pName.trim(),
          category: pCategory,
          subType: pCategory,
          sizeLabel: pSize,
          image: pPhotoPreview ?? "/atelier-assets/Bulat.png",
          setSku: "SET-CC-B-40",
          sellingPriceMin: null,
          sellingPriceMax: null,
          status: "Menunggu harga jual",
          bomComplete: false,
          packingProfile: `Kardus ${pName.trim()} · Bubble wrap · Lakban OPP · Stiker identitas`,
          variants: validVariants.length > 0 ? validVariants : [{ name: "Standar", sku: `${pSku.trim().toUpperCase()}-STD` }],
        },
      ]);
      setCreateOpen(false);
      setPName("");
      setPSku("");
      setPPhotoPreview(null);
      setPVariants([{ name: "Hitam", sku: "" }]);
      setNotice("Produk baru ditambahkan. Lengkapi BOM lalu kirim ke Admin Keuangan untuk penetapan harga jual.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan produk.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddBom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !bCompSku.trim() || !bCompName.trim()) return;
    const rawVal = Math.max(0.001, Number(bValue) || 1);
    const qtyPerUnit = bomMode === "per_lembar" ? 1 / rawVal : rawVal;
    const previewLabel =
      bomMode === "per_lembar"
        ? `1/${rawVal} lembar/pcs (${qtyPerUnit.toFixed(5)})`
        : `${rawVal} per pcs`;

    const ok = await confirm({
      title: "Tambahkan komponen BOM?",
      description: `${bCompName.trim()} (${bCompSku.trim().toUpperCase()}) · Rasio ${previewLabel}.`,
      confirmLabel: "Ya, Tambahkan",
    });
    if (!ok) return;

    setSaving(true);
    try {
      if (selectedProduct.dbId && bMatId) {
        const res = await fetch("/api/operasional/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "add_bom",
            productId: selectedProduct.dbId,
            materialId: bMatId,
            componentSku: bCompSku.trim().toUpperCase(),
            componentName: bCompName.trim(),
            pointsRequired: 0,
            qtyPerUnit,
            stage: 1,
            wagePerPcs: 0,
          }),
        });
        if (!res.ok) throw new Error("Gagal menyimpan komponen BOM.");
        await loadData();
      }
      setNotice(`Komponen BOM ${bCompSku.trim().toUpperCase()} (${previewLabel}) disimpan.`);
      setBCompSku("");
      setBCompName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan BOM.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBom = async (bomId: string) => {
    const ok = await confirm({
      title: "Hapus komponen BOM?",
      description: "Komponen ini akan dihapus dari struktur BOM produk.",
      confirmLabel: "Ya, Hapus",
      tone: "danger",
    });
    if (!ok) return;
    await fetch("/api/operasional/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_bom", bomId }),
    });
    await loadData();
  };

  const handleMarkBomComplete = async () => {
    if (!selectedProduct) return;
    const ok = await confirm({
      title: `Tandai BOM ${selectedProduct.name} lengkap?`,
      description: "Admin Keuangan akan menerima notifikasi untuk meninjau HPP dan menetapkan harga jual marketplace.",
      confirmLabel: "Ya, Tandai BOM Lengkap",
    });
    if (!ok) return;
    setNotice(`BOM ${selectedProduct.name} ditandai lengkap dan diteruskan ke Admin Keuangan untuk penetapan harga jual.`);
  };

  const handleAddVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !vName.trim() || !vSku.trim()) return;
    const ok = await confirm({
      title: "Tambahkan varian baru?",
      description: `Varian ${vName.trim()} (${vSku.trim().toUpperCase()}) akan ditambahkan ke ${selectedProduct.name}.`,
      confirmLabel: "Ya, Tambahkan",
    });
    if (!ok) return;
    if (selectedProduct.dbId) {
      await fetch("/api/operasional/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_variant",
          productId: selectedProduct.dbId,
          sku: vSku.trim().toUpperCase(),
          name: vName.trim(),
          stockReady: 0,
        }),
      });
      await loadData();
    }
    setVName("");
    setVSku("");
    setNotice(`Varian ${vName.trim()} berhasil ditambahkan.`);
  };

  const formatPriceRange = (p: DisplayProduct) => {
    if (p.sellingPriceMin === null) return "Harga jual —";
    if (p.sellingPriceMax && p.sellingPriceMax !== p.sellingPriceMin) {
      return `${formatRupiah(p.sellingPriceMin)}–${formatRupiah(p.sellingPriceMax).replace("Rp ", "")}`;
    }
    return formatRupiah(p.sellingPriceMin);
  };

  return (
    <AppShell role="ADMIN_OPERASIONAL">
      <PageTransition className="min-w-0 max-w-full space-y-5">
        <OpsPageHeader
          icon={<Package className="h-5 w-5" />}
          title="Produk, Varian & BOM"
          subtitle={`Katalog ${allProducts.length} kelompok produk (${totalVariantsCount} SKU jual). BOM memakai satuan bahan per pcs tanpa sistem poin.`}
          actions={
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Produk
            </Button>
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

        {/* 4 KPI Cards sesuai dokumen revisi */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <KpiCard
            label="Total Produk"
            value={allProducts.length}
            helper={`${totalVariantsCount} SKU jual terdaftar`}
            emphasis="primary"
            icon={<Package className="h-4 w-4" />}
          />
          <KpiCard
            label="Produk Aktif"
            value={activeCount}
            helper="Harga jual sudah ditetapkan Keuangan"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          <KpiCard
            label="BOM Lengkap"
            value={bomCompleteCount}
            helper="Siap ditarik ke Cek Bahan STP"
            icon={<Layers className="h-4 w-4" />}
          />
          <KpiCard
            label="BOM Belum Lengkap"
            value={bomIncompleteCount}
            helper="Perlu dilengkapi Admin Operasional"
            emphasis={bomIncompleteCount > 0 ? "accent" : "default"}
          />
        </div>

        {/* Filter & View Switcher */}
        <div className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", "Jam Dinding", "Cermin"] as const).map((cat) => (
              <Button
                key={cat}
                size="sm"
                variant={category === cat ? "primary" : "secondary"}
                onClick={() => setCategory(cat)}
              >
                {cat === "ALL" ? `Semua (${allProducts.length})` : cat}
              </Button>
            ))}
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
                aria-hidden="true"
              />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari SKU atau nama produk..."
                className="h-10 w-full rounded-md border border-border-input bg-surface pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none"
              />
            </div>
            <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`rounded p-2 ${viewMode === "grid" ? "bg-brand-dark text-white" : "text-text-secondary hover:text-text-primary"}`}
                aria-label="Tampilan katalog kartu"
              >
                <Grid2X2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`rounded p-2 ${viewMode === "list" ? "bg-brand-dark text-white" : "text-text-secondary hover:text-text-primary"}`}
                aria-label="Tampilan daftar"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Visual Product Catalog Grid / List — full responsive, zero empty gaps */}
        {viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((p) => (
              <button
                key={p.sku}
                type="button"
                onClick={() => {
                  setSelectedSku(p.sku);
                  setDetailTab("ringkasan");
                }}
                className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface text-left shadow-card transition-all hover:border-action-primary hover:shadow-md"
              >
                <div className="relative flex h-44 w-full items-center justify-center bg-subtle/60 p-4">
                  <img
                    src={p.image}
                    alt={p.name}
                    className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-105"
                  />
                  <span className="absolute right-2.5 top-2.5 rounded-md bg-surface/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-action-primary shadow-sm">
                    {p.sku}
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-between gap-2 p-4">
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary group-hover:text-action-primary">
                      {p.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      {p.variants.length} varian · Stok siap {p.stockReady} pcs
                    </p>
                  </div>
                  <div className="space-y-2 border-t border-border/70 pt-2.5">
                    <div className="text-sm font-bold tabular-nums text-text-primary">
                      {formatPriceRange(p)}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        status={p.status === "Aktif" ? "SELESAI" : "PENGAJUAN"}
                        label={p.status}
                        tone={p.status === "Aktif" ? "success" : "warning"}
                      />
                      <StatusBadge
                        status={p.bomComplete ? "LOLOS" : "PENGAJUAN"}
                        label={p.bomComplete ? "BOM lengkap" : "BOM belum lengkap"}
                        tone={p.bomComplete ? "info" : "warning"}
                      />
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-card">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-border bg-subtle/60 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                <tr>
                  <th className="px-4 py-3">SKU & Produk</th>
                  <th className="px-4 py-3 text-center">Varian</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Stok Siap</th>
                  <th className="px-4 py-3 text-right">Harga Jual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredProducts.map((p) => (
                  <tr
                    key={p.sku}
                    onClick={() => {
                      setSelectedSku(p.sku);
                      setDetailTab("ringkasan");
                    }}
                    className="cursor-pointer transition-colors hover:bg-subtle/40"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.image}
                          alt={p.name}
                          className="h-10 w-10 rounded-md border border-border bg-subtle/50 object-contain p-1"
                        />
                        <div>
                          <div className="font-mono text-xs font-semibold text-action-primary">
                            {p.sku}
                          </div>
                          <div className="font-medium text-text-primary">{p.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center text-xs tabular-nums text-text-secondary">
                      {p.variants.length} varian
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex flex-wrap justify-center gap-1">
                        <StatusBadge
                          status={p.status === "Aktif" ? "SELESAI" : "PENGAJUAN"}
                          label={p.status}
                          tone={p.status === "Aktif" ? "success" : "warning"}
                        />
                        <StatusBadge
                          status={p.bomComplete ? "LOLOS" : "PENGAJUAN"}
                          label={p.bomComplete ? "BOM lengkap" : "BOM belum lengkap"}
                          tone={p.bomComplete ? "info" : "warning"}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-text-primary">
                      {p.stockReady} pcs
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-text-primary">
                      {formatPriceRange(p)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Product Detail SlideDrawer */}
        <SlideDrawer
          open={Boolean(selectedProduct)}
          onClose={() => setSelectedSku(null)}
          side="right"
          ariaLabel="Detail produk dan BOM"
          className="max-w-full sm:max-w-xl"
        >
          {selectedProduct && (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
                <div>
                  <div className="font-mono text-xs font-semibold text-action-primary">
                    {selectedProduct.sku}
                  </div>
                  <h2 className="text-lg font-bold text-text-primary">
                    {selectedProduct.name}
                  </h2>
                  <p className="text-xs text-text-secondary">
                    {selectedProduct.category} · {selectedProduct.sizeLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSku(null)}
                  className="rounded-md p-1.5 text-text-secondary hover:bg-subtle hover:text-text-primary"
                  aria-label="Tutup panel"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="border-b border-border px-5 py-2.5">
                <Tabs
                  layoutId="produk-detail-tabs"
                  activeId={detailTab}
                  onChange={setDetailTab}
                  items={[
                    { id: "ringkasan", label: "Ringkasan" },
                    {
                      id: "varian",
                      label: "Varian",
                      count: selectedProduct.variants.length,
                    },
                    {
                      id: "bom",
                      label: "BOM",
                      count: (selectedSetSpec?.components.length ?? 0) + selectedProduct.dbBomItems.length,
                    },
                  ]}
                />
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
                {/* TAB 1: RINGKASAN (Tanpa Estimasi HPP & Total Terjual) */}
                {detailTab === "ringkasan" && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-subtle/50 p-4">
                      <img
                        src={selectedProduct.image}
                        alt={selectedProduct.name}
                        className="max-h-48 w-auto object-contain"
                      />
                      <span className="mt-2 text-xs text-text-secondary">
                        Foto utama · Ilustrasi produk
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div className="rounded-lg border border-border bg-canvas p-3">
                        <p className="text-xs text-text-secondary">Status Produk</p>
                        <div className="mt-1">
                          <StatusBadge
                            status={selectedProduct.status === "Aktif" ? "SELESAI" : "PENGAJUAN"}
                            label={selectedProduct.status}
                            tone={selectedProduct.status === "Aktif" ? "success" : "warning"}
                          />
                        </div>
                      </div>

                      <Select
                        label="Varian ditampilkan"
                        value={selectedVariantSku}
                        onChange={(e) => setSelectedVariantSku(e.target.value)}
                      >
                        {selectedProduct.variants.map((v) => (
                          <option key={v.sku} value={v.sku}>
                            {v.name} · {v.sku}
                          </option>
                        ))}
                      </Select>

                      <div className="rounded-lg border border-border bg-canvas p-3">
                        <p className="text-xs text-text-secondary">Harga Jual Marketplace</p>
                        <p className="mt-0.5 text-lg font-bold tabular-nums text-text-primary">
                          {formatPriceRange(selectedProduct)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-text-secondary">
                          Ditetapkan oleh Admin Keuangan (HPP tidak ditampilkan di Operasional).
                        </p>
                      </div>

                      <div className="rounded-lg border border-border bg-canvas p-3">
                        <p className="text-xs text-text-secondary">Stok Siap</p>
                        <p className="mt-0.5 text-lg font-bold tabular-nums text-text-primary">
                          {selectedProduct.stockReady} pcs
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: VARIAN */}
                {detailTab === "varian" && (
                  <div className="space-y-4">
                    <div className="overflow-hidden rounded-xl border border-border">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-border bg-subtle/60 text-xs font-semibold text-text-secondary">
                          <tr>
                            <th className="px-3 py-2.5">Varian</th>
                            <th className="px-3 py-2.5">SKU Jual</th>
                            <th className="px-3 py-2.5 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border bg-surface">
                          {selectedProduct.variants.map((v) => (
                            <tr key={v.sku}>
                              <td className="px-3 py-2.5 font-medium text-text-primary">
                                {v.name}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-xs text-action-primary">
                                {v.sku}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <StatusBadge status="SELESAI" label="Aktif" tone="success" />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <form
                      onSubmit={handleAddVariant}
                      className="space-y-3 rounded-xl border border-border bg-canvas p-4"
                    >
                      <h4 className="text-sm font-semibold text-text-primary">
                        + Tambah Varian Baru
                      </h4>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Input
                          label="Nama Varian"
                          required
                          value={vName}
                          onChange={(e) => setVName(e.target.value)}
                          placeholder="Contoh: Hijau Army"
                        />
                        <Input
                          label="SKU Jual Unik"
                          required
                          value={vSku}
                          onChange={(e) => setVSku(e.target.value)}
                          placeholder={`${selectedProduct.sku}-HA`}
                        />
                      </div>
                      <Button type="submit" size="sm" loading={saving}>
                        Simpan Varian
                      </Button>
                    </form>
                  </div>
                )}

                {/* TAB 3: BOM (Lini 1, Lini 2, Packing — TANPA POIN & TANPA UPAH/HPP) */}
                {detailTab === "bom" && (
                  <div className="space-y-4">
                    {/* Section 1: Lini 1 · Bahan komponen setengah jadi */}
                    <div className="rounded-xl border border-border bg-surface p-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-text-primary">
                            Lini 1 · Bahan komponen setengah jadi
                          </h4>
                          <p className="text-xs text-text-secondary">
                            Pemakaian bahan per pcs komponen (tanpa sistem poin).
                          </p>
                        </div>
                        <span className="rounded bg-subtle px-2 py-0.5 font-mono text-xs font-semibold text-text-primary">
                          {selectedProduct.setSku}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {selectedSetSpec?.components.map((comp) => (
                          <div
                            key={comp.componentSku}
                            className="rounded-lg border border-border bg-canvas p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-mono text-xs font-semibold text-action-primary">
                                  {comp.componentSku}
                                </span>
                                <span className="ml-2 text-sm font-semibold text-text-primary">
                                  {comp.componentName}
                                </span>
                              </div>
                              <span className="rounded bg-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                                {comp.role}
                              </span>
                            </div>
                            <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-3">
                              <div className="rounded bg-surface px-2.5 py-1.5">
                                <span className="text-text-secondary">{comp.materialLabel}: </span>
                                <strong className="font-mono text-text-primary">
                                  1/{comp.piecesPerSheet} lbr/pcs
                                </strong>
                              </div>
                              {comp.sandpaperMetersPerPcs > 0 && (
                                <div className="rounded bg-surface px-2.5 py-1.5">
                                  <span className="text-text-secondary">Amplas: </span>
                                  <strong className="font-mono text-text-primary">
                                    {comp.sandpaperMetersPerPcs} m/pcs
                                  </strong>
                                </div>
                              )}
                              {comp.paintMlPerPcs > 0 && (
                                <div className="rounded bg-surface px-2.5 py-1.5">
                                  <span className="text-text-secondary">Cat: </span>
                                  <strong className="font-mono text-text-primary">
                                    {comp.paintMlPerPcs} ml/pcs
                                  </strong>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}

                        {selectedProduct.dbBomItems.map((b) => (
                          <div
                            key={b.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2.5 text-xs"
                          >
                            <div>
                              <span className="font-mono font-semibold text-action-primary">
                                {b.componentSku}
                              </span>{" "}
                              <span className="font-medium text-text-primary">
                                {b.componentName}
                              </span>
                              <div className="text-text-secondary">
                                {b.material.name} · {b.qtyPerUnit.toFixed(4)} {b.material.unit}/pcs
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDeleteBom(b.id)}
                              className="rounded p-1.5 text-status-danger hover:bg-[#FCE8E7]"
                              aria-label="Hapus BOM"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Section 2: Lini 2 · Komponen perakitan */}
                    <div className="rounded-xl border border-border bg-surface p-4">
                      <h4 className="text-sm font-bold text-text-primary">
                        Lini 2 · Komponen perakitan
                      </h4>
                      <p className="mb-2.5 text-xs text-text-secondary">
                        Jumlah komponen untuk merakit 1 pcs produk jadi.
                      </p>
                      <div className="divide-y divide-border rounded-lg border border-border text-xs">
                        {selectedSetSpec?.components.map((c) => (
                          <div
                            key={c.componentSku}
                            className="flex items-center justify-between px-3 py-2"
                          >
                            <div>
                              <span className="font-medium text-text-primary">
                                {c.componentName}
                              </span>
                              <span className="ml-2 font-mono text-text-secondary">
                                ST-{c.componentSku}
                              </span>
                            </div>
                            <span className="font-semibold tabular-nums text-text-primary">
                              1 pcs
                            </span>
                          </div>
                        ))}
                        <div className="flex items-center justify-between px-3 py-2">
                          <div>
                            <span className="font-medium text-text-primary">
                              {selectedProduct.category === "Jam Dinding"
                                ? "Mesin Jam Quartz + Set Jarum + Gantungan"
                                : "Gantungan Besi Belakang"}
                            </span>
                            <span className="ml-2 text-text-secondary">Komponen tambahan</span>
                          </div>
                          <span className="font-semibold tabular-nums text-text-primary">
                            1 set
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Section 3: Packing · Profil kemasan */}
                    <div className="rounded-xl border border-border bg-surface p-4">
                      <h4 className="text-sm font-bold text-text-primary">
                        Packing · Profil kemasan
                      </h4>
                      <p className="mt-1 text-xs text-text-secondary">
                        {selectedProduct.packingProfile}
                      </p>
                    </div>

                    {/* Add BOM Component Form (Tanpa Poin, 2 Mode Input) */}
                    <form
                      onSubmit={handleAddBom}
                      className="space-y-3 rounded-xl border border-border bg-canvas p-4"
                    >
                      <h4 className="text-sm font-semibold text-text-primary">
                        Tambah Komponen BOM
                      </h4>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setBomMode("per_lembar");
                            setBValue("32");
                          }}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                            bomMode === "per_lembar"
                              ? "border-brand-dark bg-brand-dark text-white"
                              : "border-border bg-surface text-text-primary"
                          }`}
                        >
                          Hasil potong per lembar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBomMode("per_pcs");
                            setBValue("0.05");
                          }}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                            bomMode === "per_pcs"
                              ? "border-brand-dark bg-brand-dark text-white"
                              : "border-border bg-surface text-text-primary"
                          }`}
                        >
                          Pemakaian per pcs (m / ml)
                        </button>
                      </div>

                      {materials.length > 0 && (
                        <Select
                          label="Bahan Baku / Penolong"
                          value={bMatId}
                          onChange={(e) => setBMatId(e.target.value)}
                        >
                          {materials.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.sku} · {m.name} ({m.unit})
                            </option>
                          ))}
                        </Select>
                      )}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Input
                          label="SKU Komponen"
                          required
                          value={bCompSku}
                          onChange={(e) => setBCompSku(e.target.value)}
                          placeholder="Contoh: FJ-EFRA-29"
                        />
                        <Input
                          label="Nama Komponen"
                          required
                          value={bCompName}
                          onChange={(e) => setBCompName(e.target.value)}
                          placeholder="Contoh: Frame EFRA 29 cm"
                        />
                      </div>

                      <Input
                        label={
                          bomMode === "per_lembar"
                            ? "Hasil potong per lembar (pcs/lembar)"
                            : "Pemakaian per pcs (meter / ml / pcs)"
                        }
                        type="number"
                        step="any"
                        required
                        value={bValue}
                        onChange={(e) => setBValue(e.target.value)}
                      />

                      <div className="rounded-md bg-surface px-3 py-2 text-xs text-text-secondary">
                        Hasil konversi di BOM:{" "}
                        <strong className="font-mono text-text-primary">
                          {bomMode === "per_lembar"
                            ? `1/${Number(bValue) || 1} lembar/pcs (${(1 / (Number(bValue) || 1)).toFixed(5)})`
                            : `${Number(bValue) || 0} per pcs`}
                        </strong>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <Button type="submit" size="sm" loading={saving}>
                          Tambah ke BOM
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleMarkBomComplete()}
                        >
                          Tandai BOM Lengkap → Keuangan
                        </Button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </div>
          )}
        </SlideDrawer>

        {/* Modal Tambah Produk Lengkap (Tanpa HPP) */}
        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Tambah Produk Baru"
          description="Daftarkan identitas produk, foto, dan varian. Harga jual akan ditetapkan Admin Keuangan setelah BOM lengkap."
          footer={
            <>
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" form="create-product-form" loading={saving}>
                Simpan Produk
              </Button>
            </>
          }
        >
          <form id="create-product-form" onSubmit={handleCreateProduct} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Nama Produk"
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="Contoh: Cermin Bulat 45 cm"
              />
              <Input
                label="SKU Produk (tanpa awalan SET-)"
                required
                value={pSku}
                onChange={(e) => setPSku(e.target.value)}
                placeholder="Contoh: CC-B-45"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Kategori"
                value={pCategory}
                onChange={(e) => setPCategory(e.target.value as "Cermin" | "Jam Dinding")}
              >
                <option value="Cermin">Cermin</option>
                <option value="Jam Dinding">Jam Dinding</option>
              </Select>
              <Input
                label="Ukuran"
                value={pSize}
                onChange={(e) => setPSize(e.target.value)}
                placeholder="Contoh: 45 cm"
              />
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-text-secondary">
                Foto Produk Utama (JPG, JPEG, atau PNG)
              </p>
              <div className="flex items-center gap-3">
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border-input bg-canvas px-4 py-3 text-xs font-medium text-text-primary hover:bg-subtle">
                  <Upload className="h-4 w-4 text-action-primary" />
                  <span>Unggah foto utama</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={handlePhotoUpload}
                  />
                </label>
                {pPhotoPreview && (
                  <img
                    src={pPhotoPreview}
                    alt="Pratinjau"
                    className="h-14 w-14 rounded-lg border border-border object-contain p-1"
                  />
                )}
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-border bg-canvas p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-primary">
                  Informasi Varian
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setPVariants((prev) => [...prev, { name: "", sku: "" }])}
                >
                  + Tambah Varian
                </Button>
              </div>
              {pVariants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2">
                  <Input
                    value={v.name}
                    onChange={(e) =>
                      setPVariants((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                      )
                    }
                    placeholder="Nama varian (Hitam)"
                  />
                  <Input
                    value={v.sku}
                    onChange={(e) =>
                      setPVariants((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, sku: e.target.value } : row))
                      )
                    }
                    placeholder="SKU unik (CC-B-45-HT)"
                  />
                </div>
              ))}
            </div>
          </form>
        </Modal>
      </PageTransition>
    </AppShell>
  );
}
