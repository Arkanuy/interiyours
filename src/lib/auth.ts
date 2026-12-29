import type { Role } from "@prisma/client";

export const SESSION_COOKIE_NAME = "interiyours_session";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  avatarInitials: string;
}

export interface DemoAccount {
  role: Role;
  email: string;
  name: string;
  avatarInitials: string;
  label: string;
  area: string;
  description: string;
  homePath: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: "ADMIN_OPERASIONAL",
    email: "ops@interiyours.id",
    name: "Rina Kartika",
    avatarInitials: "RK",
    label: "Admin Operasional",
    area: "Desktop Backoffice",
    description: "Pesanan omnichannel, produk & BOM, STP Lini 1 & Lini 2, stok & pengadaan.",
    homePath: "/operasional",
  },
  {
    role: "ADMIN_KEUANGAN",
    email: "finance@interiyours.id",
    name: "Dian Pratiwi",
    avatarInitials: "DP",
    label: "Admin Keuangan",
    area: "Desktop Backoffice",
    description: "Arus kas, tagihan vendor, kalkulasi HPP, absensi, dan penggajian borongan.",
    homePath: "/keuangan",
  },
  {
    role: "KOORDINATOR_LINI_1",
    email: "lini1@interiyours.id",
    name: "Budi Santoso",
    avatarInitials: "BS",
    label: "Koordinator Lini 1",
    area: "Workshop Mobile",
    description: "STP mingguan Senin–Jumat, 4 tahap operator borongan, log harian & poin MDF.",
    homePath: "/lini-1",
  },
  {
    role: "KOORDINATOR_LINI_2",
    email: "lini2@interiyours.id",
    name: "Agus Wijaya",
    avatarInitials: "AW",
    label: "Koordinator Lini 2",
    area: "Workshop Mobile",
    description: "STP harian Batch 1/2/Tambahan, perakitan pesanan, uji jam 10 menit & rework.",
    homePath: "/lini-2",
  },
  {
    role: "PACKING",
    email: "packing@interiyours.id",
    name: "Siti Rahayu",
    avatarInitials: "SR",
    label: "Tim Packing",
    area: "Workshop Mobile",
    description: "Checklist pengemasan dus & bubble wrap, nomor resi, dan pelacakan drop-off.",
    homePath: "/packing",
  },
  {
    role: "OWNER",
    email: "owner@interiyours.id",
    name: "Hendra Kusuma",
    avatarInitials: "HK",
    label: "Owner",
    area: "Executive Overview",
    description: "Ringkasan omzet omnichannel, margin HPP, efisiensi produksi & persetujuan PO.",
    homePath: "/owner",
  },
];

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN_OPERASIONAL: "Admin Operasional",
  ADMIN_KEUANGAN: "Admin Keuangan",
  KOORDINATOR_LINI_1: "Koordinator Lini 1",
  KOORDINATOR_LINI_2: "Koordinator Lini 2",
  PACKING: "Tim Packing",
  OWNER: "Owner",
};

export function getRoleHomePath(role: Role): string {
  const found = DEMO_ACCOUNTS.find((a) => a.role === role);
  return found ? found.homePath : "/operasional";
}

export function encodeSessionCookie(user: SessionUser): string {
  return Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
}

export function decodeSessionCookie(raw: string | undefined): SessionUser | null {
  if (!raw) return null;
  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    const parsed = JSON.parse(decoded) as Partial<SessionUser>;
    if (parsed && parsed.email && parsed.role && parsed.name) {
      return {
        id: parsed.id ?? "demo",
        email: parsed.email,
        name: parsed.name,
        role: parsed.role,
        avatarInitials: parsed.avatarInitials ?? "IU",
      };
    }
    return null;
  } catch {
    return null;
  }
}
