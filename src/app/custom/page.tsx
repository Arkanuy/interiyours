"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Bookmark,
  CheckCircle2,
  Palette,
  PackageCheck,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import {
  Button,
  Input,
  InteriyoursLogo,
  Modal,
  PageTransition,
  Select,
  Textarea,
  useConfirm,
} from "@/components/ui";
import { cn, formatDate, formatRupiah } from "@/lib/utils";

interface AtelierRow {
  0: string; // variant label
  1: number | null; // price
  2: number; // catalog page index
}

interface AtelierProduct {
  name: string;
  model: string;
  page: string;
  cat: "Jam" | "Cermin" | "Furniture";
  rows: AtelierRow[];
}

interface SavedDesignRow {
  id: string;
  customerName: string;
  productType: string;
  productName: string;
  baseImage: string;
  customText: string | null;
  totalPrice: number;
  createdAt: string;
}

const COLOR_THEMES = [
  { id: "default", name: "Original", frame: "#172B2E", dial: "#FFFFFF" },
  { id: "laguna", name: "Laguna", frame: "#172B2E", dial: "#6F9FA6" },
  { id: "terakota", name: "Terakota", frame: "#8B5237", dial: "#F5F2EB" },
  { id: "senja", name: "Senja", frame: "#172B2E", dial: "#C6955A" },
];

const FRAME_SWATCHES = [
  { name: "Dark Teal", hex: "#172B2E" },
  { name: "Hitam", hex: "#1E2426" },
  { name: "Teal", hex: "#4B7C84" },
  { name: "Terakota", hex: "#8B5237" },
  { name: "Oak Hangat", hex: "#B87E3E" },
  { name: "H. Army", hex: "#5C735B" },
  { name: "Putih", hex: "#F7F6F2" },
  { name: "Endless Blue", hex: "#2A4E85" },
];

const TEXT_SWATCHES = [
  "#111D20",
  "#2C5E66",
  "#935A1A",
  "#FFFFFF",
  "#8B2E2E",
  "#2A4E85",
];

const FALLBACK_CATALOG: AtelierProduct[] = [
  {
    name: "EFRA Custom",
    model: "Studio",
    page: "Jam 11",
    cat: "Jam",
    rows: [
      ["Logo · Putih", 200000, 69],
      ["Template · Biru", 200000, 70],
      ["Template · H. Army", 200000, 70],
    ],
  },
  {
    name: "Cermin Arc",
    model: "Arc",
    page: "Cermin 3–4",
    cat: "Cermin",
    rows: [
      ["M 35×55 · Hitam", 224900, 0],
      ["L 40×60 · Cokelat", 248900, 1],
    ],
  },
  {
    name: "Kursi Villa",
    model: "Villa",
    page: "Furniture 4",
    cat: "Furniture",
    rows: [
      ["Jati · Tanpa jok", 145000, 51],
      ["Jati · Jok Cokelat", 210000, 53],
    ],
  },
];

