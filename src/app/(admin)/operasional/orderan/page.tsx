"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  Mail,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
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
import { formatDate, formatRupiah } from "@/lib/utils";
import { OpsPageHeader } from "../_components/OpsPageHeader";

interface OrderItemRow {
  id: string;
  productId: string;
  variantSku: string | null;
  productName: string;
  qty: number;
  allocatedQty?: number;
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

type CustomRequestStatus =
  | "Menunggu verifikasi"
  | "Perlu revisi"
  | "Menunggu pembayaran"
  | "Ditolak"
  | "Pesanan dibuat";

interface CustomSubmissionRow {
  id: string;
  code: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  productName: string;
  qty: number;
  baseImage: string;
  logoName: string;
  customText: string;
  colorTheme: string;
  notes: string;
  estimatedTotal: number;
  finalUnitPrice: number;
  paymentScheme: "LUNAS" | "DP";
  dpPercent: number;
  status: CustomRequestStatus;
  createdAt: string;
}

const INITIAL_CUSTOM_SUBMISSIONS: CustomSubmissionRow[] = [
  {
    id: "kst-0517",
    code: "KST-0517",
    customerName: "Nadia Putri",
    customerEmail: "nadia@example.com",
    customerPhone: "0812-8891-4420",
    productName: "EFRA Custom",
    qty: 2,
    baseImage: "/atelier-assets/Studio.png",
    logoName: "Sore.png",
    customText: "Sore Studio",
    colorTheme: "Terakota",
    notes: "Logo di atas jarum, nama di bawah.",
    estimatedTotal: 400000,
    finalUnitPrice: 210000,
    paymentScheme: "LUNAS",
    dpPercent: 50,
    status: "Menunggu verifikasi",
    createdAt: "2026-12-29T09:15:00Z",
  },
  {
    id: "kst-0516",
    code: "KST-0516",
    customerName: "PT Contoh Interior",
    customerEmail: "procurement@contoh.co.id",
    customerPhone: "0811-2234-9901",
    productName: "Cermin Arc",
    qty: 80,
    baseImage: "/atelier-assets/Arc.png",
    logoName: "contoh-mark.png",
    customText: "Contoh Living",
    colorTheme: "Dark Teal",
    notes: "Grafir halus di sudut bawah bingkai.",
    estimatedTotal: 17992000,
    finalUnitPrice: 220000,
    paymentScheme: "DP",
    dpPercent: 50,
    status: "Perlu revisi",
    createdAt: "2026-12-28T14:20:00Z",
  },
  {
    id: "kst-0515",
    code: "KST-0515",
    customerName: "Dewi Ananda",
    customerEmail: "dewi.ananda@gmail.com",
    customerPhone: "0813-7741-5520",
    productName: "EFRA Custom",
    qty: 50,
    baseImage: "/atelier-assets/Studio.png",
    logoName: "ananda-wedding.png",
    customText: "Dewi & Fajar",
    colorTheme: "Senja",
    notes: "Souvenir acara Februari, butuh box satuan.",
    estimatedTotal: 10000000,
    finalUnitPrice: 195000,
    paymentScheme: "DP",
    dpPercent: 50,
    status: "Menunggu pembayaran",
    createdAt: "2026-12-27T11:05:00Z",
  },
  {
    id: "kst-0514",
    code: "KST-0514",
    customerName: "Rani Putri",
    customerEmail: "rani.putri@mail.com",
    customerPhone: "0815-9901-2211",
    productName: "Cermin Bulat 40",
    qty: 20,
    baseImage: "/atelier-assets/Bulat.png",
    logoName: "studio-rani.png",
    customText: "Rani Beauty Bar",
    colorTheme: "Hitam",
    notes: "Sudah lunas transfer BCA.",
    estimatedTotal: 3400000,
    finalUnitPrice: 170000,
    paymentScheme: "LUNAS",
    dpPercent: 50,
    status: "Pesanan dibuat",
    createdAt: "2026-12-26T16:40:00Z",
  },
];

const CHANNELS = [
  { value: "ALL", label: "Semua Kanal" },
  { value: "SHOPEE", label: "Shopee" },
  { value: "TOKOPEDIA", label: "Tokopedia" },
  { value: "TIKTOK_SHOP", label: "TikTok Shop" },
  { value: "WHATSAPP", label: "Manual / WA" },
];

const STATUSES = [
  { value: "ALL", label: "Semua Status" },
  { value: "BARU", label: "Baru" },
  { value: "MENUNGGU_STP", label: "Menunggu STP" },
  { value: "PROSES_LINI_2", label: "Proses Lini 2" },
  { value: "QC_PASS", label: "QC Lolos" },
  { value: "PACKING", label: "Packing" },
  { value: "SIAP_KIRIM", label: "Siap Kirim" },
  { value: "DIKIRIM", label: "Dikirim" },
  { value: "SELESAI", label: "Selesai" },
];

const COURIERS = [
  "SPX Standard",
  "J&T Express",
  "JNE Reguler",
  "AnterAja",
  "Lalamove (Instan)",
  "Ambil di Studio",
];

const PAYMENT_METHODS = [
  "Transfer Bank BCA",
  "Transfer Bank Mandiri",
  "QRIS Interiyours",
  "Tunai di Studio",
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
  const [notice, setNotice] = React.useState<string | null>(null);

  // Order detail drawer (2-column layout without ambiguous status/courier/resi form)
  const [selectedOrder, setSelectedOrder] = React.useState<OrderRow | null>(null);
  const [allocQtyInput, setAllocQtyInput] = React.useState<number>(1);
  const [allocatedMap, setAllocatedMap] = React.useState<Record<string, number>>({});

  // Custom submissions tab state
  const [submissions, setSubmissions] = React.useState<CustomSubmissionRow[]>(
    INITIAL_CUSTOM_SUBMISSIONS
  );
  const [subStatusFilter, setSubStatusFilter] = React.useState<string>("ALL");
  const [subSearch, setSubSearch] = React.useState("");
  const [selectedSubId, setSelectedSubId] = React.useState<string | null>(null);
  const [subUnitPrice, setSubUnitPrice] = React.useState<number>(200000);
  const [subScheme, setSubScheme] = React.useState<"LUNAS" | "DP">("LUNAS");
  const [subDpPct, setSubDpPct] = React.useState<number>(50);
  const [subRevisionNote, setSubRevisionNote] = React.useState("");
  const [showSubPaymentStep, setShowSubPaymentStep] = React.useState(false);

  const selectedSub = React.useMemo(
    () => submissions.find((s) => s.id === selectedSubId) ?? null,
    [submissions, selectedSubId]
  );

  // Manual order modal state (NO Kanal Penjualan, NO Termin)
  const [createOpen, setCreateOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [formCustomer, setFormCustomer] = React.useState("");
  const [formPhone, setFormPhone] = React.useState("");
  const [formEmail, setFormEmail] = React.useState("");
  const [formReceiverName, setFormReceiverName] = React.useState("");
  const [formReceiverPhone, setFormReceiverPhone] = React.useState("");
  const [formAddress, setFormAddress] = React.useState("");
  const [formCourier, setFormCourier] = React.useState(COURIERS[0]);
  const [formShippingCost, setFormShippingCost] = React.useState("23000");
  const [formPaymentMethod, setFormPaymentMethod] = React.useState(PAYMENT_METHODS[0]);
  const [formPaymentScheme, setFormPaymentScheme] = React.useState<"LUNAS" | "DP">("LUNAS");
  const [formDpPercent, setFormDpPercent] = React.useState("50");
  const [formDpDue, setFormDpDue] = React.useState("Sebelum pengiriman");
  const [formNotes, setFormNotes] = React.useState("");
  const [formItems, setFormItems] = React.useState<
    Array<{ productId: string; variantSku: string; qty: number; unitPrice: number }>
  >([]);

  const loadOrders = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const apiTab = tab === "pengajuan" ? "semua" : tab;
      const params = new URLSearchParams({ tab: apiTab, channel, status, q });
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
    }, 120);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  // Also pull saved custom submissions from /api/custom
  React.useEffect(() => {
    fetch("/api/custom")
      .then((r) => r.json())
      .then(
        (data: {
          savedDesigns?: Array<{
            id: string;
            customerName: string;
            productName: string;
            baseImage: string;
            customText: string | null;
            totalPrice: number;
            createdAt: string;
          }>;
        }) => {
          if (!Array.isArray(data.savedDesigns) || data.savedDesigns.length === 0) return;
          setSubmissions((prev) => {
            const existingIds = new Set(prev.map((x) => x.id));
            const extra: CustomSubmissionRow[] = data.savedDesigns!
              .filter((d) => !existingIds.has(d.id))
              .map((d, idx) => ({
                id: d.id,
                code: `KST-${520 + idx}`,
                customerName: d.customerName,
                customerEmail: `${d.customerName.toLowerCase().replace(/\s+/g, ".")}@customer.id`,
                customerPhone: "0812-xxxx-xxxx",
                productName: d.productName,
                qty: 1,
                baseImage: d.baseImage || "/atelier-assets/Studio.png",
                logoName: "Desain Studio 3D",
                customText: d.customText ?? "—",
                colorTheme: "Custom Studio",
                notes: "Diajukan dari Studio Desain 3D (/custom).",
                estimatedTotal: d.totalPrice,
                finalUnitPrice: d.totalPrice,
                paymentScheme: "LUNAS",
                dpPercent: 50,
                status: "Menunggu verifikasi",
                createdAt: d.createdAt,
              }));
            return [...extra, ...prev];
          });
        }
      )
      .catch(() => undefined);
  }, []);

