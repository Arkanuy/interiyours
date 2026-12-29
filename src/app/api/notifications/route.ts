import { NextResponse } from "next/server";
import prisma, { getDbErrorMessage } from "@/lib/db";
import { getSessionUser } from "@/lib/auth-server";

export async function GET(request: Request) {
  try {
    const session = await getSessionUser();
    const { searchParams } = new URL(request.url);
    const roleFilter = searchParams.get("role") ?? session?.role ?? undefined;

    const notifications = await prisma.notification.findMany({
      where: roleFilter
        ? {
            OR: [{ role: roleFilter }, { role: null }],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return NextResponse.json({
      notifications,
      unreadCount,
    });
  } catch (error) {
    return NextResponse.json(
      { error: getDbErrorMessage(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSessionUser();
    const body = (await request.json()) as {
      id?: string;
      markAll?: boolean;
      role?: string;
    };

    if (body.markAll) {
      const targetRole = body.role ?? session?.role;
      await prisma.notification.updateMany({
        where: targetRole
          ? {
              isRead: false,
              OR: [{ role: targetRole }, { role: null }],
            }
          : { isRead: false },
        data: { isRead: true },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.id) {
      const updated = await prisma.notification.update({
        where: { id: body.id },
        data: { isRead: true },
      });
      return NextResponse.json({ notification: updated });
    }

    return NextResponse.json(
      { error: "Parameter id atau markAll diperlukan." },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: getDbErrorMessage(error) },
      { status: 500 }
    );
  }
}
