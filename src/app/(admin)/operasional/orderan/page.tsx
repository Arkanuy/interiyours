"use client";

import * as React from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout";
import {
  Button,
  ChannelTag,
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
  useConfirm,
  type ColumnDef,
} from "@/components/ui";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/utils";
import { OpsPageHeader } from "../_components/OpsPageHeader";

interface OrderItemRow {
  id: string;
  productId: string;
  variantSku: string | null;
  productName: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
  customNotes: string | null;
}

interface OrderRow {
  id: string;
  orderCode: string;
  marketplaceOrderNo: string | null;
  channel: string;
  storeName: string;
  customerName: string;
  customerPhone: string | null;
  shippingAddress: string | null;
  courier: string | null;
  trackingNumber: string | null;
  totalAmount: number;
  status: string;
  isCustom: boolean;
  customResiSeparate: boolean;
  notes: string | null;
  targetShipDate: string | null;
  createdAt: string;
  items: OrderItemRow[];
  stpLini2Orders: Array<{
    stpL2: { id: string; stpCode: string; batch: string; status: string };
  }>;
}

interface ProductOption {
  id: string;
  sku: string;
  name: string;
  sellingPrice: number;
  variants: Array<{ id: string; sku: string; name: string; priceDelta: number }>;
}

const CHANNELS = [
  { value: "ALL", label: "Semua Kanal" },
  { value: "SHOPEE", label: "Shopee" },
  { value: "TOKOPEDIA", label: "Tokopedia" },
  { value: "TIKTOK_SHOP", label: "TikTok Shop" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "OFFLINE", label: "Studio Offline" },
];

const STATUSES = [
  { value: "ALL", label: "Semua Status" },
  { value: "BARU", label: "Baru" },
  { value: "MENUNGGU_STP", label: "Menunggu STP" },
  { value: "PROSES_LINI_2", label: "Proses Lini 2" },
  { value: "QC_PASS", label: "QC Lolos" },
  { value: "QC_REWORK", label: "Rework QC" },
  { value: "PACKING", label: "Packing" },
  { value: "SIAP_KIRIM", label: "Siap Kirim" },
  { value: "DIKIRIM", label: "Dikirim" },
  { value: "SELESAI", label: "Selesai" },
  { value: "DIBATALKAN", label: "Dibatalkan" },
];

const BATCH_SHORT: Record<string, string> = {
  B01: "Batch 1",
  B02: "Batch 2",
  T01: "Tambahan",
};