  const openCreateModal = () => {
    if (formItems.length === 0 && products.length > 0) {
      setFormItems([
        {
          productId: products[0].id,
          variantSku: products[0].variants[0]?.sku ?? "",
          qty: 1,
          unitPrice: products[0].sellingPrice,
        },
      ]);
    }
    setCreateOpen(true);
  };

  const openOrderDetail = (order: OrderRow) => {
    setSelectedOrder(order);
    const totalQty = order.items.reduce((s, i) => s + i.qty, 0);
    setAllocQtyInput(allocatedMap[order.id] ?? Math.min(1, totalQty));
  };

  const handleSaveAllocation = async () => {
    if (!selectedOrder) return;
    const ok = await confirm({
      title: `Simpan alokasi stok untuk ${selectedOrder.orderCode}?`,
      description: `${allocQtyInput} pcs akan dikunci dari stok produk jadi untuk pesanan ini.`,
      confirmLabel: "Ya, Simpan Alokasi",
    });
    if (!ok) return;
    setAllocatedMap((prev) => ({ ...prev, [selectedOrder.id]: allocQtyInput }));
    setNotice(
      `Alokasi ${allocQtyInput} pcs untuk ${selectedOrder.orderCode} berhasil disimpan.`
    );
  };

  const subtotalProducts = React.useMemo(
    () =>
      formItems.reduce(
        (sum, item) => sum + (Number(item.unitPrice) || 0) * (Number(item.qty) || 1),
        0
      ),
    [formItems]
  );

