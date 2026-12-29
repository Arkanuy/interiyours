"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bookmark,
  Building2,
  CheckCircle2,
  Heart,
  Home,
  Leaf,
  Move,
  ShoppingBag,
  Sparkles,
  Sun,
  Trash2,
  Type,
} from "lucide-react";
import {
  Button,
  Input,
  InteriyoursLogo,
  Modal,
  PageTransition,
  Tabs,
  Textarea,
  useConfirm,
} from "@/components/ui";
import { formatDate, formatRupiah } from "@/lib/utils";

interface CatalogProduct {
  productType: string;
  skuMatch: string;
  name: string;
  subtitle: string;
  baseImage: string;
  basePrice: number;
  customFee: number;
}

interface PlacedSticker {
  id: string;
  motif: "daun" | "hati" | "matahari" | "rumah" | "bintang";
  label: string;
  x: number; // percentage 10..90
  y: number; // percentage 10..90
  scale: number; // 0.7..1.6
  color: string;
}

interface SavedDesignRow {
  id: string;
  customerName: string;
  customerPhone: string | null;
  productType: string;
  productName: string;
  baseImage: string;
  stickersJson: string;
  customText: string | null;
  totalPrice: number;
  notes: string | null;
  createdAt: string;
}

const DEFAULT_CATALOG: CatalogProduct[] = [
  {
    productType: "JAM_EFRA",
    skuMatch: "EFRA-ABS-1",
    name: "Jam Dinding Kayu EFRA Oak",
    subtitle: "Diameter 29 cm · Kayu solid & mesin jam senyap",
    baseImage: "/3d-assets/3D_Jam_Dinding_EFRA_Oak.png",
    basePrice: 185000,
    customFee: 25000,
  },
  {
    productType: "CERMIN_ARC",
    skuMatch: "CC-B-40-HT",
    name: "Cermin Dinding Arc Endless Blue",
    subtitle: "Bingkai lengkung artisan · Kaca cermin 5 mm jernih",
    baseImage: "/3d-assets/3D_Cermin_Arc_EndlessBlue.png",
    basePrice: 285000,
    customFee: 35000,
  },
  {
    productType: "KURSI_JATI",
    skuMatch: "KY-1",
    name: "Aksen Kayu & Kursi Villa Jati",
    subtitle: "Finishing natural halus · Cocok untuk ruang tamu & kafe",
    baseImage: "/3d-assets/3D_Kursi_Villa_Jati.png",
    basePrice: 450000,
    customFee: 50000,
  },
];

const MOTIFS: Array<{
  id: PlacedSticker["motif"];
  label: string;
  color: string;
}> = [
  { id: "daun", label: "Daun Botani", color: "#1D6847" },
  { id: "hati", label: "Hati / Pernikahan", color: "#A82E2A" },
  { id: "matahari", label: "Surya Hangat", color: "#935A1A" },
  { id: "rumah", label: "Rumah Baru", color: "#2C5E66" },
  { id: "bintang", label: "Aksen Bintang", color: "#142629" },
];

function StickerIcon({
  motif,
  color,
  size = 28,
}: {
  motif: PlacedSticker["motif"];
  color: string;
  size?: number;
}) {
  const props = { style: { color, width: size, height: size }, "aria-hidden": true as const };
  if (motif === "daun") return <Leaf {...props} />;
  if (motif === "hati") return <Heart {...props} />;
  if (motif === "matahari") return <Sun {...props} />;
  if (motif === "rumah") return <Home {...props} />;
  return <Sparkles {...props} />;
}

