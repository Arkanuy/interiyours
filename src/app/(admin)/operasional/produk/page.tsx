"use client";

import * as React from "react";
import { Layers, Package, Plus, Search, Trash2, X } from "lucide-react";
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
  type ColumnDef,
  useConfirm,
} from "@/components/ui";
import { formatNumber, formatRupiah } from "@/lib/utils";
import { OpsPageHeader } from "../_components/OpsPageHeader";

interface VariantRow {
  id: string;
  sku: string;
  name: string;
  color: string | null;
  size: string | null;
  priceDelta: number;
  stockReady: number;
  isActive: boolean;
}

interface BomRow {
  id: string;
  materialId: string;
  componentSku: string;
  componentName: string;
  pointsRequired: number;
  qtyPerUnit: number;
  stage: number;
  wagePerPcs: number;
  material: { id: string; sku: string; name: string; unit: string };
}

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  category: string;
  type: string;
  size: string | null;
  color: string | null;
  sellingPrice: number;
  hppEstimate: number;
  stockReady: number;
  minStock: number;
  isActive: boolean;
  variants: VariantRow[];
  bomItems: BomRow[];
  _count: { orderItems: number };
}

interface MaterialOption {
  id: string;
  sku: string;
  name: string;
  unit: string;
}

export default function ProdukPage() {
  const confirm = useConfirm();
  const [products, setProducts] = React.useState<ProductRow[]>([]);
  const [categories, setCategories] = React.useState<string[]>([]);
  const [materials, setMaterials] = React.useState<MaterialOption[]>([]);
  const [category, setCategory] = React.useState("ALL");
  const [q, setQ] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [detailTab, setDetailTab] = React.useState("ringkasan");
  const selectedProduct = React.useMemo(
    () => products.find((p) => p.id === selectedId) ?? null,
    [products, selectedId]
  );

  // Create Product Modal
  const [createOpen, setCreateOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [pSku, setPSku] = React.useState("");
  const [pName, setPName] = React.useState("");
  const [pCategory, setPCategory] = React.useState("Jam Dinding");
  const [pType, setPType] = React.useState("EFRA");
  const [pSize, setPSize] = React.useState("Ø 29 cm");
  const [pPrice, setPPrice] = React.useState("185000");
  const [pHpp, setPHpp] = React.useState("78000");
  const [pStock, setPStock] = React.useState("10");

  // Add Variant form inside drawer
  const [vSku, setVSku] = React.useState("");
  const [vName, setVName] = React.useState("");
  const [vColor, setVColor] = React.useState("");
  const [vDelta, setVDelta] = React.useState("0");
  const [vStock, setVStock] = React.useState("5");

  // Add BOM form inside drawer
  const [bMatId, setBMatId] = React.useState("");
  const [bCompSku, setBCompSku] = React.useState("");
  const [bCompName, setBCompName] = React.useState("");
  const [bPoints, setBPoints] = React.useState("1");
  const [bStage, setBStage] = React.useState("1");
  const [bWage, setBWage] = React.useState("2500");

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ category, q });
      const res = await fetch(`/api/operasional/products?${params.toString()}`);
      const json = (await res.json()) as {
        products: ProductRow[];
        categories: string[];
        materials: MaterialOption[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat katalog produk.");
      setProducts(json.products);
      setCategories(json.categories);
      setMaterials(json.materials);
      if (json.materials.length > 0 && !bMatId) {
        setBMatId(json.materials[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [category, q, bMatId]);

  React.useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Tambahkan produk baru?", description: "Produk baru akan disimpan ke katalog Interiyours.", confirmLabel: "Ya, Simpan" });
    if (!ok) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_product",
          sku: pSku,
          name: pName,
          category: pCategory,
          type: pType,
          size: pSize,
          sellingPrice: Number(pPrice),
          hppEstimate: Number(pHpp),
          stockReady: Number(pStock),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menambah produk.");
      setCreateOpen(false);
      setPSku("");
      setPName("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Tambahkan varian produk?", description: "Varian baru akan ditambahkan ke produk terpilih.", confirmLabel: "Ya, Tambahkan" });
    if (!ok) return;

    if (!selectedProduct) return;
    setSaving(true);
    try {
      const res = await fetch("/api/operasional/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_variant",
          productId: selectedProduct.id,
          sku: vSku,
          name: vName,
          color: vColor,
          priceDelta: Number(vDelta),
          stockReady: Number(vStock),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menambah varian.");
      setVSku("");
      setVName("");
      setVColor("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan varian.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddBom = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Tambahkan komponen BOM?", description: "Kebutuhan bahan akan ditambahkan ke BOM produk.", confirmLabel: "Ya, Tambahkan" });
    if (!ok) return;

    if (!selectedProduct) return;
    setSaving(true);
    try {
      const res = await fetch("/api/operasional/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_bom",
          productId: selectedProduct.id,
          materialId: bMatId,
          componentSku: bCompSku,
          componentName: bCompName,
          pointsRequired: Number(bPoints),
          stage: Number(bStage),
          wagePerPcs: Number(bWage),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menambah BOM.");
      setBCompSku("");
      setBCompName("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan BOM.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBom = async (bomId: string) => {
    const ok = await confirm({ title: "Hapus komponen BOM?", description: "Komponen ini akan dihapus dari daftar BOM produk.", confirmLabel: "Ya, Hapus", tone: "danger" });
    if (!ok) return;

    try {
      await fetch("/api/operasional/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_bom", bomId }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus BOM.");
    }
  };

  const columns: ColumnDef<ProductRow>[] = [
    {
      key: "sku",
      header: "SKU & Produk",
      sortable: true,
      sortValue: (r) => r.sku,
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-action-primary">
            {r.sku}
          </div>
          <div className="text-sm font-medium text-text-primary">{r.name}</div>
          <div className="text-xs text-text-secondary">
            {r.category} · {r.type}
            {r.size ? ` · ${r.size}` : ""}
          </div>
        </div>
      ),
    },
    {
      key: "variants",
      header: "Varian",
      align: "center",
      render: (r) => (
        <span className="whitespace-nowrap tabular-nums text-xs text-text-secondary">
          {r.variants.length} varian
        </span>
      ),
    },
    {
      key: "bom",
      header: "Struktur BOM",
      align: "center",
      render: (r) => (
        <StatusBadge
          status={r.bomItems.length > 0 ? "LOLOS" : "PENGAJUAN"}
          label={
            r.bomItems.length > 0
              ? `${r.bomItems.length} komponen`
              : "Belum ada BOM"
          }
          tone={r.bomItems.length > 0 ? "info" : "warning"}
        />
      ),
    },
    {
      key: "stock",
      header: "Stok Siap",
      align: "right",
      sortable: true,
      sortValue: (r) => r.stockReady,
      render: (r) => (
        <span
          className={`whitespace-nowrap font-semibold tabular-nums ${
            r.stockReady <= r.minStock ? "text-status-danger" : "text-text-primary"
          }`}
        >
          {r.stockReady} pcs
        </span>
      ),
    },
    {
      key: "price",
      header: "Harga Jual",
      align: "right",
      sortable: true,
      sortValue: (r) => r.sellingPrice,
      render: (r) => (
        <div className="whitespace-nowrap text-right">
          <div className="font-semibold tabular-nums text-text-primary">
            {formatRupiah(r.sellingPrice)}
          </div>
          <div className="text-xs tabular-nums text-text-secondary">
            HPP est. {formatRupiah(r.hppEstimate)}
          </div>
        </div>
      ),
    },
  ];

  return (
    <AppShell role="ADMIN_OPERASIONAL">
      <PageTransition className="min-w-0 max-w-full space-y-5">
        <OpsPageHeader
          icon={<Package className="h-5 w-5" />}
          title="Produk, Varian & BOM"
          subtitle="Kelola katalog SKU Interiyours, varian warna/ukuran, dan komposisi Bill of Materials."
          actions={
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Produk
            </Button>
          }
        />
        {error && (
          <div className="rounded-xl border border-status-danger/40 bg-[#FCE8E7] px-4 py-3 text-sm text-[#8B2320]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiCard
            label="Total SKU Produk"
            value={products.length}
            helper={`${products.reduce((s, p) => s + p.variants.length, 0)} varian aktif`}
            emphasis="primary"
            icon={<Package className="h-4 w-4" />}
          />
          <KpiCard
            label="Produk Dengan BOM Lengkap"
            value={products.filter((p) => p.bomItems.length > 0).length}
            helper="Terhubung ke perhitungan poin Lini 1"
            icon={<Layers className="h-4 w-4" />}
          />
          <KpiCard
            label="Stok Produk Di Bawah Minimum"
            value={products.filter((p) => p.stockReady <= p.minStock).length}
            helper="Perlu prioritas produksi"
            emphasis={
              products.some((p) => p.stockReady <= p.minStock) ? "accent" : "default"
            }
          />
        </div>

        {/* Filter bar */}
        <div className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap gap-1.5">
            <Button
              size="sm"
              variant={category === "ALL" ? "primary" : "secondary"}
              onClick={() => setCategory("ALL")}
            >
              Semua Kategori
            </Button>
            {categories.map((cat) => (
              <Button
                key={cat}
                size="sm"
                variant={category === cat ? "primary" : "secondary"}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </Button>
            ))}
          </div>

          <div className="relative w-full max-w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
              aria-hidden="true"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari SKU atau nama produk..."
              className="h-10 w-full rounded-md border border-border-input bg-surface pl-9 pr-3 text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none"
            />
          </div>
        </div>

        <DataTable
          data={products}
          columns={columns}
          keyExtractor={(r) => r.id}
          onRowClick={(r) => {
            setSelectedId(r.id);
            setDetailTab("ringkasan");
          }}
          emptyTitle={loading ? "Memuat katalog produk..." : "Produk tidak ditemukan"}
          emptyDescription="Tambahkan produk baru atau sesuaikan kata kunci pencarian."
        />

        {/* Product Detail SlideDrawer */}
        <SlideDrawer
          open={Boolean(selectedProduct)}
          onClose={() => setSelectedId(null)}
          side="right"
          ariaLabel="Detail produk dan BOM"
          className="max-w-full sm:max-w-lg"
        >
          {selectedProduct && (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between border-b border-border px-5 py-4">
                <div>
                  <span className="font-mono text-xs font-semibold text-action-primary">
                    {selectedProduct.sku}
                  </span>
                  <h2 className="text-base font-semibold text-text-primary">
                    {selectedProduct.name}
                  </h2>
                  <p className="text-xs text-text-secondary">
                    {selectedProduct.category} · {selectedProduct.type}
                    {selectedProduct.size ? ` · ${selectedProduct.size}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Tutup panel"
                  className="rounded-sm p-1 text-text-secondary hover:bg-subtle hover:text-text-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="border-b border-border px-5 py-2.5">
                <Tabs
                  layoutId="product-detail-tabs"
                  activeId={detailTab}
                  onChange={setDetailTab}
                  items={[
                    { id: "ringkasan", label: "Ringkasan" },
                    { id: "varian", label: "Varian", count: selectedProduct.variants.length },
                    { id: "bom", label: "BOM", count: selectedProduct.bomItems.length },
                  ]}
                />
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 text-sm space-y-4">
                {detailTab === "ringkasan" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-border bg-canvas/50 p-3.5">
                      <div className="text-xs text-text-secondary">Harga Jual</div>
                      <div className="mt-1 text-base font-semibold tabular-nums text-text-primary">
                        {formatRupiah(selectedProduct.sellingPrice)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-canvas/50 p-3.5">
                      <div className="text-xs text-text-secondary">Estimasi HPP</div>
                      <div className="mt-1 text-base font-semibold tabular-nums text-text-primary">
                        {formatRupiah(selectedProduct.hppEstimate)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-canvas/50 p-3.5">
                      <div className="text-xs text-text-secondary">Stok Siap</div>
                      <div className="mt-1 text-base font-semibold tabular-nums text-text-primary">
                        {selectedProduct.stockReady} pcs (min {selectedProduct.minStock})
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-canvas/50 p-3.5">
                      <div className="text-xs text-text-secondary">Total Terjual</div>
                      <div className="mt-1 text-base font-semibold tabular-nums text-text-primary">
                        {selectedProduct._count.orderItems} transaksi
                      </div>
                    </div>
                  </div>
                )}

                {detailTab === "varian" && (
                  <div className="space-y-4">
                    <div className="divide-y divide-border rounded-lg border border-border">
                      {selectedProduct.variants.length === 0 ? (
                        <div className="p-4 text-center text-xs text-text-secondary">
                          Belum ada varian khusus. Produk menggunakan SKU utama.
                        </div>
                      ) : (
                        selectedProduct.variants.map((v) => (
                          <div
                            key={v.id}
                            className="flex items-center justify-between gap-2 p-3"
                          >
                            <div>
                              <div className="font-mono text-xs font-semibold text-text-primary">
                                {v.sku}
                              </div>
                              <div className="text-xs text-text-secondary">
                                {v.name}
                                {v.color ? ` · ${v.color}` : ""}
                              </div>
                            </div>
                            <div className="text-right tabular-nums">
                              <div className="text-sm font-medium text-text-primary">
                                {v.stockReady} pcs
                              </div>
                              {v.priceDelta !== 0 && (
                                <div className="text-xs font-medium text-action-primary">
                                  +{formatRupiah(v.priceDelta)}
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <form
                      onSubmit={handleAddVariant}
                      className="space-y-3 rounded-lg border border-border bg-canvas/50 p-4"
                    >
                      <div className="text-sm font-semibold text-text-primary">
                        Tambah Varian Baru
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <Input
                          label="SKU Varian"
                          required
                          value={vSku}
                          onChange={(e) => setVSku(e.target.value)}
                          placeholder={`${selectedProduct.sku}-HT`}
                        />
                        <Input
                          label="Nama Varian"
                          required
                          value={vName}
                          onChange={(e) => setVName(e.target.value)}
                          placeholder="Hitam Doff"
                        />
                        <Input
                          label="Warna"
                          value={vColor}
                          onChange={(e) => setVColor(e.target.value)}
                          placeholder="Hitam / Natural"
                        />
                        <Input
                          label="Stok Awal"
                          type="number"
                          value={vStock}
                          onChange={(e) => setVStock(e.target.value)}
                        />
                        <Input
                          label="Selisih Harga (IDR)"
                          type="number"
                          value={vDelta}
                          onChange={(e) => setVDelta(e.target.value)}
                        />
                      </div>
                      <Button type="submit" size="sm" loading={saving}>
                        Simpan Varian
                      </Button>
                    </form>
                  </div>
                )}

                {detailTab === "bom" && (
                  <div className="space-y-4">
                    <div className="divide-y divide-border rounded-lg border border-border">
                      {selectedProduct.bomItems.length === 0 ? (
                        <div className="p-4 text-center text-xs text-text-secondary">
                          Belum ada item BOM terdaftar untuk produk ini.
                        </div>
                      ) : (
                        selectedProduct.bomItems.map((b) => (
                          <div
                            key={b.id}
                            className="flex items-center justify-between gap-2 p-3"
                          >
                            <div>
                              <div className="font-mono text-xs font-semibold text-text-primary">
                                {b.componentSku} · {b.componentName}
                              </div>
                              <div className="text-xs text-text-secondary">
                                Bahan: {b.material.name} · Tahap {b.stage} ·{" "}
                                {formatNumber(b.pointsRequired, 2)} pt · Upah{" "}
                                {formatRupiah(b.wagePerPcs)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDeleteBom(b.id)}
                              aria-label="Hapus item BOM"
                              className="rounded-sm p-1.5 text-status-danger hover:bg-[#FCE8E7]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    <form
                      onSubmit={handleAddBom}
                      className="space-y-3 rounded-lg border border-border bg-canvas/50 p-4"
                    >
                      <div className="text-sm font-semibold text-text-primary">
                        Tambah Komponen BOM
                      </div>
                      <Select
                        label="Bahan Baku / Perakitan"
                        value={bMatId}
                        onChange={(e) => setBMatId(e.target.value)}
                      >
                        {materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.sku} · {m.name} ({m.unit})
                          </option>
                        ))}
                      </Select>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <Input
                          label="SKU Komponen"
                          required
                          value={bCompSku}
                          onChange={(e) => setBCompSku(e.target.value)}
                          placeholder="FJ-EFRA-29"
                        />
                        <Input
                          label="Nama Komponen"
                          required
                          value={bCompName}
                          onChange={(e) => setBCompName(e.target.value)}
                          placeholder="Frame EFRA 29 cm"
                        />
                        <Input
                          label="Kebutuhan Poin (1pt=30x30cm)"
                          type="number"
                          step="0.05"
                          value={bPoints}
                          onChange={(e) => setBPoints(e.target.value)}
                        />
                        <Select
                          label="Tahap Produksi"
                          value={bStage}
                          onChange={(e) => setBStage(e.target.value)}
                        >
                          <option value="1">Lini 1 - Tahap 1 (Frame Jam)</option>
                          <option value="2">Lini 1 - Tahap 2 (Frame Cermin)</option>
                          <option value="3">Lini 1 - Tahap 3 (Amplas/Lem)</option>
                          <option value="4">Lini 1 - Tahap 4 (Cat)</option>
                          <option value="5">Lini 2 - Perakitan</option>
                        </Select>
                        <Input
                          label="Upah Borongan / pcs (IDR)"
                          type="number"
                          value={bWage}
                          onChange={(e) => setBWage(e.target.value)}
                        />
                      </div>
                      <Button type="submit" size="sm" loading={saving}>
                        Tambah ke BOM
                      </Button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          )}
        </SlideDrawer>

        {/* Create Product Modal */}
        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Tambah Produk Baru"
          description="Daftarkan SKU produk baru ke katalog Interiyours."
        >
          <form onSubmit={handleCreateProduct} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="SKU Produk"
                required
                value={pSku}
                onChange={(e) => setPSku(e.target.value)}
                placeholder="EFRA-NEW-29"
              />
              <Select
                label="Kategori"
                value={pCategory}
                onChange={(e) => setPCategory(e.target.value)}
              >
                <option value="Jam Dinding">Jam Dinding</option>
                <option value="Cermin">Cermin</option>
                <option value="Dekorasi Kayu">Dekorasi Kayu</option>
              </Select>
            </div>
            <Input
              label="Nama Produk"
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="Jam Dinding EFRA Minimalis 29 cm"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Tipe / Seri"
                value={pType}
                onChange={(e) => setPType(e.target.value)}
                placeholder="EFRA / SV / Bulat"
              />
              <Input
                label="Ukuran"
                value={pSize}
                onChange={(e) => setPSize(e.target.value)}
                placeholder="Ø 29 cm"
              />
              <Input
                label="Harga Jual (IDR)"
                type="number"
                value={pPrice}
                onChange={(e) => setPPrice(e.target.value)}
              />
              <Input
                label="Estimasi HPP (IDR)"
                type="number"
                value={pHpp}
                onChange={(e) => setPHpp(e.target.value)}
              />
              <Input
                label="Stok Awal (pcs)"
                type="number"
                value={pStock}
                onChange={(e) => setPStock(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Simpan Produk
              </Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </AppShell>
  );
}