export default function OrderanPage() {
  const confirm = useConfirm();
  const [orders, setOrders] = React.useState<OrderRow[]>([]);
  const [products, setProducts] = React.useState<ProductOption[]>([]);
  const [counts, setCounts] = React.useState({
    semua: 0,
    aktif: 0,
    menunggu_stp: 0,
    riwayat: 0,
  });
  const [tab, setTab] = React.useState("semua");
  const [channel, setChannel] = React.useState("ALL");
  const [status, setStatus] = React.useState("ALL");
  const [q, setQ] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Drawer detail state
  const [selectedOrder, setSelectedOrder] = React.useState<OrderRow | null>(null);
  const [editStatus, setEditStatus] = React.useState("");
  const [editTracking, setEditTracking] = React.useState("");
  const [editCourier, setEditCourier] = React.useState("");
  const [editIsCustom, setEditIsCustom] = React.useState(false);
  const [editCustomResi, setEditCustomResi] = React.useState(false);
  const [savingDetail, setSavingDetail] = React.useState(false);

  // Manual order modal state
  const [createOpen, setCreateOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [formChannel, setFormChannel] = React.useState("WHATSAPP");
  const [formMpNo, setFormMpNo] = React.useState("");
  const [formCustomer, setFormCustomer] = React.useState("");
  const [formPhone, setFormPhone] = React.useState("");
  const [formAddress, setFormAddress] = React.useState("");
  const [formCourier, setFormCourier] = React.useState("SPX Express");
  const [formIsCustom, setFormIsCustom] = React.useState(false);
  const [formCustomResiSeparate, setFormCustomResiSeparate] = React.useState(false);
  const [formNotes, setFormNotes] = React.useState("");
  const [formItems, setFormItems] = React.useState<
    Array<{ productId: string; variantSku: string; qty: number; customNotes: string }>
  >([]);

  const loadOrders = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ tab, channel, status, q });
      const res = await fetch(`/api/operasional/orders?${params.toString()}`);
      const json = (await res.json()) as {
        orders: OrderRow[];
        counts: typeof counts;
        products: ProductOption[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat daftar pesanan.");
      setOrders(json.orders);
      setCounts(json.counts);
      setProducts(json.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [tab, channel, status, q]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void loadOrders();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("new") === "1") {
        const cust = sp.get("customer");
        const ch = sp.get("channel");
        const note = sp.get("notes");
        const customFlag = sp.get("custom") === "1";
        if (cust) setFormCustomer(cust);
        if (ch) setFormChannel(ch);
        if (note) setFormNotes(note);
        if (customFlag) setFormIsCustom(true);
        setCreateOpen(true);
      }
    }
  }, []);

  React.useEffect(() => {
    if (createOpen && formItems.length === 0 && products.length > 0) {
      setFormItems([
        { productId: products[0].id, variantSku: "", qty: 1, customNotes: "" },
      ]);
    }
  }, [createOpen, formItems.length, products]);

  const openCreateModal = () => {
    if (formItems.length === 0 && products.length > 0) {
      setFormItems([
        { productId: products[0].id, variantSku: "", qty: 1, customNotes: "" },
      ]);
    }
    setCreateOpen(true);
  };

  const openDetail = (order: OrderRow) => {
    setSelectedOrder(order);
    setEditStatus(order.status);
    setEditCourier(order.courier ?? "");
    setEditTracking(order.trackingNumber ?? "");
    setEditIsCustom(order.isCustom);
    setEditCustomResi(order.customResiSeparate);
  };

  const handleSaveDetail = async () => {
    if (!selectedOrder) return;
    const ok = await confirm({
      title: `Perbarui status ${selectedOrder.orderCode}?`,
      description: `Status pesanan akan diubah menjadi ${editStatus}${editTracking ? ` dengan resi ${editTracking}` : ""}.`,
      confirmLabel: "Ya, Simpan Perubahan",
    });
    if (!ok) return;
    setSavingDetail(true);
    try {
      const res = await fetch("/api/operasional/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedOrder.id,
          status: editStatus,
          courier: editCourier,
          trackingNumber: editTracking,
          isCustom: editIsCustom,
          customResiSeparate: editIsCustom && editCustomResi,
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan perubahan pesanan.");
      setSelectedOrder(null);
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSavingDetail(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCustomer.trim() || formItems.length === 0) return;
    const ok = await confirm({
      title: "Buat pesanan manual baru?",
      description: `Pesanan untuk ${formCustomer.trim()} (${formChannel}) dengan ${formItems.length} item akan disimpan.`,
      confirmLabel: "Ya, Buat Pesanan",
    });
    if (!ok) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/operasional/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: formChannel,
          marketplaceOrderNo: formMpNo,
          customerName: formCustomer,
          customerPhone: formPhone,
          shippingAddress: formAddress,
          courier: formCourier,
          isCustom: formIsCustom,
          customResiSeparate: formIsCustom && formCustomResiSeparate,
          notes: formNotes,
          items: formItems.map((it) => ({
            productId: it.productId,
            variantSku: it.variantSku || undefined,
            qty: Number(it.qty) || 1,
            customNotes: it.customNotes || undefined,
          })),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal membuat pesanan.");
      setCreateOpen(false);
      setFormCustomer("");
      setFormPhone("");
      setFormAddress("");
      setFormMpNo("");
      setFormNotes("");
      setFormIsCustom(false);
      setFormCustomResiSeparate(false);
      setFormItems([]);
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat pesanan.");
    } finally {
      setSubmitting(false);
    }
  };

  const estimatedTotal = React.useMemo(() => {
    return formItems.reduce((sum, item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod) return sum;
      const variant = prod.variants.find((v) => v.sku === item.variantSku);
      const price = prod.sellingPrice + (variant?.priceDelta ?? 0);
      return sum + price * (Number(item.qty) || 1);
    }, 0);
  }, [formItems, products]);

  // 4 Figma KPI metrics
  const allocatedCount = Math.max(0, counts.aktif - counts.menunggu_stp);

  // Exact Figma column order: NO PESANAN | TANGGAL PEMESANAN | NO RESI | MARKETPLACE | ALOKASI | STATUS | AKSI
  const columns: ColumnDef<OrderRow>[] = [
    {
      key: "orderCode",
      header: "NO PESANAN",
      sortable: true,
      sortValue: (r) => r.orderCode,
      render: (r) => (
        <div className="whitespace-nowrap">
          <div className="font-mono text-xs font-semibold text-text-primary">
            {r.orderCode}
          </div>
          <div className="text-xs text-text-secondary">{r.customerName}</div>
          {r.isCustom && (
            <span className="mt-1 inline-block rounded-sm border border-[#DFB984] bg-[#FBF0DF] px-1.5 py-0.5 text-xs font-medium text-[#784812]">
              {r.customResiSeparate ? "Kustom · Resi Terpisah" : "Kustom"}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "createdAt",
      header: "TANGGAL PEMESANAN",
      sortable: true,
      sortValue: (r) => r.createdAt,
      render: (r) => (
        <span className="whitespace-nowrap text-xs text-text-secondary">
          {formatDate(r.createdAt)}
        </span>
      ),
    },
    {
      key: "trackingNumber",
      header: "NO RESI",
      render: (r) => (
        <div className="whitespace-nowrap">
          <div className="font-mono text-xs font-medium text-text-primary">
            {r.trackingNumber ?? "Belum ada resi"}
          </div>
          <div className="text-xs text-text-secondary">
            {r.courier ?? "-"}
          </div>
        </div>
      ),
    },
    {
      key: "channel",
      header: "MARKETPLACE",
      render: (r) => <ChannelTag channel={r.channel} />,
    },
    {
      key: "alokasi",
      header: "ALOKASI",
      render: (r) => {
        const stp = r.stpLini2Orders[0]?.stpL2;
        return stp ? (
          <div className="whitespace-nowrap">
            <span className="rounded-sm border border-border bg-subtle px-2 py-0.5 text-xs font-medium text-text-primary">
              {BATCH_SHORT[stp.batch] ?? stp.batch}
            </span>
            <div className="mt-0.5 font-mono text-xs text-text-secondary">
              {stp.stpCode}
            </div>
          </div>
        ) : (
          <span className="whitespace-nowrap text-xs text-text-secondary">
            Belum dialokasikan
          </span>
        );
      },
    },
    {
      key: "status",
      header: "STATUS",
      render: (r) => <StatusBadge status={r.status} showDot />,
    },
    {
      key: "aksi",
      header: "AKSI",
      align: "right",
      render: (r) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={(e) => {
            e.stopPropagation();
            openDetail(r);
          }}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Detail
        </Button>
      ),
    },
  ];

  return (
    <AppShell role="ADMIN_OPERASIONAL">
      <PageTransition className="min-w-0 max-w-full space-y-5">
        <OpsPageHeader
          icon={<ShoppingBag className="h-5 w-5" />}
          title="Semua Order"
          subtitle="Kelola pesanan masuk dari Shopee, Tokopedia, TikTok Shop, WhatsApp, dan studio."
          actions={
            <Button variant="primary" size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Buat Pesanan Manual
            </Button>
          }
        />

        {error && (
          <div className="rounded-xl border border-status-danger/40 bg-[#FCE8E7] px-4 py-3 text-sm text-[#8B2320]">
            {error}
          </div>
        )}

        {/* 4 Figma KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard
            label="Semua Orderan"
            value={counts.semua}
            helper="Total pesanan tercatat"
            emphasis="primary"
            icon={<ShoppingBag className="h-4 w-4" />}
          />
          <KpiCard
            label="Order Dialokasikan"
            value={allocatedCount}
            helper="Sedang proses Lini 2 / Packing"
            icon={<ClipboardCheck className="h-4 w-4" />}
          />
          <KpiCard
            label="Order Belum Dialokasikan"
            value={counts.menunggu_stp}
            helper="Menunggu masuk batch STP"
            emphasis={counts.menunggu_stp > 0 ? "accent" : "default"}
            icon={<Clock className="h-4 w-4" />}
          />
          <KpiCard
            label="Order Selesai"
            value={counts.riwayat}
            helper="Terkirim & riwayat selesai"
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
        </div>

        {/* Tabs & Filter Bar */}
        <div className="flex min-w-0 max-w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-full overflow-x-auto">
            <Tabs
              layoutId="orders-tabs"
              activeId={tab}
              onChange={setTab}
              items={[
                { id: "semua", label: "Semua", count: counts.semua },
                { id: "aktif", label: "Aktif", count: counts.aktif },
                { id: "menunggu_stp", label: "Menunggu STP", count: counts.menunggu_stp },
                { id: "riwayat", label: "Riwayat", count: counts.riwayat },
              ]}
            />
          </div>

          <div className="flex min-w-0 max-w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-2">
            <div className="relative w-full sm:w-64 max-w-full">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
                aria-hidden="true"
              />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari kode order, nama, resi..."
                className="h-10 w-full rounded-md border border-border-input bg-surface pl-9 pr-3 text-[15px] sm:text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-2">
              <select
                aria-label="Filter kanal"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="h-10 w-full min-w-0 sm:w-auto rounded-md border border-border-input bg-surface px-3 text-[15px] sm:text-sm text-text-primary focus:border-action-primary focus:outline-none"
              >
                {CHANNELS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="h-10 w-full min-w-0 sm:w-auto rounded-md border border-border-input bg-surface px-3 text-[15px] sm:text-sm text-text-primary focus:border-action-primary focus:outline-none"
              >
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Orders Table (desktop) & Stacked Cards (mobile < md) */}
        <DataTable
          data={orders}
          columns={columns}
          keyExtractor={(r) => r.id}
          onRowClick={openDetail}
          renderMobileCard={(r) => {
            const totalQty = r.items.reduce((s, i) => s + i.qty, 0);
            const batchInfo = r.stpLini2Orders[0]?.stpL2;
            return (
              <div className="min-w-0 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-text-primary">
                      {r.orderCode}
                    </div>
                    {r.trackingNumber && (
                      <div className="truncate font-mono text-xs text-text-secondary">
                        Resi: {r.trackingNumber}
                      </div>
                    )}
                  </div>
                  <ChannelTag channel={r.channel} className="shrink-0" />
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-text-primary">
                    {r.customerName}
                  </div>
                  <div className="truncate text-xs text-text-secondary">
                    {r.items.map((i) => `${i.productName} (${i.qty})`).join(", ")}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-text-secondary">
                    <span>{totalQty} pcs</span>
                    <span>·</span>
                    <span>{r.courier ?? "Belum ada kurir"}</span>
                    {batchInfo && (
                      <>
                        <span>·</span>
                        <span className="font-mono">{batchInfo.stpCode}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                  <div>
                    <div className="text-sm font-bold tabular-nums text-text-primary">
                      {formatRupiah(r.totalAmount)}
                    </div>
                    <div className="text-xs text-text-secondary">
                      {formatDate(r.createdAt)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {r.isCustom && (
                      <span className="rounded-sm border border-[#DFB984] bg-[#FBF0DF] px-2 py-0.5 text-xs font-medium text-[#784812]">
                        {r.customResiSeparate ? "Resi Terpisah" : "Kustom"}
                      </span>
                    )}
                    <StatusBadge status={r.status} showDot />
                  </div>
                </div>
              </div>
            );
          }}
          emptyTitle={loading ? "Memuat pesanan..." : "Tidak ada pesanan yang cocok"}
          emptyDescription="Ubah filter pencarian atau tambahkan pesanan manual baru."
          emptyAction={
            !loading ? (
              <Button size="sm" onClick={openCreateModal}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Buat Pesanan Manual
              </Button>
            ) : undefined
          }
        />

        {/* Order Detail Slide Drawer */}
        <SlideDrawer
          open={Boolean(selectedOrder)}
          onClose={() => setSelectedOrder(null)}
          side="right"
          ariaLabel="Detail pesanan"
          className="max-w-full sm:max-w-md"
        >
          {selectedOrder && (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between border-b border-border px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono text-sm font-semibold text-text-primary">
                      {selectedOrder.orderCode}
                    </h2>
                    <ChannelTag channel={selectedOrder.channel} />
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">
                    Masuk {formatDateTime(selectedOrder.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  aria-label="Tutup panel"
                  className="rounded-sm p-1 text-text-secondary hover:bg-subtle hover:text-text-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-sm">
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    Informasi Pelanggan
                  </div>
                  <div className="rounded-lg border border-border bg-canvas/60 p-3.5 space-y-1">
                    <div className="font-semibold text-text-primary">
                      {selectedOrder.customerName}
                    </div>
                    {selectedOrder.customerPhone && (
                      <div className="text-xs text-text-secondary">
                        {selectedOrder.customerPhone}
                      </div>
                    )}
                    {selectedOrder.shippingAddress && (
                      <div className="text-xs text-text-secondary">
                        {selectedOrder.shippingAddress}
                      </div>
                    )}
                    {selectedOrder.notes && (
                      <div className="pt-1 text-xs text-action-accent font-semibold">
                        Catatan: {selectedOrder.notes}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    Daftar Item ({selectedOrder.items.length})
                  </div>
                  <div className="divide-y divide-border rounded-lg border border-border bg-surface">
                    {selectedOrder.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 p-3"
                      >
                        <div>
                          <div className="font-medium text-text-primary">
                            {item.productName}
                          </div>
                          <div className="font-mono text-xs text-text-secondary">
                            {item.variantSku ?? "-"} · {item.qty} pcs x{" "}
                            {formatRupiah(item.unitPrice)}
                          </div>
                          {item.customNotes && (
                            <div className="mt-1 text-xs font-medium text-action-accent">
                              Kustom: {item.customNotes}
                            </div>
                          )}
                        </div>
                        <div className="font-semibold tabular-nums text-text-primary">
                          {formatRupiah(item.subtotal)}
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between bg-subtle/60 px-3 py-2.5 font-semibold text-text-primary">
                      <span>Total Nilai</span>
                      <span className="tabular-nums">
                        {formatRupiah(selectedOrder.totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 border-t border-border pt-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    Perbarui Status, Kustom & Pengiriman
                  </div>
                  <Select
                    label="Status Pesanan"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                  >
                    {STATUSES.filter((s) => s.value !== "ALL").map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                  <Input
                    label="Kurir"
                    value={editCourier}
                    onChange={(e) => setEditCourier(e.target.value)}
                    placeholder="SPX Express / JNE / J&T"
                  />
                  <Input
                    label="Nomor Resi"
                    value={editTracking}
                    onChange={(e) => setEditTracking(e.target.value)}
                    placeholder="Masukkan nomor resi pengiriman"
                  />
                  <div className="space-y-2 rounded-lg border border-border bg-canvas/60 p-3">
                    <label className="flex items-center gap-2.5 text-xs font-medium text-text-primary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editIsCustom}
                        onChange={(e) => setEditIsCustom(e.target.checked)}
                        className="h-4 w-4 rounded-sm border-border-input accent-action-primary"
                      />
                      Pesanan Kustom (Grafir / Ukuran / Warna Khusus)
                    </label>
                    {editIsCustom && (
                      <label className="flex items-center gap-2.5 pl-6 text-xs text-text-secondary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editCustomResi}
                          onChange={(e) => setEditCustomResi(e.target.checked)}
                          className="h-4 w-4 rounded-sm border-border-input accent-action-primary"
                        />
                        Resi Kustom Terpisah di Tahap Packing
                      </label>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border bg-canvas/60 px-5 py-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelectedOrder(null)}
                >
                  Tutup
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  loading={savingDetail}
                  onClick={() => void handleSaveDetail()}
                >
                  Simpan Perubahan
                </Button>
              </div>
            </div>
          )}
        </SlideDrawer>

        {/* Create Manual Order Modal */}
        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Buat Pesanan Manual"
          description="Catat pesanan dari WhatsApp, studio offline, atau marketplace secara langsung."
          size="lg"
        >
          <form onSubmit={handleCreateOrder} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Kanal Penjualan"
                value={formChannel}
                onChange={(e) => setFormChannel(e.target.value)}
              >
                {CHANNELS.filter((c) => c.value !== "ALL").map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
              <Input
                label="No. Order Marketplace (Opsional)"
                value={formMpNo}
                onChange={(e) => setFormMpNo(e.target.value)}
                placeholder="Contoh: 261227ABCDEF"
              />
              <Input
                label="Nama Pelanggan"
                required
                value={formCustomer}
                onChange={(e) => setFormCustomer(e.target.value)}
                placeholder="Nama lengkap penerima"
              />
              <Input
                label="Nomor WhatsApp / Telepon"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
              />
              <Input
                label="Kurir Pengiriman"
                value={formCourier}
                onChange={(e) => setFormCourier(e.target.value)}
                placeholder="SPX Express, JNE Cargo, J&T"
              />
              <Input
                label="Alamat Pengiriman"
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                placeholder="Kota dan alamat singkat"
              />
            </div>

            <div className="flex flex-wrap items-center gap-5 rounded-lg border border-border bg-canvas/60 px-4 py-3">
              <label className="flex items-center gap-2 text-xs font-medium text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsCustom}
                  onChange={(e) => setFormIsCustom(e.target.checked)}
                  className="h-4 w-4 rounded-sm border-border-input accent-action-primary"
                />
                Pesanan Kustom (Masuk prioritas Batch Tambahan T01)
              </label>
              {formIsCustom && (
                <label className="flex items-center gap-2 text-xs font-medium text-action-accent cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formCustomResiSeparate}
                    onChange={(e) => setFormCustomResiSeparate(e.target.checked)}
                    className="h-4 w-4 rounded-sm border-border-input accent-action-accent"
                  />
                  Resi Kustom Terpisah saat Packing
                </label>
              )}
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-primary">
                  Produk Dipesan
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (products.length > 0) {
                      setFormItems((prev) => [
                        ...prev,
                        {
                          productId: products[0].id,
                          variantSku: "",
                          qty: 1,
                          customNotes: "",
                        },
                      ]);
                    }
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Baris
                </Button>
              </div>

              <div className="space-y-2">
                {formItems.map((row, idx) => {
                  const selectedProd = products.find((p) => p.id === row.productId);
                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-12 items-end gap-2 rounded-lg border border-border bg-canvas/50 p-3"
                    >
                      <div className="col-span-12 sm:col-span-5 min-w-0">
                        <Select
                          label="Produk"
                          value={row.productId}
                          onChange={(e) =>
                            setFormItems((prev) =>
                              prev.map((it, i) =>
                                i === idx
                                  ? { ...it, productId: e.target.value, variantSku: "" }
                                  : it
                              )
                            )
                          }
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.sku} · {p.name} ({formatRupiah(p.sellingPrice)})
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="col-span-6 sm:col-span-3 min-w-0">
                        <Select
                          label="Varian"
                          value={row.variantSku}
                          onChange={(e) =>
                            setFormItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, variantSku: e.target.value } : it
                              )
                            )
                          }
                        >
                          <option value="">Standar</option>
                          {selectedProd?.variants.map((v) => (
                            <option key={v.id} value={v.sku}>
                              {v.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="col-span-4 sm:col-span-2 min-w-0">
                        <Input
                          label="Qty"
                          type="number"
                          min={1}
                          value={row.qty}
                          onChange={(e) =>
                            setFormItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, qty: Number(e.target.value) } : it
                              )
                            )
                          }
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-2 flex justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={formItems.length === 1}
                          onClick={() =>
                            setFormItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Hapus item"
                        >
                          <Trash2 className="h-4 w-4 text-status-danger" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <Textarea
              label="Catatan Pesanan / Desain Kustom"
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Contoh: Grafir nama pada dial jam atau permintaan packing kayu"
            />

            <div className="flex items-center justify-between rounded-lg border border-border bg-subtle/60 px-4 py-3">
              <span className="text-xs font-medium text-text-secondary">
                Estimasi Total Pesanan
              </span>
              <span className="text-base font-semibold tabular-nums text-text-primary">
                {formatRupiah(estimatedTotal)}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" variant="primary" loading={submitting}>
                Simpan Pesanan
              </Button>
            </div>
          </form>
        </Modal>
      </PageTransition>
    </AppShell>
  );
}
