import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export async function isDatabaseAvailable(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export function getDbErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (
      error.message.includes("Can't reach database server") ||
      error.message.includes("ECONNREFUSED")
    ) {
      return "Database PostgreSQL tidak dapat dijangkau. Jalankan `docker compose up -d` di folder web lalu coba lagi.";
    }
    return error.message;
  }
  return "Terjadi kesalahan koneksi database.";
}

export default prisma;
