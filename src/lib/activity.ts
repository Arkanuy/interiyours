import prisma from "@/lib/db";

export async function logActivity(params: {
  actorName: string;
  actorRole: string;
  module: string;
  action: string;
  targetCode?: string;
  details?: string;
}) {
  try {
    return await prisma.activityLog.create({
      data: {
        actorName: params.actorName,
        actorRole: params.actorRole,
        module: params.module,
        action: params.action,
        targetCode: params.targetCode ?? null,
        details: params.details ?? null,
      },
    });
  } catch {
    return null;
  }
}

export async function createNotification(params: {
  userId?: string;
  role?: string;
  title: string;
  body: string;
  link?: string;
}) {
  try {
    return await prisma.notification.create({
      data: {
        userId: params.userId ?? null,
        role: params.role ?? null,
        title: params.title,
        body: params.body,
        link: params.link ?? null,
      },
    });
  } catch {
    return null;
  }
}