export default function CustomerCustomStudioPage() {
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = React.useState("studio");
  const [catalog, setCatalog] = React.useState<CatalogProduct[]>(DEFAULT_CATALOG);
  const [savedDesigns, setSavedDesigns] = React.useState<SavedDesignRow[]>([]);
  const [selectedType, setSelectedType] = React.useState("JAM_EFRA");

  // Customizer live state
  const [stickers, setStickers] = React.useState<PlacedSticker[]>([]);
  const [selectedStickerId, setSelectedStickerId] = React.useState<string | null>(null);
  const [customText, setCustomText] = React.useState("Home Sweet Home");
  const [textColor, setTextColor] = React.useState("#142629");
  const [textY, setTextY] = React.useState(78);

  // Dragging ref
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const [draggingId, setDraggingId] = React.useState<string | null>(null);

  // Save / Order / B2B Modals
  const [modalMode, setModalMode] = React.useState<
    null | "save_design" | "submit_order" | "submit_b2b"
  >(null);
  const [customerName, setCustomerName] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [shippingAddress, setShippingAddress] = React.useState("");
  const [orderQty, setOrderQty] = React.useState("1");
  const [orderNotes, setOrderNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const loadStudio = React.useCallback(async () => {
    try {
      const res = await fetch("/api/custom");
      if (!res.ok) return;
      const json = (await res.json()) as {
        catalog?: CatalogProduct[];
        savedDesigns?: SavedDesignRow[];
      };
      if (json.catalog && json.catalog.length > 0) setCatalog(json.catalog);
      if (json.savedDesigns) setSavedDesigns(json.savedDesigns);
    } catch {
      // Fallback to default catalog
    }
  }, []);

  React.useEffect(() => {
    void loadStudio();
  }, [loadStudio]);

  const activeProduct =
    catalog.find((c) => c.productType === selectedType) ?? catalog[0];

  const hasCustomization = stickers.length > 0 || customText.trim().length > 0;
  const estimatedUnitPrice =
    activeProduct.basePrice + (hasCustomization ? activeProduct.customFee : 0);

  const addSticker = (motifItem: (typeof MOTIFS)[number]) => {
    const id = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const next: PlacedSticker = {
      id,
      motif: motifItem.id,
      label: motifItem.label,
      x: 50,
      y: 38,
      scale: 1,
      color: motifItem.color,
    };
    setStickers((prev) => [...prev, next]);
    setSelectedStickerId(id);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingId || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = Math.min(90, Math.max(10, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(90, Math.max(10, ((e.clientY - rect.top) / rect.height) * 100));
    setStickers((prev) =>
      prev.map((s) => (s.id === draggingId ? { ...s, x, y } : s))
    );
  };

  const selectedSticker = stickers.find((s) => s.id === selectedStickerId) ?? null;

  const openModal = (mode: "save_design" | "submit_order" | "submit_b2b") => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setOrderQty(mode === "submit_b2b" ? "20" : "1");
    setModalMode(mode);
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirm({ title: "Kirim permintaan kustom ini?", description: "Desain atau pesanan Anda akan langsung diteruskan ke tim Interiyours.", confirmLabel: "Ya, Kirim" });
    if (!ok) return;

    if (!modalMode) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: modalMode,
          customerName,
          customerPhone,
          shippingAddress,
          productType: activeProduct.productType,
          stickersJson: JSON.stringify(stickers),
          customText,
          qty: Number(orderQty) || 1,
          notes: orderNotes,
        }),
      });
      const json = (await res.json()) as {
        orderCode?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Gagal mengirim permintaan.");

      if (modalMode === "save_design") {
        setSuccessMsg("Desain Anda berhasil disimpan ke galeri Desain Tersimpan.");
      } else if (modalMode === "submit_b2b") {
        setSuccessMsg(
          `Permintaan grosir B2B tercatat (${json.orderCode}). Tim studio kami akan segera menghubungi Anda via WhatsApp.`
        );
      } else {
        setSuccessMsg(
          `Pesanan kustom Anda tercatat dengan kode ${json.orderCode}. Tim studio akan mengonfirmasi pratinjau sebelum produksi.`
        );
      }

      setModalMode(null);
      setOrderNotes("");
      await loadStudio();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  };

  const loadSavedDesign = (d: SavedDesignRow) => {
    setSelectedType(d.productType);
    setCustomText(d.customText ?? "");
    try {
      const parsed = JSON.parse(d.stickersJson) as PlacedSticker[];
      setStickers(Array.isArray(parsed) ? parsed : []);
    } catch {
      setStickers([]);
    }
    setActiveTab("studio");
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-text-primary">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b border-border bg-brand-dark text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/custom" className="shrink-0">
            <InteriyoursLogo theme="dark" size="sm" />
          </Link>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="accent"
              onClick={() => openModal("submit_b2b")}
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              Grosir / B2B
            </Button>
            <Link
              href="/login"
              className="rounded-md border border-white/20 px-3 py-1.5 text-xs font-medium text-[#D4E1E3] hover:bg-white/10 hover:text-white transition-colors"
            >
              Masuk Tim
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <PageTransition className="min-w-0 max-w-full space-y-6">
          {/* Hero Intro */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
                Studio Kustom Dekorasi Kayu
              </h1>
              <p className="mt-1.5 text-sm text-text-secondary">
                Pilih produk favorit Anda, tambahkan ukiran nama atau motif pilihan, lalu lihat langsung hasilnya sebelum diproduksi oleh pengrajin kami.
              </p>
            </div>
            <div className="min-w-0 max-w-full overflow-x-auto">
              <Tabs
                layoutId="custom-studio-tabs"
                activeId={activeTab}
                onChange={setActiveTab}
                items={[
                  { id: "studio", label: "Studio Desain" },
                  {
                    id: "saved",
                    label: "Desain Tersimpan",
                    count: savedDesigns.length,
                  },
                ]}
              />
            </div>
          </div>

          {successMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-status-success/40 bg-[#E2F3EC] px-4 py-3 text-sm text-[#155339]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {activeTab === "studio" ? (
            <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left 7 cols: Interactive 3D Product Canvas */}
              <div className="min-w-0 space-y-4 lg:col-span-7">
                {/* Product Switcher */}
                <div className="grid grid-cols-3 gap-2.5">
                  {catalog.map((prod) => {
                    const isSelected = prod.productType === activeProduct.productType;
                    return (
                      <button
                        key={prod.productType}
                        type="button"
                        onClick={() => setSelectedType(prod.productType)}
                        className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                          isSelected
                            ? "border-action-primary bg-[#E3F0F2]/70"
                            : "border-border bg-surface hover:bg-subtle/50"
                        }`}
                      >
                        <span className="text-xs font-semibold text-text-primary line-clamp-1">
                          {prod.name}
                        </span>
                        <span className="mt-0.5 text-xs font-medium tabular-nums text-action-primary">
                          {formatRupiah(prod.basePrice)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Live 3D Interactive Stage */}
                <div
                  ref={stageRef}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={() => setDraggingId(null)}
                  onPointerLeave={() => setDraggingId(null)}
                  className="relative aspect-square w-full overflow-hidden rounded-xl border border-border bg-surface shadow-card select-none touch-none sm:aspect-[4/3]"
                >
                  <img
                    src={activeProduct.baseImage}
                    alt={activeProduct.name}
                    fetchPriority="high"
                    width={800}
                    height={600}
                    className="h-full w-full object-contain p-6 pointer-events-none"
                  />

                  {/* Draggable Placed Stickers */}
                  {stickers.map((stk) => {
                    const isSel = stk.id === selectedStickerId;
                    return (
                      <button
                        key={stk.id}
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedStickerId(stk.id);
                          setDraggingId(stk.id);
                        }}
                        style={{
                          left: `${stk.x}%`,
                          top: `${stk.y}%`,
                          transform: `translate(-50%, -50%) scale(${stk.scale})`,
                        }}
                        aria-label={`Geser motif ${stk.label}`}
                        className={`absolute cursor-grab active:cursor-grabbing rounded-full bg-surface/85 p-2 shadow-card transition-shadow ${
                          isSel
                            ? "ring-2 ring-action-primary"
                            : "hover:ring-1 hover:ring-border-input"
                        }`}
                      >
                        <StickerIcon motif={stk.motif} color={stk.color} size={30} />
                      </button>
                    );
                  })}

                  {/* Live Custom Text Engraving Preview */}
                  {customText.trim() && (
                    <div
                      style={{ top: `${textY}%`, color: textColor }}
                      className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md bg-surface/85 px-4 py-1.5 text-center font-script text-xl font-semibold shadow-card max-w-[85%] truncate"
                    >
                      {customText}
                    </div>
                  )}

                  <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-md border border-border bg-surface/95 px-2.5 py-1 text-xs text-text-secondary">
                    <Move className="h-3.5 w-3.5 text-action-primary" />
                    Geser motif langsung pada pratinjau
                  </div>
                </div>
              </div>

              {/* Right 5 cols: Controls & Order CTA */}
              <div className="min-w-0 space-y-4 lg:col-span-5">
                <div className="rounded-xl border border-border bg-surface p-5 shadow-card space-y-5">
                  <div>
                    <h2 className="text-lg font-semibold text-text-primary">
                      {activeProduct.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      {activeProduct.subtitle}
                    </p>
                  </div>

                  {/* Custom Text Section */}
                  <div className="space-y-3 border-t border-border pt-4">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                      <Type className="h-3.5 w-3.5 text-action-primary" />
                      Tulisan Grafir / Nama
                    </div>
                    <Input
                      label="Teks Pilihan (contoh: nama pasangan, tanggal, nama kafe)"
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                      placeholder="Ketik tulisan kustom di sini..."
                      maxLength={40}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-text-secondary">Warna:</span>
                        {["#142629", "#935A1A", "#2C5E66", "#8B2320"].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setTextColor(c)}
                            aria-label={`Pilih warna ${c}`}
                            style={{ backgroundColor: c }}
                            className={`h-6 w-6 rounded-full border-2 ${
                              textColor === c
                                ? "border-action-primary ring-2 ring-action-primary/30"
                                : "border-white"
                            }`}
                          />
                        ))}
                      </div>
                      <label className="flex items-center gap-2 text-xs text-text-secondary">
                        Posisi:
                        <input
                          type="range"
                          min={20}
                          max={86}
                          value={textY}
                          onChange={(e) => setTextY(Number(e.target.value))}
                          className="w-24 accent-action-primary"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Motif Stickers */}
                  <div className="space-y-3 border-t border-border pt-4">
                    <div className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                      Tambah Motif Ornamen
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {MOTIFS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => addSticker(m)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-canvas/70 px-3 py-1.5 text-xs font-medium text-text-primary hover:border-action-primary hover:bg-surface transition-colors"
                        >
                          <StickerIcon motif={m.id} color={m.color} size={15} />
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {selectedSticker && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas/60 px-3 py-2 text-xs">
                        <span className="font-medium text-text-primary">
                          Ukuran {selectedSticker.label}:
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0.7}
                            max={1.6}
                            step={0.1}
                            value={selectedSticker.scale}
                            onChange={(e) => {
                              const sc = Number(e.target.value);
                              setStickers((prev) =>
                                prev.map((s) =>
                                  s.id === selectedSticker.id ? { ...s, scale: sc } : s
                                )
                              );
                            }}
                            className="w-24 accent-action-primary"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setStickers((prev) =>
                                prev.filter((s) => s.id !== selectedSticker.id)
                              );
                              setSelectedStickerId(null);
                            }}
                            aria-label="Hapus motif terpilih"
                            className="rounded-sm p-1 text-status-danger hover:bg-[#FCE8E7]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Price & Actions */}
                  <div className="space-y-3 border-t border-border pt-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs text-text-secondary">
                        Estimasi Harga Satuan
                      </span>
                      <span className="text-2xl font-bold tabular-nums text-text-primary">
                        {formatRupiah(estimatedUnitPrice)}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary">
                      Termasuk kayu pilihan, finishing halus, dan kemasan aman.
                      {hasCustomization
                        ? ` Termasuk biaya kustom ${formatRupiah(activeProduct.customFee)}.`
                        : ""}
                    </p>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Button
                        variant="secondary"
                        onClick={() => openModal("save_design")}
                      >
                        <Bookmark className="h-4 w-4" aria-hidden="true" />
                        Simpan Desain
                      </Button>
                      <Button
                        variant="primary"
                        onClick={() => openModal("submit_order")}
                      >
                        <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                        Pesan Sekarang
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Saved Designs Gallery */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {savedDesigns.length === 0 ? (
                <div className="col-span-full rounded-xl border border-border bg-surface p-10 text-center text-sm text-text-secondary">
                  Belum ada desain tersimpan. Buat desain pertama Anda di tab Studio Desain.
                </div>
              ) : (
                savedDesigns.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-card"
                  >
                    <div className="relative aspect-[4/3] bg-canvas/60">
                      <img
                        src={d.baseImage}
                        alt={d.productName}
                        width={400}
                        height={300}
                        className="h-full w-full object-contain p-4"
                      />
                      {d.customText && (
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-md bg-surface/90 px-3 py-1 font-script text-base font-semibold text-brand-dark shadow-card max-w-[85%] truncate">
                          {d.customText}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                      <div>
                        <h3 className="text-sm font-semibold text-text-primary">
                          {d.productName}
                        </h3>
                        <p className="mt-0.5 text-xs text-text-secondary">
                          Oleh {d.customerName} · {formatDate(d.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center justify-between border-t border-border pt-3">
                        <span className="text-sm font-bold tabular-nums text-text-primary">
                          {formatRupiah(d.totalPrice)}
                        </span>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => loadSavedDesign(d)}
                        >
                          Buka di Studio
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Save / Order / B2B Modal */}
          <Modal
            open={Boolean(modalMode)}
            onClose={() => setModalMode(null)}
            title={
              modalMode === "save_design"
                ? "Simpan Desain ke Galeri"
                : modalMode === "submit_b2b"
                ? "Ajukan Pesanan Grosir / B2B"
                : "Kirim Pesanan Kustom"
            }
            description={
              modalMode === "save_design"
                ? "Simpan rancangan Anda agar dapat dibuka kembali kapan saja."
                : "Tim studio kami akan menghubungi Anda untuk konfirmasi akhir sebelum proses produksi dimulai."
            }
          >
            <form onSubmit={handleSubmitModal} className="space-y-3">
              {errorMsg && (
                <div className="rounded-lg border border-status-danger/40 bg-[#FCE8E7] px-3 py-2 text-xs text-[#8B2320]">
                  {errorMsg}
                </div>
              )}
              <Input
                label="Nama Lengkap / Nama Usaha"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Contoh: Rina Wijaya / Kopi Senja"
              />
              <Input
                label="Nomor WhatsApp"
                required={modalMode !== "save_design"}
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
              />
              {modalMode !== "save_design" && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input
                      label={
                        modalMode === "submit_b2b"
                          ? "Jumlah Pesanan Grosir (pcs)"
                          : "Jumlah Pesanan (pcs)"
                      }
                      type="number"
                      min={modalMode === "submit_b2b" ? 5 : 1}
                      value={orderQty}
                      onChange={(e) => setOrderQty(e.target.value)}
                    />
                    <Input
                      label="Kota / Alamat Pengiriman"
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Contoh: Bandung / Jakarta Selatan"
                    />
                  </div>
                  <Textarea
                    label="Catatan Tambahan (Opsional)"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Contoh: Butuh selesai sebelum tanggal 20, minta bungkus kado."
                  />
                  <div className="flex items-center justify-between rounded-lg bg-subtle/60 px-4 py-3 text-sm">
                    <span className="text-text-secondary">Estimasi Total</span>
                    <span className="font-bold tabular-nums text-text-primary">
                      {formatRupiah(estimatedUnitPrice * Math.max(1, Number(orderQty) || 1))}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setModalMode(null)}
                >
                  Batal
                </Button>
                <Button type="submit" variant="primary" loading={submitting}>
                  {modalMode === "save_design"
                    ? "Simpan Desain"
                    : modalMode === "submit_b2b"
                    ? "Kirim Permintaan Grosir"
                    : "Kirim Pesanan Kustom"}
                </Button>
              </div>
            </form>
          </Modal>
        </PageTransition>
      </main>
    </div>
  );
}
