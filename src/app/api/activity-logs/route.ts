import { NextResponse } from "next/server";
import prisma, { getDbErrorMessage } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const moduleFilter = searchParams.get("module");
    const roleFilter = searchParams.get("role");
    const limitParam = Number(searchParams.get("limit") ?? "40");
    const take = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 100) : 40;

    const logs = await prisma.activityLog.findMany({
      where: {
        ...(moduleFilter ? { module: moduleFilter } : {}),
        ...(roleFilter ? { actorRole: roleFilter } : {}),
      },
      orderBy: { createdAt: "desc" },
      take,
    });

    return NextResponse.json({ logs });
  } catch (error) {
    return NextResponse.json(
      { error: getDbErrorMessage(error) },
      { status: 500 }
    );
  }
}