  const totalManualOrder = subtotalProducts + (Number(formShippingCost) || 0);
  const manualOrderTotalQty = formItems.reduce((s, i) => s + (Number(i.qty) || 1), 0);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCustomer.trim() || formItems.length === 0) return;
    const schemeLabel =
      formPaymentScheme === "LUNAS"
        ? "Lunas di awal"
        : `DP ${formDpPercent}% + pelunasan (${formDpDue})`;

    const ok = await confirm({
      title: "Buat pesanan manual baru?",
      description: `${formCustomer.trim()} · ${manualOrderTotalQty} pcs · ${formatRupiah(totalManualOrder)} (${schemeLabel}).`,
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
          channel: "WHATSAPP",
          customerName: formCustomer.trim(),
          customerPhone: formPhone.trim() || formReceiverPhone.trim(),
          shippingAddress: formAddress.trim(),
          courier: formCourier,
          isCustom: false,
          notes: [
            formEmail ? `Email: ${formEmail}` : null,
            formReceiverName ? `Penerima: ${formReceiverName}` : null,
            `Pembayaran: ${formPaymentMethod} (${schemeLabel})`,
            formNotes.trim() || null,
          ]
            .filter(Boolean)
            .join(" | "),
          items: formItems.map((it) => ({
            productId: it.productId,
            variantSku: it.variantSku || undefined,
            qty: Number(it.qty) || 1,
          })),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal membuat pesanan.");
      setCreateOpen(false);
      setFormCustomer("");
      setFormPhone("");
      setFormEmail("");
      setFormReceiverName("");
      setFormReceiverPhone("");
      setFormAddress("");
      setFormNotes("");
      setFormItems([]);
      setNotice("Pesanan manual berhasil dibuat dan masuk ke daftar Semua Pesanan.");
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat pesanan.");
    } finally {
      setSubmitting(false);
    }
  };

  // Custom submission actions
  const openSubDetail = (sub: CustomSubmissionRow) => {
    setSelectedSubId(sub.id);
    setSubUnitPrice(sub.finalUnitPrice);
    setSubScheme(sub.qty < 10 ? "LUNAS" : sub.paymentScheme);
    setSubDpPct(sub.dpPercent);
    setSubRevisionNote("");
    setShowSubPaymentStep(false);
  };

  const handleRejectSub = async () => {
    if (!selectedSub) return;
    const ok = await confirm({
      title: `Tolak pengajuan ${selectedSub.code}?`,
      description: `Keputusan penolakan akan dikirim otomatis ke email ${selectedSub.customerEmail}.`,
      confirmLabel: "Ya, Tolak & Kirim Email",
      tone: "danger",
    });
    if (!ok) return;
    setSubmissions((prev) =>
      prev.map((s) => (s.id === selectedSub.id ? { ...s, status: "Ditolak" } : s))
    );
    setNotice(`Pengajuan ${selectedSub.code} ditolak. Email pemberitahuan dikirim ke ${selectedSub.customerEmail}.`);
    setSelectedSubId(null);
  };

  const handleRequestRevisionSub = async () => {
    if (!selectedSub) return;
    const ok = await confirm({
      title: `Minta revisi desain ${selectedSub.code}?`,
      description: `Catatan revisi akan dikirim ke email ${selectedSub.customerEmail}.`,
      confirmLabel: "Ya, Minta Revisi",
      tone: "warning",
    });
    if (!ok) return;
    setSubmissions((prev) =>
      prev.map((s) =>
        s.id === selectedSub.id
          ? { ...s, status: "Perlu revisi", notes: subRevisionNote.trim() || s.notes }
          : s
      )
    );
    setNotice(`Permintaan revisi untuk ${selectedSub.code} dikirim ke ${selectedSub.customerEmail}.`);
    setSelectedSubId(null);
  };

  const handleSendInvoiceEmail = async () => {
    if (!selectedSub) return;
    const enforcedScheme = selectedSub.qty < 10 ? "LUNAS" : subScheme;
    const finalTotal = subUnitPrice * selectedSub.qty;
    const ok = await confirm({
      title: `Kirim email persetujuan & tagihan ke ${selectedSub.customerName}?`,
      description: `Total ${formatRupiah(finalTotal)} · Skema: ${
        enforcedScheme === "LUNAS" ? "Lunas di awal" : `DP ${subDpPct}% + pelunasan`
      }. Pesanan akan ditahan dengan status Menunggu pembayaran hingga bukti bayar dikonfirmasi.`,
      confirmLabel: "Ya, Kirim Email Pelanggan",
    });
    if (!ok) return;
    setSubmissions((prev) =>
      prev.map((s) =>
        s.id === selectedSub.id
          ? {
              ...s,
              finalUnitPrice: subUnitPrice,
              paymentScheme: enforcedScheme,
              dpPercent: subDpPct,
              status: "Menunggu pembayaran",
            }
          : s
      )
    );
    setNotice(
      `Email tagihan terkirim ke ${selectedSub.customerEmail}. Status ${selectedSub.code} kini Menunggu pembayaran.`
    );
    setSelectedSubId(null);
  };

  const handleConfirmPaymentAndMoveToOrders = async (sub: CustomSubmissionRow) => {
    const finalTotal = sub.finalUnitPrice * sub.qty;
    const ok = await confirm({
      title: `Konfirmasi bukti pembayaran ${sub.code}?`,
      description: `Pesanan ${sub.productName} (${sub.qty} pcs · ${formatRupiah(finalTotal)}) akan dipindahkan otomatis ke halaman Semua Pesanan.`,
      confirmLabel: "Ya, Konfirmasi & Pindahkan",
    });
    if (!ok) return;

    try {
      if (products.length > 0) {
        await fetch("/api/operasional/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channel: "WHATSAPP",
            customerName: sub.customerName,
            customerPhone: sub.customerPhone,
            courier: "SPX Standard",
            isCustom: true,
            notes: `Dari Pengajuan ${sub.code} · Logo: ${sub.logoName} · Nama: ${sub.customText} · Warna: ${sub.colorTheme} · Skema: ${sub.paymentScheme}`,
            items: [{ productId: products[0].id, qty: sub.qty }],
          }),
        });
      }
      setSubmissions((prev) =>
        prev.map((s) => (s.id === sub.id ? { ...s, status: "Pesanan dibuat" } : s))
      );
      setSelectedSubId(null);
      setNotice(
        `Pembayaran ${sub.code} terkonfirmasi. Pesanan otomatis dipindahkan ke Semua Pesanan.`
      );
      await loadOrders();
    } catch {
      setError("Gagal memindahkan pengajuan ke Semua Pesanan.");
    }
  };

  const filteredSubmissions = React.useMemo(() => {
    const needle = subSearch.trim().toLowerCase();
    return submissions.filter((s) => {
      if (subStatusFilter !== "ALL" && s.status !== subStatusFilter) return false;
      if (!needle) return true;
      return (
        s.code.toLowerCase().includes(needle) ||
        s.customerName.toLowerCase().includes(needle) ||
        s.productName.toLowerCase().includes(needle)
      );
    });
  }, [submissions, subStatusFilter, subSearch]);

  const pendingSubCount = submissions.filter(
    (s) => s.status === "Menunggu verifikasi" || s.status === "Menunggu pembayaran"
  ).length;

  const allocatedCount = Math.max(0, counts.aktif - counts.menunggu_stp);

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
            <span className="mt-1 inline-block rounded-sm border border-[#DFB984] bg-[#FBF0DF] px-1.5 py-0.5 text-[11px] font-medium text-[#784812]">
              Pesanan Kustom
            </span>
          )}
        </div>
      ),
    },
    {
      key: "createdAt",
      header: "TANGGAL",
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
        <div className="whitespace-nowrap text-xs">
          <div className="font-mono text-text-primary">
            {r.trackingNumber ?? "Otomatis"}
          </div>
          <div className="text-text-secondary">{r.courier ?? "—"}</div>
        </div>
      ),
    },
    {
      key: "channel",
      header: "KANAL",
      render: (r) => <ChannelTag channel={r.channel} />,
    },
    {
      key: "alokasi",
      header: "ALOKASI / STP",
      render: (r) => {
        const stp = r.stpLini2Orders[0]?.stpL2;
        if (!stp) {
          return <span className="text-xs text-text-secondary">Belum dijadwalkan</span>;
        }
        return (
          <div className="whitespace-nowrap text-xs">
            <span className="font-mono font-semibold text-action-primary">
              {stp.stpCode}
            </span>
            <span className="ml-1.5 text-text-secondary">
              · {BATCH_SHORT[stp.batch] ?? stp.batch}
            </span>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "STATUS",
      render: (r) => <StatusBadge status={r.status} />,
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
            openOrderDetail(r);
          }}
        >
          <Eye className="h-3.5 w-3.5" />
          Detail
        </Button>
      ),
    },
  ];

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <AppShell role="ADMIN_OPERASIONAL">
      <PageTransition className="min-w-0 max-w-full space-y-5">
        <OpsPageHeader
          icon={<ShoppingBag className="h-5 w-5" />}
          title="Semua Pesanan"
          subtitle="Kelola pesanan masuk otomatis dari marketplace, pesanan manual WA/studio, dan pengajuan desain kustom."
          actions={
            <Button variant="primary" size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Pesanan Manual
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

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <KpiCard
            label="Total Pesanan"
            value={counts.semua}
            helper="Marketplace & manual"
            emphasis="primary"
            icon={<ShoppingBag className="h-4 w-4" />}
          />
          <KpiCard
            label="Menunggu STP Lini 2"
            value={counts.menunggu_stp}
            helper="Siap dialokasikan ke batch"
            icon={<Clock className="h-4 w-4" />}
          />
          <KpiCard
            label="Dalam Proses / Siap"
            value={allocatedCount}
            helper="Sedang dirakit atau packing"
            icon={<ClipboardCheck className="h-4 w-4" />}
          />
          <KpiCard
            label="Pengajuan Custom"
            value={pendingSubCount}
            helper="Menunggu verifikasi / bayar"
            emphasis={pendingSubCount > 0 ? "accent" : "default"}
            icon={<Sparkles className="h-4 w-4" />}
          />
        </div>

        {/* Tabs including NEW Pengajuan Custom tab */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            layoutId="orderan-main-tabs"
            activeId={tab}
            onChange={setTab}
            items={[
              { id: "semua", label: "Semua", count: counts.semua },
              { id: "aktif", label: "Aktif", count: counts.aktif },
              { id: "menunggu_stp", label: "Menunggu STP", count: counts.menunggu_stp },
              { id: "pengajuan", label: "Pengajuan Custom", count: submissions.length },
              { id: "riwayat", label: "Riwayat", count: counts.riwayat },
            ]}
          />
        </div>

        {/* TAB CONTENT: PENGAJUAN CUSTOM */}
        {tab === "pengajuan" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 shadow-card">
              <div>
                <h2 className="text-base font-bold text-text-primary">
                  Pengajuan Custom dari Web Interiyours
                </h2>
                <p className="text-xs text-text-secondary">
                  Verifikasi desain & harga final → kirim tagihan email → konfirmasi bukti bayar untuk pindah ke Semua Pesanan.
                </p>
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <div className="relative flex-1 sm:w-60">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                  <input
                    type="search"
                    value={subSearch}
                    onChange={(e) => setSubSearch(e.target.value)}
                    placeholder="Cari kode atau nama pelanggan..."
                    className="h-10 w-full rounded-md border border-border-input bg-canvas pl-9 pr-3 text-sm text-text-primary"
                  />
                </div>
                <Select
                  value={subStatusFilter}
                  onChange={(e) => setSubStatusFilter(e.target.value)}
                >
                  <option value="ALL">Status: Semua</option>
                  <option value="Menunggu verifikasi">Menunggu verifikasi</option>
                  <option value="Perlu revisi">Perlu revisi</option>
                  <option value="Menunggu pembayaran">Menunggu pembayaran</option>
                  <option value="Pesanan dibuat">Pesanan dibuat</option>
                  <option value="Ditolak">Ditolak</option>
                </Select>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-card">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-border bg-subtle/60 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Pelanggan</th>
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-4 py-3 text-right">Jumlah</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredSubmissions.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => openSubDetail(s)}
                      className="cursor-pointer transition-colors hover:bg-subtle/40"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-action-primary">
                        {s.code}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-text-primary">{s.customerName}</div>
                        <div className="text-xs text-text-secondary">{s.customerEmail}</div>
                      </td>
                      <td className="px-4 py-3 text-text-primary">{s.productName}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-text-primary">
                        {s.qty} pcs
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={s.status}
                          label={s.status}
                          tone={
                            s.status === "Pesanan dibuat"
                              ? "success"
                              : s.status === "Ditolak"
                                ? "danger"
                                : s.status === "Menunggu pembayaran"
                                  ? "info"
                                  : "warning"
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={(e) => {
                            e.stopPropagation();
                            openSubDetail(s);
                          }}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Periksa
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* TAB CONTENT: SEMUA / AKTIF / MENUNGGU STP / RIWAYAT */
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="relative sm:col-span-6">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Cari kode order, nama pelanggan, resi..."
                  className="h-10 w-full rounded-md border border-border-input bg-surface pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted focus:border-action-primary focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <Select value={channel} onChange={(e) => setChannel(e.target.value)}>
                  {CHANNELS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-3">
                <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                  {STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <DataTable
              data={orders}
              columns={columns}
              keyExtractor={(r) => r.id}
              onRowClick={openOrderDetail}
              emptyTitle={loading ? "Memuat daftar pesanan..." : "Belum ada pesanan"}
              emptyDescription="Pesanan marketplace masuk otomatis, atau klik Tambah Pesanan Manual."
            />
          </div>
        )}

        {/* DETAIL PESANAN 2-KOLOM (Sesuai Hal. 1–2 Revisi, TANPA form edit status/kurir/resi) */}
        <SlideDrawer
          open={Boolean(selectedOrder)}
          onClose={() => setSelectedOrder(null)}
          side="right"
          ariaLabel="Detail pesanan"
          className="max-w-full sm:max-w-3xl"
        >
          {selectedOrder && (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono text-lg font-bold text-text-primary">
                      {selectedOrder.orderCode}
                    </h2>
                    <StatusBadge status={selectedOrder.status} />
                  </div>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    {selectedOrder.channel} · {formatDate(selectedOrder.createdAt)} ·{" "}
                    {selectedOrder.items.reduce((s, i) => s + i.qty, 0)} pcs
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-md p-1.5 text-text-secondary hover:bg-subtle hover:text-text-primary"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Left Column (7 cols) */}
                  <div className="space-y-4 lg:col-span-7">
                    {/* Detail produk */}
                    <div className="rounded-xl border border-border bg-surface p-4">
                      <h3 className="text-sm font-bold text-text-primary">Detail produk</h3>
                      <p className="mb-3 text-xs text-text-secondary">
                        Pemenuhan dihitung berdasarkan SKU dan varian yang dipesan.
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-border text-text-secondary">
                            <tr>
                              <th className="pb-2">PRODUK / SKU</th>
                              <th className="pb-2 text-right">PESANAN</th>
                              <th className="pb-2 text-right">SIAP</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {selectedOrder.items.map((it) => {
                              const ready = allocatedMap[selectedOrder.id] ?? Math.min(1, it.qty);
                              return (
                                <tr key={it.id}>
                                  <td className="py-2.5">
                                    <div className="font-semibold text-text-primary">
                                      {it.productName}
                                    </div>
                                    <div className="font-mono text-[11px] text-text-secondary">
                                      {it.variantSku ?? "SKU-STD"}
                                    </div>
                                  </td>
                                  <td className="py-2.5 text-right font-semibold tabular-nums">
                                    {it.qty} pcs
                                  </td>
                                  <td className="py-2.5 text-right font-semibold tabular-nums text-action-primary">
                                    {Math.min(ready, it.qty)} pcs
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Pemenuhan pesanan */}
                    <div className="rounded-xl border border-border bg-surface p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-text-primary">
                            Pemenuhan pesanan
                          </h3>
                          <p className="text-xs text-text-secondary">
                            Pesanan digabung dalam satu paket setelah seluruh barang siap.
                          </p>
                        </div>
                        <Link
                          href="/operasional/stp/lini-2"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-action-primary hover:underline"
                        >
                          Lihat STP Lini 2 <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      <div className="mt-3 divide-y divide-border rounded-lg border border-border text-xs">
                        <div className="flex items-center justify-between px-3 py-2">
                          <span className="font-medium text-text-primary">Stok produk jadi</span>
                          <span className="tabular-nums text-text-secondary">
                            {allocatedMap[selectedOrder.id] ?? 1} pcs · Dialokasikan
                          </span>
                        </div>
                        <div className="flex items-center justify-between px-3 py-2">
                          <span className="font-medium text-text-primary">
                            {selectedOrder.stpLini2Orders[0]
                              ? `Produksi Lini 2 · ${selectedOrder.stpLini2Orders[0].stpL2.stpCode}`
                              : "Produksi Lini 2 · Menunggu batch"}
                          </span>
                          <span className="tabular-nums text-text-secondary">
                            {Math.max(
                              0,
                              selectedOrder.items.reduce((s, i) => s + i.qty, 0) -
                                (allocatedMap[selectedOrder.id] ?? 1)
                            )}{" "}
                            pcs
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Informasi pelanggan */}
                    <div className="rounded-xl border border-border bg-surface p-4 text-xs">
                      <h3 className="text-sm font-bold text-text-primary">
                        Informasi pelanggan dan pesanan
                      </h3>
                      <div className="mt-2.5 space-y-1.5">
                        <p>
                          <span className="text-text-secondary">Penerima: </span>
                          <strong className="text-text-primary">
                            {selectedOrder.customerName}
                          </strong>
                          {selectedOrder.customerPhone ? ` (${selectedOrder.customerPhone})` : ""}
                        </p>
                        <p>
                          <span className="text-text-secondary">Alamat: </span>
                          <span className="text-text-primary">
                            {selectedOrder.shippingAddress ?? "Sesuai alamat marketplace"}
                          </span>
                        </p>
                        {selectedOrder.notes && (
                          <p>
                            <span className="text-text-secondary">Catatan: </span>
                            <span className="text-text-primary">{selectedOrder.notes}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Pembayaran */}
                    <div className="rounded-xl border border-border bg-surface p-4">
                      <h3 className="text-sm font-bold text-text-primary">Pembayaran</h3>
                      <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-lg bg-canvas p-2.5">
                          <span className="text-text-secondary">Sumber</span>
                          <p className="mt-0.5 font-semibold text-text-primary">
                            {selectedOrder.channel}
                          </p>
                        </div>
                        <div className="rounded-lg bg-canvas p-2.5">
                          <span className="text-text-secondary">Total</span>
                          <p className="mt-0.5 font-semibold tabular-nums text-text-primary">
                            {formatRupiah(selectedOrder.totalAmount)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-canvas p-2.5">
                          <span className="text-text-secondary">Status Bayar</span>
                          <p className="mt-0.5 font-semibold text-[#155339]">Dibayar</p>
                        </div>
                      </div>
                    </div>

                    {/* Riwayat perubahan status */}
                    <div className="rounded-xl border border-border bg-surface p-4">
                      <h3 className="text-sm font-bold text-text-primary">
                        Riwayat perubahan status
                      </h3>
                      <ol className="mt-3 space-y-2 border-l-2 border-border pl-3 text-xs">
                        <li>
                          <span className="font-semibold text-text-primary">
                            {formatDate(selectedOrder.createdAt)}
                          </span>{" "}
                          — Pesanan masuk ke Semua Order ({selectedOrder.channel}).
                        </li>
                        <li>
                          <span className="font-semibold text-text-primary">Alokasi Stok</span> —{" "}
                          {allocatedMap[selectedOrder.id] ?? 1} pcs dialokasikan dari stok produk jadi.
                        </li>
                        <li>
                          <span className="font-semibold text-text-primary">Berikutnya</span> —
                          Setelah seluruh unit lolos QC Lini 2, pesanan otomatis masuk antrean Packing.
                        </li>
                      </ol>
                    </div>
                  </div>

                  {/* Right Column (5 cols): Alokasikan Stok + Pengiriman */}
                  <div className="space-y-4 lg:col-span-5">
                    <div className="rounded-xl border border-border bg-surface p-4">
                      <h3 className="text-sm font-bold text-text-primary">Alokasikan Stok</h3>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        Alokasi mengunci stok jadi agar tidak terpakai pesanan lain.
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-canvas p-2.5">
                          <span className="text-text-secondary">Stok fisik</span>
                          <p className="mt-0.5 text-base font-bold tabular-nums text-text-primary">
                            12 pcs
                          </p>
                        </div>
                        <div className="rounded-lg bg-canvas p-2.5">
                          <span className="text-text-secondary">Stok bebas</span>
                          <p className="mt-0.5 text-base font-bold tabular-nums text-action-primary">
                            5 pcs
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 space-y-2.5">
                        <Input
                          label="Jumlah alokasi untuk pesanan ini (pcs)"
                          type="number"
                          min={0}
                          max={selectedOrder.items.reduce((s, i) => s + i.qty, 0)}
                          value={String(allocQtyInput)}
                          onChange={(e) => setAllocQtyInput(Math.max(0, Number(e.target.value)))}
                        />
                        <Button
                          className="w-full"
                          size="sm"
                          onClick={() => void handleSaveAllocation()}
                        >
                          Simpan alokasi stok
                        </Button>
                        <p className="text-[11px] text-text-secondary">
                          Jika lengkap dari stok jadi, pesanan otomatis masuk antrean Packing.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-border bg-surface p-4 text-xs">
                      <h3 className="text-sm font-bold text-text-primary">Pengiriman</h3>
                      <p className="mt-0.5 text-text-secondary">
                        Kurir & nomor resi mengikuti sistem otomatis marketplace / pesanan manual.
                      </p>
                      <div className="mt-3 space-y-2 rounded-lg bg-canvas p-3">
                        <div className="flex justify-between">
                          <span className="text-text-secondary">Ekspedisi</span>
                          <strong className="text-text-primary">
                            {selectedOrder.courier ?? "SPX Standard"}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-text-secondary">Nomor Resi</span>
                          <strong className="font-mono text-text-primary">
                            {selectedOrder.trackingNumber ?? "Menunggu dicetak Packing"}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-text-secondary">Serah terima</span>
                          <span className="text-text-primary">
                            {selectedOrder.status === "DIKIRIM" || selectedOrder.status === "SELESAI"
                              ? "Sudah diserahkan"
                              : "Belum dikonfirmasi"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </SlideDrawer>

        {/* DETAIL PENGAJUAN CUSTOM DRAWER */}
        <SlideDrawer
          open={Boolean(selectedSub)}
          onClose={() => setSelectedSubId(null)}
          side="right"
          ariaLabel="Detail pengajuan custom"
          className="max-w-full sm:max-w-2xl"
        >
          {selectedSub && (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-bold text-action-primary">
                      {selectedSub.code}
                    </span>
                    <StatusBadge status={selectedSub.status} label={selectedSub.status} />
                  </div>
                  <p className="text-xs text-text-secondary">
                    Orderan / Pengajuan Custom / {selectedSub.code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSubId(null)}
                  className="rounded-md p-1.5 text-text-secondary hover:bg-subtle"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Left: Pratinjau Desain */}
                  <div className="rounded-xl border border-border bg-canvas p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                      Desain Pelanggan · Versi 1
                    </p>
                    <div className="my-3 flex h-44 items-center justify-center rounded-lg bg-surface p-3">
                      <img
                        src={selectedSub.baseImage}
                        alt={selectedSub.productName}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="space-y-1 text-xs">
                      <p>
                        <span className="text-text-secondary">Logo: </span>
                        <strong className="text-text-primary">{selectedSub.logoName}</strong>
                      </p>
                      <p>
                        <span className="text-text-secondary">Nama cetak: </span>
                        <strong className="text-text-primary">{selectedSub.customText}</strong>
                      </p>
                      <p>
                        <span className="text-text-secondary">Warna: </span>
                        <strong className="text-text-primary">{selectedSub.colorTheme}</strong>
                      </p>
                    </div>
                  </div>

                  {/* Right: Pelanggan & Harga */}
                  <div className="space-y-3 rounded-xl border border-border bg-surface p-4 text-xs">
                    <p className="font-semibold uppercase tracking-wide text-text-secondary">
                      Pelanggan & Rincian
                    </p>
                    <div>
                      <p className="text-sm font-bold text-text-primary">
                        {selectedSub.customerName}
                      </p>
                      <p className="text-text-secondary">{selectedSub.customerEmail}</p>
                      <p className="mt-1 font-medium text-text-primary">
                        {selectedSub.productName} · {selectedSub.qty} pcs
                      </p>
                    </div>
                    <div className="rounded-lg bg-canvas p-2.5">
                      <span className="text-text-secondary">Catatan pelanggan:</span>
                      <p className="mt-0.5 text-text-primary">{selectedSub.notes}</p>
                    </div>
                    <div className="space-y-2 border-t border-border pt-2.5">
                      <div className="flex justify-between">
                        <span className="text-text-secondary">Estimasi awal</span>
                        <span className="tabular-nums text-text-primary">
                          {formatRupiah(selectedSub.estimatedTotal)}
                        </span>
                      </div>
                      <Input
                        label="Harga final / unit (Rp)"
                        type="number"
                        value={String(subUnitPrice)}
                        onChange={(e) => setSubUnitPrice(Math.max(0, Number(e.target.value)))}
                      />
                      <div className="flex justify-between text-sm font-bold text-text-primary">
                        <span>Total harga final</span>
                        <span className="tabular-nums">
                          {formatRupiah(subUnitPrice * selectedSub.qty)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Skema Pembayaran & Kirim Email Tagihan */}
                {showSubPaymentStep && selectedSub.status !== "Pesanan dibuat" && (
                  <div className="space-y-3 rounded-xl border border-action-primary/40 bg-[#EDF5F6] p-4">
                    <h4 className="text-sm font-bold text-text-primary">
                      Pilih Skema Pembayaran & Kirim Email Pelanggan
                    </h4>
                    <p className="text-xs text-text-secondary">
                      {selectedSub.qty < 10
                        ? "Aturan: Pesanan di bawah 10 pcs wajib dibayar Lunas di awal."
                        : "Aturan: Pesanan 10 pcs atau lebih boleh Lunas di awal atau DP + pelunasan."}
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setSubScheme("LUNAS")}
                        className={`rounded-lg border p-3 text-left text-xs ${
                          subScheme === "LUNAS"
                            ? "border-brand-dark bg-surface font-semibold"
                            : "border-border bg-canvas"
                        }`}
                      >
                        <div>Lunas di awal</div>
                        <div className="text-text-secondary">Bayar penuh sebelum diproses</div>
                      </button>
                      <button
                        type="button"
                        disabled={selectedSub.qty < 10}
                        onClick={() => setSubScheme("DP")}
                        className={`rounded-lg border p-3 text-left text-xs ${
                          subScheme === "DP"
                            ? "border-brand-dark bg-surface font-semibold"
                            : "border-border bg-canvas"
                        } ${selectedSub.qty < 10 ? "cursor-not-allowed opacity-50" : ""}`}
                      >
                        <div>DP + pelunasan</div>
                        <div className="text-text-secondary">
                          {selectedSub.qty < 10
                            ? "Hanya untuk pesanan ≥ 10 pcs"
                            : "Bayar uang muka dulu"}
                        </div>
                      </button>
                    </div>
                    {subScheme === "DP" && selectedSub.qty >= 10 && (
                      <Input
                        label="Besaran DP (%)"
                        type="number"
                        min={20}
                        max={80}
                        value={String(subDpPct)}
                        onChange={(e) => setSubDpPct(Number(e.target.value))}
                      />
                    )}
                    <Button onClick={() => void handleSendInvoiceEmail()}>
                      <Mail className="h-4 w-4" />
                      Kirim Email Pelanggan (Keputusan & Tagihan)
                    </Button>
                  </div>
                )}

                {/* Catatan revisi & tombol aksi */}
                {selectedSub.status === "Menunggu pembayaran" ? (
                  <div className="space-y-3 rounded-xl border border-status-success/40 bg-[#E2F3EC] p-4">
                    <p className="text-sm font-semibold text-[#155339]">
                      Menunggu Bukti Pembayaran dari Pelanggan ({selectedSub.customerEmail})
                    </p>
                    <p className="text-xs text-[#155339]/90">
                      Jika pelanggan sudah mengirim bukti pembayaran via email dan sudah dicek, klik konfirmasi di bawah agar pesanan otomatis pindah ke Semua Pesanan.
                    </p>
                    <Button
                      onClick={() => void handleConfirmPaymentAndMoveToOrders(selectedSub)}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Konfirmasi Pembayaran & Pindah ke Semua Pesanan
                    </Button>
                  </div>
                ) : selectedSub.status !== "Pesanan dibuat" && selectedSub.status !== "Ditolak" ? (
                  <div className="space-y-3">
                    <Textarea
                      label="Catatan revisi / alasan (opsional)"
                      value={subRevisionNote}
                      onChange={(e) => setSubRevisionNote(e.target.value)}
                      placeholder="Tulis catatan jika meminta revisi desain..."
                      rows={2}
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Button variant="danger" size="sm" onClick={() => void handleRejectSub()}>
                        Tolak
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleRequestRevisionSub()}
                      >
                        Minta Revisi
                      </Button>
                      <Button size="sm" onClick={() => setShowSubPaymentStep(true)}>
                        Konfirmasi Desain & Harga
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </SlideDrawer>

        {/* MODAL TAMBAH PESANAN MANUAL (Tanpa Kanal Penjualan & Tanpa Termin) */}
        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Buat Pesanan Manual"
          description="Khusus pesanan manual (WhatsApp / studio langsung). Pesanan marketplace masuk otomatis ke sistem."
          footer={
            <>
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>
                Batalkan
              </Button>
              <Button type="submit" form="manual-order-form" loading={submitting}>
                Buat Pesanan
              </Button>
            </>
          }
        >
          <form id="manual-order-form" onSubmit={handleCreateOrder} className="space-y-4">
            {/* Informasi Pesanan otomatis */}
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-canvas p-3 text-xs">
              <div>
                <span className="text-text-secondary">No Pesanan</span>
                <p className="font-mono font-semibold text-text-primary">Otomatis</p>
              </div>
              <div>
                <span className="text-text-secondary">Nama Admin</span>
                <p className="font-semibold text-text-primary">Admin Operasional</p>
              </div>
              <div>
                <span className="text-text-secondary">Tanggal Pesanan</span>
                <p className="font-mono font-semibold text-text-primary">{todayStr}</p>
              </div>
            </div>

            {/* Informasi Pelanggan */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                Informasi Pelanggan
              </p>
              <Input
                label="Nama Pelanggan"
                required
                value={formCustomer}
                onChange={(e) => setFormCustomer(e.target.value)}
                placeholder="Masukkan nama pelanggan"
              />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Input
                  label="No Telepon / WhatsApp"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="08XX-XXXX-XXXX"
                />
                <Input
                  label="Email"
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="email@pelanggan.com"
                />
              </div>
            </div>

            {/* Daftar Produk */}
            <div className="space-y-2.5 rounded-lg border border-border bg-canvas p-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                  Daftar Produk
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (products.length === 0) return;
                    setFormItems((prev) => [
                      ...prev,
                      {
                        productId: products[0].id,
                        variantSku: products[0].variants[0]?.sku ?? "",
                        qty: 1,
                        unitPrice: products[0].sellingPrice,
                      },
                    ]);
                  }}
                >
                  + Tambah Produk
                </Button>
              </div>

              {formItems.map((item, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-lg border border-border bg-surface p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-text-primary">
                      Produk {idx + 1}
                    </span>
                    {formItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-status-danger hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <Select
                    label="Pilih Produk / SKU"
                    value={item.productId}
                    onChange={(e) => {
                      const prod = products.find((p) => p.id === e.target.value);
                      setFormItems((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                productId: e.target.value,
                                variantSku: prod?.variants[0]?.sku ?? "",
                                unitPrice: prod?.sellingPrice ?? row.unitPrice,
                              }
                            : row
                        )
                      );
                    }}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} · {p.name}
                      </option>
                    ))}
                  </Select>
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      label="Jumlah"
                      type="number"
                      min={1}
                      value={String(item.qty)}
                      onChange={(e) =>
                        setFormItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, qty: Math.max(1, Number(e.target.value)) } : row
                          )
                        )
                      }
                    />
                    <Input
                      label="Harga Satuan (Rp)"
                      type="number"
                      value={String(item.unitPrice)}
                      onChange={(e) =>
                        setFormItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, unitPrice: Math.max(0, Number(e.target.value)) }
                              : row
                          )
                        )
                      }
                    />
                    <div className="flex flex-col justify-end">
                      <span className="text-[11px] text-text-secondary">Total</span>
                      <span className="py-2 text-xs font-bold tabular-nums text-text-primary">
                        {formatRupiah((Number(item.unitPrice) || 0) * (Number(item.qty) || 1))}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-text-secondary">
                Harga satuan dapat disesuaikan oleh Admin sesuai kesepakatan dengan pelanggan.
              </p>
            </div>

            {/* Informasi Pengiriman */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                Informasi Pengiriman
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Input
                  label="Nama Penerima"
                  value={formReceiverName}
                  onChange={(e) => setFormReceiverName(e.target.value)}
                  placeholder="Nama penerima barang"
                />
                <Input
                  label="No HP Penerima"
                  value={formReceiverPhone}
                  onChange={(e) => setFormReceiverPhone(e.target.value)}
                  placeholder="08XX-XXXX-XXXX"
                />
              </div>
              <Textarea
                label="Alamat Lengkap"
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                placeholder="Alamat, nomor rumah, RT/RW, kelurahan, kecamatan, kota, provinsi, kode pos"
                rows={2}
              />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Select
                  label="Kurir / Metode Pengiriman"
                  value={formCourier}
                  onChange={(e) => setFormCourier(e.target.value)}
                >
                  {COURIERS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Biaya Pengiriman (Rp)"
                  type="number"
                  value={formShippingCost}
                  onChange={(e) => setFormShippingCost(e.target.value)}
                />
              </div>
            </div>

            {/* Ringkasan & Skema Pembayaran (TANPA TERMIN) */}
            <div className="space-y-3 rounded-lg border border-border bg-canvas p-3">
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-text-secondary">Subtotal Produk</span>
                  <span className="tabular-nums text-text-primary">
                    {formatRupiah(subtotalProducts)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-secondary">Biaya Pengiriman</span>
                  <span className="tabular-nums text-text-primary">
                    {formatRupiah(Number(formShippingCost) || 0)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border pt-1.5 text-sm font-bold text-text-primary">
                  <span>Total Pembayaran</span>
                  <span className="tabular-nums">{formatRupiah(totalManualOrder)}</span>
                </div>
              </div>

              <Select
                label="Metode Pembayaran"
                value={formPaymentMethod}
                onChange={(e) => setFormPaymentMethod(e.target.value)}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-text-secondary">
                  Skema Pembayaran
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormPaymentScheme("LUNAS")}
                    className={`rounded-lg border p-2.5 text-left text-xs ${
                      formPaymentScheme === "LUNAS"
                        ? "border-brand-dark bg-surface font-semibold"
                        : "border-border bg-canvas"
                    }`}
                  >
                    <div>Lunas di awal</div>
                    <div className="text-[11px] text-text-secondary">
                      Bayar penuh sebelum diproses
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormPaymentScheme("DP")}
                    className={`rounded-lg border p-2.5 text-left text-xs ${
                      formPaymentScheme === "DP"
                        ? "border-brand-dark bg-surface font-semibold"
                        : "border-border bg-canvas"
                    }`}
                  >
                    <div>DP + pelunasan</div>
                    <div className="text-[11px] text-text-secondary">
                      Bayar uang muka dulu
                    </div>
                  </button>
                </div>
              </div>

              {formPaymentScheme === "DP" && (
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Besaran DP (%)"
                    type="number"
                    min={10}
                    max={90}
                    value={formDpPercent}
                    onChange={(e) => setFormDpPercent(e.target.value)}
                  />
                  <Input
                    label="Batas pelunasan"
                    value={formDpDue}
                    onChange={(e) => setFormDpDue(e.target.value)}
                  />
                </div>
              )}
            </div>
          </form>
        </Modal>
      </PageTransition>
    </AppShell>
  );
}
