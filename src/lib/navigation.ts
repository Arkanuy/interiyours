import type { Role } from "@prisma/client";

export interface NavItem {
  label: string;
  href: string;
  tabId?: string;
  icon:
    | "layout-dashboard"
    | "shopping-bag"
    | "package"
    | "layers"
    | "clipboard-list"
    | "wrench"
    | "truck"
    | "wallet"
    | "receipt"
    | "calculator"
    | "users"
    | "calendar-check"
    | "banknote"
    | "bar-chart-3"
    | "shield-check"
    | "box"
    | "layout-grid";
  badge?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export function getAdminNavGroups(role: Role): NavGroup[] {
  if (role === "ADMIN_KEUANGAN") {
    return [
      {
        title: "Keuangan",
        items: [
          { label: "Ringkasan Kas", href: "/keuangan", icon: "wallet" },
          { label: "Transaksi & Akun", href: "/keuangan/transaksi", icon: "receipt" },
          { label: "HPP & Harga Jual", href: "/keuangan/hpp", icon: "calculator" },
          { label: "Laporan Keuangan", href: "/keuangan/laporan", icon: "bar-chart-3" },
        ],
      },
      {
        title: "SDM & Operasional",
        items: [
          { label: "Karyawan & Absensi", href: "/keuangan/karyawan", icon: "calendar-check" },
          { label: "Penggajian", href: "/keuangan/penggajian", icon: "banknote" },
          { label: "Laporan Operasional", href: "/operasional/laporan", icon: "clipboard-list" },
        ],
      },
    ];
  }

  if (role === "OWNER") {
    return [
      {
        title: "Workspace Owner",
        items: [
          { label: "Dashboard", href: "/owner", tabId: "dashboard", icon: "layout-dashboard" },
          { label: "Persetujuan", href: "/owner?tab=persetujuan", tabId: "persetujuan", icon: "shield-check" },
          { label: "Laporan", href: "/owner?tab=laporan", tabId: "laporan", icon: "bar-chart-3" },
          { label: "Lainnya", href: "/owner?tab=lainnya", tabId: "lainnya", icon: "layout-grid" },
        ],
      },
    ];
  }

  // Default: ADMIN_OPERASIONAL
  return [
    {
      title: "Operasional",
      items: [
        { label: "Ringkasan", href: "/operasional", icon: "layout-dashboard" },
        { label: "Semua Orderan", href: "/operasional/orderan", icon: "shopping-bag" },
        { label: "Produk & BOM", href: "/operasional/produk", icon: "package" },
        { label: "Inbox Pelanggan", href: "/operasional/inbox", icon: "users" },
      ],
    },
    {
      title: "Produksi & Stok",
      items: [
        { label: "STP Lini 1", href: "/operasional/stp/lini-1", icon: "wrench" },
        { label: "STP Lini 2", href: "/operasional/stp/lini-2", icon: "clipboard-list" },
        { label: "Stok & Pengadaan", href: "/operasional/stok", icon: "layers" },
        { label: "Laporan Operasional", href: "/operasional/laporan", icon: "bar-chart-3" },
      ],
    },
  ];
}

export function getAdminMobileTabs(role: Role): NavItem[] {
  if (role === "ADMIN_KEUANGAN") {
    return [
      { label: "Kas", href: "/keuangan", icon: "wallet" },
      { label: "Transaksi", href: "/keuangan/transaksi", icon: "receipt" },
      { label: "HPP", href: "/keuangan/hpp", icon: "calculator" },
      { label: "Gaji", href: "/keuangan/penggajian", icon: "banknote" },
    ];
  }

  if (role === "OWNER") {
    return [
      { label: "Dashboard", href: "/owner", tabId: "dashboard", icon: "layout-dashboard" },
      { label: "Persetujuan", href: "/owner?tab=persetujuan", tabId: "persetujuan", icon: "shield-check" },
      { label: "Laporan", href: "/owner?tab=laporan", tabId: "laporan", icon: "bar-chart-3" },
      { label: "Lainnya", href: "/owner?tab=lainnya", tabId: "lainnya", icon: "layout-grid" },
    ];
  }

  // Default: ADMIN_OPERASIONAL
  return [
    { label: "Beranda", href: "/operasional", icon: "layout-dashboard" },
    { label: "Orderan", href: "/operasional/orderan", icon: "shopping-bag" },
    { label: "STP L1", href: "/operasional/stp/lini-1", icon: "wrench" },
    { label: "Stok", href: "/operasional/stok", icon: "layers" },
  ];
}

/**
 * Per-role Figma workshop navigation tabs (isolated per role, zero cross-role leaks).
 */
export function getWorkshopTabs(role: Role): NavItem[] {
  if (role === "PACKING") {
    return [
      { label: "Dashboard", href: "/packing", tabId: "dashboard", icon: "layout-dashboard" },
      { label: "Antrean", href: "/packing?tab=antrean", tabId: "antrean", icon: "box" },
      { label: "Resi", href: "/packing?tab=resi", tabId: "resi", icon: "receipt" },
      { label: "Lainnya", href: "/packing?tab=lainnya", tabId: "lainnya", icon: "layout-grid" },
    ];
  }

  if (role === "KOORDINATOR_LINI_2") {
    return [
      { label: "Dashboard", href: "/lini-2", tabId: "dashboard", icon: "layout-dashboard" },
      { label: "STP", href: "/lini-2?tab=stp", tabId: "stp", icon: "clipboard-list" },
      { label: "QC", href: "/lini-2?tab=qc", tabId: "qc", icon: "shield-check" },
      { label: "Stok", href: "/lini-2?tab=stok", tabId: "stok", icon: "layers" },
      { label: "Lainnya", href: "/lini-2?tab=lainnya", tabId: "lainnya", icon: "layout-grid" },
    ];
  }

  // Default: KOORDINATOR_LINI_1
  return [
    { label: "Dashboard", href: "/lini-1", tabId: "dashboard", icon: "layout-dashboard" },
    { label: "STP", href: "/lini-1?tab=stp", tabId: "stp", icon: "wrench" },
    { label: "QC", href: "/lini-1?tab=qc", tabId: "qc", icon: "shield-check" },
    { label: "Stok", href: "/lini-1?tab=stok", tabId: "stok", icon: "layers" },
    { label: "Lainnya", href: "/lini-1?tab=lainnya", tabId: "lainnya", icon: "layout-grid" },
  ];
}