export default function CustomerCustomStudioPage() {
  const confirm = useConfirm();
  const [catalog, setCatalog] = React.useState<AtelierProduct[]>(FALLBACK_CATALOG);
  const [savedDesigns, setSavedDesigns] = React.useState<SavedDesignRow[]>([]);
  const [activeCat, setActiveCat] = React.useState<"Jam" | "Cermin" | "Furniture">("Jam");
  const [selectedModel, setSelectedModel] = React.useState<string>("Studio");
  const [variantIdx, setVariantIdx] = React.useState<number>(0);
  const [step, setStep] = React.useState<"produk" | "warna" | "desain">("produk");
  const [viewTab, setViewTab] = React.useState<"studio" | "saved">("studio");

  // Customization state
  const [frameColor, setFrameColor] = React.useState<string>("#172B2E");
  const [dialColor, setDialColor] = React.useState<string>("#FFFFFF");
  const [customText, setCustomText] = React.useState<string>("Home Sweet Home");
  const [textColor, setTextColor] = React.useState<string>("#111D20");
  const [textFont, setTextFont] = React.useState<"sans" | "serif" | "script">("script");
  const [textY, setTextY] = React.useState<number>(72);
  const [logoDataUrl, setLogoDataUrl] = React.useState<string | null>(null);
  const [logoName, setLogoName] = React.useState<string>("");
  const [qty, setQty] = React.useState<number>(1);

  // Modal state
  const [modalMode, setModalMode] = React.useState<"save_design" | "submit_order" | "submit_b2b" | null>(null);
  const [customerName, setCustomerName] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [shippingAddress, setShippingAddress] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/atelier-assets/catalog.json")
      .then((r) => r.json())
      .then((list: AtelierProduct[]) => {
        if (Array.isArray(list) && list.length > 0) setCatalog(list);
      })
      .catch(() => undefined);

    fetch("/api/custom")
      .then((r) => r.json())
      .then((data: { savedDesigns?: SavedDesignRow[] }) => {
        if (Array.isArray(data.savedDesigns)) setSavedDesigns(data.savedDesigns);
      })
      .catch(() => undefined);
  }, []);

  const catProducts = React.useMemo(
    () => catalog.filter((p) => p.cat === activeCat),
    [catalog, activeCat]
  );

  const activeProduct =
    catalog.find((p) => p.model === selectedModel) ??
    catProducts[0] ??
    catalog[0];

  const activeVariant =
    activeProduct.rows[variantIdx] ?? activeProduct.rows[0] ?? ["Standar", 200000, 0];

  const unitPrice = activeVariant[1] ?? 200000;
  const totalPrice = unitPrice * qty;
  const previewImg = `/atelier-assets/${activeProduct.model}.png`;

  const handleSelectCat = (cat: "Jam" | "Cermin" | "Furniture") => {
    setActiveCat(cat);
    const first = catalog.find((p) => p.cat === cat);
    if (first) {
      setSelectedModel(first.model);
      setVariantIdx(0);
    }
  };

  const handleSelectProduct = (model: string) => {
    const found = catalog.find((p) => p.model === model);
    if (found) {
      setActiveCat(found.cat);
      setSelectedModel(found.model);
      setVariantIdx(0);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Ukuran file logo maksimal 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogoDataUrl(String(reader.result));
      setLogoName(file.name);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleReset = () => {
    setFrameColor("#172B2E");
    setDialColor("#FFFFFF");
    setCustomText("");
    setLogoDataUrl(null);
    setLogoName("");
    setQty(1);
    setTextY(72);
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalMode) return;
    const ok = await confirm({
      title:
        modalMode === "save_design"
          ? "Simpan desain ini?"
          : modalMode === "submit_b2b"
            ? "Ajukan penawaran grosir?"
            : "Kirim pesanan kustom ini?",
      description: `${activeProduct.name} (${activeVariant[0]}) · ${qty} unit · ${formatRupiah(totalPrice)}`,
      confirmLabel: "Ya, Kirim",
    });
    if (!ok) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: modalMode,
          customerName,
          customerPhone,
          shippingAddress,
          productType: activeProduct.model,
          productName: `${activeProduct.name} — ${activeVariant[0]}`,
          baseImage: previewImg,
          basePrice: unitPrice,
          customText,
          qty,
          notes: [
            `Frame: ${frameColor}`,
            `Dial: ${dialColor}`,
            logoName ? `Logo: ${logoName}` : null,
            notes.trim() || null,
          ]
            .filter(Boolean)
            .join(" | "),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        orderCode?: string;
        design?: SavedDesignRow;
      };
      if (!res.ok) throw new Error(data.error ?? "Gagal mengirim permintaan.");

      if (data.design) {
        setSavedDesigns((prev) => [data.design!, ...prev]);
      }
      setToast(
        modalMode === "save_design"
          ? "Desain berhasil disimpan ke galeri Desain Tersimpan."
          : `Permintaan terkirim (${data.orderCode ?? "OK"}). Tim kami akan segera menghubungi Anda.`
      );
      setModalMode(null);
      setCustomerName("");
      setCustomerPhone("");
      setShippingAddress("");
      setNotes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  };

  const quickCollections = React.useMemo(
    () =>
      [
        catalog.find((p) => p.model === "ABS"),
        catalog.find((p) => p.model === "Arc"),
        catalog.find((p) => p.model === "Villa"),
        catalog.find((p) => p.model === "RakCermin"),
      ].filter(Boolean) as AtelierProduct[],
    [catalog]
  );

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-text-primary">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-border bg-brand-dark px-4 py-3 text-white sm:px-6">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-3">
          <Link href="/custom" className="shrink-0">
            <InteriyoursLogo theme="dark" variant="horizontal" size="sm" />
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewTab("studio")}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                viewTab === "studio"
                  ? "bg-[#243F44] text-white"
                  : "text-[#D4E1E3] hover:bg-white/10"
              )}
            >
              Studio 3D
            </button>
            <button
              type="button"
              onClick={() => setViewTab("saved")}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                viewTab === "saved"
                  ? "bg-[#243F44] text-white"
                  : "text-[#D4E1E3] hover:bg-white/10"
              )}
            >
              Desain saya ({savedDesigns.length})
            </button>
            <Link
              href="/login"
              className="rounded-md border border-white/20 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/10"
            >
              Masuk Tim
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 lg:py-8">
        <PageTransition>
          {toast && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-status-success/40 bg-[#E2F3EC] px-4 py-3 text-sm font-medium text-[#155339]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{toast}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-xs underline"
              >
                Tutup
              </button>
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-xl border border-status-danger/40 bg-[#FBEAEA] px-4 py-3 text-sm font-medium text-status-danger">
              {error}
            </div>
          )}

          {viewTab === "saved" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-text-primary">
                    Desain Tersimpan
                  </h1>
                  <p className="text-sm text-text-secondary">
                    Pilih kembali desain kustom yang pernah Anda simpan.
                  </p>
                </div>
                <Button onClick={() => setViewTab("studio")}>
                  Kembali ke Studio
                </Button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {savedDesigns.map((d) => (
                  <div
                    key={d.id}
                    className="overflow-hidden rounded-xl border border-border bg-surface shadow-card"
                  >
                    <div className="flex h-48 items-center justify-center bg-subtle/60 p-4">
                      <img
                        src={d.baseImage}
                        alt={d.productName}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="space-y-1 p-4">
                      <h3 className="text-sm font-semibold text-text-primary">
                        {d.productName}
                      </h3>
                      <p className="text-xs text-text-secondary">
                        Oleh {d.customerName} · {formatDate(d.createdAt)}
                      </p>
                      {d.customText && (
                        <p className="text-xs font-medium text-action-primary">
                          Tulisan: &ldquo;{d.customText}&rdquo;
                        </p>
                      )}
                      <div className="pt-2 text-base font-bold text-text-primary tabular-nums">
                        {formatRupiah(d.totalPrice)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Studio Header */}
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-action-primary">
                    Studio Desain 3D
                  </p>
                  <h1 className="mt-1 text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
                    {activeProduct.name}
                  </h1>
                  <p className="mt-1 text-sm text-text-secondary">
                    {activeProduct.cat} · {activeVariant[0]} ({activeProduct.page})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={handleReset}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setModalMode("submit_b2b")}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Grosir / B2B
                  </Button>
                </div>
              </div>

              {/* Main 12-Col Studio Workspace */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left: Interactive 3D Product Canvas */}
                <div className="min-w-0 lg:col-span-7">
                  <div className="relative overflow-hidden rounded-xl border border-border bg-surface shadow-card">
                    <div className="flex items-center justify-between border-b border-border px-4 py-2.5 text-xs text-text-secondary">
                      <span>Pratinjau Studio · Tampak Depan</span>
                      <span className="font-mono text-text-primary">
                        {activeProduct.model}.glb
                      </span>
                    </div>

                    <div
                      className="relative flex min-h-[380px] items-center justify-center overflow-hidden p-8 sm:min-h-[460px]"
                      style={{
                        background:
                          "radial-gradient(circle at 50% 42%, #FFFFFF 0%, #EFECE4 68%, #E4DFD3 100%)",
                      }}
                    >
                      <motion.div
                        key={activeProduct.model}
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.25 }}
                        className="relative flex max-h-[360px] max-w-[360px] items-center justify-center"
                      >
                        <img
                          src={previewImg}
                          alt={activeProduct.name}
                          className="max-h-[340px] w-auto object-contain drop-shadow-xl"
                        />

                        {/* Uploaded Logo Overlay */}
                        {logoDataUrl && (
                          <div className="pointer-events-none absolute top-[26%] flex items-center justify-center">
                            <img
                              src={logoDataUrl}
                              alt="Logo kustom"
                              className="h-14 w-14 rounded-md object-contain shadow-sm"
                            />
                          </div>
                        )}

                        {/* Live Engraving Text Overlay */}
                        {customText.trim() && (
                          <div
                            className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-md bg-white/70 px-3 py-1 text-center backdrop-blur-[2px]"
                            style={{ top: `${textY}%` }}
                          >
                            <span
                              className={cn(
                                "whitespace-nowrap text-lg font-semibold",
                                textFont === "script" && "font-script text-2xl",
                                textFont === "serif" && "font-serif tracking-wide",
                                textFont === "sans" && "font-sans tracking-wide"
                              )}
                              style={{ color: textColor }}
                            >
                              {customText}
                            </span>
                          </div>
                        )}
                      </motion.div>

                      {/* Color Swatch Badge */}
                      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg border border-border bg-surface/95 px-3 py-1.5 text-xs shadow-sm">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: frameColor }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: dialColor }}
                        />
                        <span className="font-medium text-text-primary">
                          {activeVariant[0]}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: 3-Step Atelier Configurator */}
                <div className="min-w-0 lg:col-span-5">
                  <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
                    {/* 3-Step Tabs */}
                    <div className="mb-5 grid grid-cols-3 border-b border-border">
                      {[
                        { id: "produk", label: "01 Produk", Icon: ShoppingBag },
                        { id: "warna", label: "02 Warna", Icon: Palette },
                        { id: "desain", label: "03 Nama & logo", Icon: Type },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            setStep(t.id as "produk" | "warna" | "desain")
                          }
                          className={cn(
                            "flex items-center justify-center gap-1.5 border-b-2 pb-2.5 text-xs font-semibold transition-colors sm:text-sm",
                            step === t.id
                              ? "border-brand-dark text-text-primary"
                              : "border-transparent text-text-secondary hover:text-text-primary"
                          )}
                        >
                          <t.Icon className="h-3.5 w-3.5" />
                          <span className="truncate">{t.label}</span>
                        </button>
                      ))}
                    </div>

                    {step === "produk" && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-3 gap-2">
                          {(["Jam", "Cermin", "Furniture"] as const).map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => handleSelectCat(cat)}
                              className={cn(
                                "rounded-lg border px-3 py-2 text-sm font-semibold transition-colors",
                                activeCat === cat
                                  ? "border-brand-dark bg-brand-dark text-white"
                                  : "border-border bg-canvas text-text-primary hover:bg-subtle"
                              )}
                            >
                              {cat}
                            </button>
                          ))}
                        </div>

                        <Select
                          label="Produk"
                          value={activeProduct.model}
                          onChange={(e) => handleSelectProduct(e.target.value)}
                        >
                          {catProducts.map((p) => (
                            <option key={p.model} value={p.model}>
                              {p.name}
                            </option>
                          ))}
                        </Select>

                        <Select
                          label="Varian katalog"
                          value={String(variantIdx)}
                          onChange={(e) => setVariantIdx(Number(e.target.value))}
                        >
                          {activeProduct.rows.map((r, idx) => (
                            <option key={`${r[0]}-${idx}`} value={String(idx)}>
                              {`${r[0]} — ${r[1] ? formatRupiah(r[1]) : "Tanya admin"}`}
                            </option>
                          ))}
                        </Select>

                        <div className="flex gap-2 pt-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setStep("warna")}
                          >
                            Pilih warna →
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setStep("desain")}
                          >
                            + Nama & logo
                          </Button>
                        </div>
                      </div>
                    )}

                    {step === "warna" && (
                      <div className="space-y-5">
                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                            Tema Warna Cepat
                          </p>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {COLOR_THEMES.map((th) => (
                              <button
                                key={th.id}
                                type="button"
                                onClick={() => {
                                  setFrameColor(th.frame);
                                  setDialColor(th.dial);
                                }}
                                className="flex flex-col items-center gap-1.5 rounded-lg border border-border bg-canvas p-2 hover:bg-subtle"
                              >
                                <div className="flex h-6 w-full overflow-hidden rounded">
                                  <span
                                    className="flex-1"
                                    style={{ backgroundColor: th.frame }}
                                  />
                                  <span
                                    className="flex-1"
                                    style={{ backgroundColor: th.dial }}
                                  />
                                </div>
                                <span className="text-xs font-medium text-text-primary">
                                  {th.name}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                            Warna Frame ({frameColor})
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {FRAME_SWATCHES.map((s) => (
                              <button
                                key={s.hex}
                                type="button"
                                title={s.name}
                                onClick={() => setFrameColor(s.hex)}
                                className={cn(
                                  "h-8 w-8 rounded-full border-2 transition-transform hover:scale-105",
                                  frameColor === s.hex
                                    ? "border-action-accent ring-2 ring-action-accent/30"
                                    : "border-border-input"
                                )}
                                style={{ backgroundColor: s.hex }}
                              />
                            ))}
                          </div>
                        </div>

                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                            Warna Dial / Bidang ({dialColor})
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {FRAME_SWATCHES.map((s) => (
                              <button
                                key={s.hex}
                                type="button"
                                title={s.name}
                                onClick={() => setDialColor(s.hex)}
                                className={cn(
                                  "h-8 w-8 rounded-full border-2 transition-transform hover:scale-105",
                                  dialColor === s.hex
                                    ? "border-action-accent ring-2 ring-action-accent/30"
                                    : "border-border-input"
                                )}
                                style={{ backgroundColor: s.hex }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {step === "desain" && (
                      <div className="space-y-4">
                        <Input
                          label="Nama atau tulisan"
                          value={customText}
                          onChange={(e) => setCustomText(e.target.value)}
                          placeholder="Contoh: Dipa & Ryan, Nama Kafe"
                        />

                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <span className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                              Logo sendiri (PNG/JPG/WebP, maks. 5 MB)
                            </span>
                            {logoDataUrl && (
                              <button
                                type="button"
                                onClick={() => {
                                  setLogoDataUrl(null);
                                  setLogoName("");
                                }}
                                className="inline-flex items-center gap-1 text-xs text-status-danger hover:underline"
                              >
                                <Trash2 className="h-3 w-3" /> Hapus logo
                              </button>
                            )}
                          </div>
                          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border-input bg-canvas px-4 py-3 text-sm font-medium text-text-primary hover:bg-subtle">
                            <Upload className="h-4 w-4 text-action-primary" />
                            <span>{logoName || "Pilih file logo"}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="sr-only"
                              onChange={handleLogoUpload}
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <Select
                            label="Gaya tulisan"
                            value={textFont}
                            onChange={(e) =>
                              setTextFont(
                                e.target.value as "sans" | "serif" | "script"
                              )
                            }
                          >
                            <option value="script">Script (Hangat)</option>
                            <option value="serif">Serif (Klasik)</option>
                            <option value="sans">Sans (Modern)</option>
                          </Select>
                          <div>
                            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                              Warna tulisan
                            </p>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {TEXT_SWATCHES.map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => setTextColor(c)}
                                  className={cn(
                                    "h-7 w-7 rounded-full border-2",
                                    textColor === c
                                      ? "border-action-accent"
                                      : "border-border-input"
                                  )}
                                  style={{ backgroundColor: c }}
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 flex justify-between text-xs font-medium text-text-secondary">
                            <span>Posisi tulisan vertikal</span>
                            <span className="font-mono">{textY}%</span>
                          </label>
                          <input
                            type="range"
                            min={18}
                            max={86}
                            value={textY}
                            onChange={(e) => setTextY(Number(e.target.value))}
                            className="w-full accent-action-primary"
                          />
                        </div>
                      </div>
                    )}

                    {/* Price & Primary Actions */}
                    <div className="mt-6 space-y-4 border-t border-border pt-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-text-secondary">
                            Jumlah
                          </span>
                          <div className="inline-flex items-center rounded-lg border border-border-input bg-canvas">
                            <button
                              type="button"
                              onClick={() => setQty((q) => Math.max(1, q - 1))}
                              className="px-3 py-1.5 text-sm font-bold text-text-primary hover:bg-subtle"
                            >
                              −
                            </button>
                            <span className="min-w-[2.5rem] text-center text-sm font-semibold tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => setQty((q) => q + 1)}
                              className="px-3 py-1.5 text-sm font-bold text-text-primary hover:bg-subtle"
                            >
                              +
                            </button>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-text-secondary">
                            Estimasi total
                          </p>
                          <p className="text-xl font-bold text-text-primary tabular-nums">
                            {formatRupiah(totalPrice)}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <Button
                          variant="secondary"
                          onClick={() => setModalMode("save_design")}
                        >
                          <Bookmark className="h-4 w-4" />
                          Simpan desain
                        </Button>
                        <Button onClick={() => setModalMode("submit_order")}>
                          <PackageCheck className="h-4 w-4" />
                          Ajukan pesanan →
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Koleksi Lainnya */}
              <div className="space-y-3 border-t border-border pt-6">
                <h2 className="text-xl font-bold text-text-primary">
                  Koleksi lainnya
                </h2>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {quickCollections.map((item) => (
                    <button
                      key={item.model}
                      type="button"
                      onClick={() => handleSelectProduct(item.model)}
                      className="flex flex-col items-center rounded-xl border border-border bg-surface p-4 text-center shadow-card transition-colors hover:border-action-primary"
                    >
                      <div className="flex h-28 w-full items-center justify-center rounded-lg bg-subtle/50 p-2">
                        <img
                          src={`/atelier-assets/${item.model}.png`}
                          alt={item.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <span className="mt-3 text-sm font-semibold text-text-primary">
                        {item.name}
                      </span>
                      <span className="text-xs text-text-secondary">
                        {item.cat} · {item.rows.length} varian
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </PageTransition>
      </main>

      {/* Save / Order / B2B Modal */}
      <Modal
        open={modalMode !== null}
        onClose={() => setModalMode(null)}
        title={
          modalMode === "save_design"
            ? "Simpan Desain Kustom"
            : modalMode === "submit_b2b"
              ? "Ajukan Penawaran Grosir / B2B"
              : "Ajukan Pesanan Kustom"
        }
        description={`${activeProduct.name} (${activeVariant[0]}) · ${qty} unit · ${formatRupiah(totalPrice)}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalMode(null)}>
              Batal
            </Button>
            <Button
              type="submit"
              form="custom-submit-form"
              loading={submitting}
            >
              {modalMode === "save_design" ? "Simpan" : "Kirim Pesanan"}
            </Button>
          </>
        }
      >
        <form
          id="custom-submit-form"
          onSubmit={handleSubmitModal}
          className="space-y-3"
        >
          <Input
            label="Nama lengkap"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Contoh: Nadia Kartika"
          />
          <Input
            label="No. WhatsApp"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="0812xxxxxxxx"
          />
          {modalMode !== "save_design" && (
            <Textarea
              label="Alamat pengiriman"
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              placeholder="Kota, kecamatan, alamat lengkap"
              rows={2}
            />
          )}
          <Textarea
            label="Catatan tambahan"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Detail warna khusus, tanggal acara, dll."
            rows={2}
          />
        </form>
      </Modal>
    </div>
  );
}
