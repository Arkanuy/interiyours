import { NextResponse } from "next/server";
import { prisma, getDbErrorMessage } from "@/lib/db";

export async function GET() {
  try {
    const [
      orders,
      stpL1List,
      stpL2List,
      materials,
      procurements,
      packingTasks,
    ] = await Promise.all([
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          items: true,
          packingTask: true,
        },
        take: 50,
      }),
      prisma.stpLini1.findMany({
        orderBy: { createdAt: "desc" },
        include: { items: true },
        take: 10,
      }),
      prisma.stpLini2.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          orders: { include: { order: true } },
          qcChecks: true,
        },
        take: 10,
      }),
      prisma.material.findMany({
        orderBy: { sku: "asc" },
      }),
      prisma.procurementRequest.findMany({
        where: { status: { in: ["PENGAJUAN", "DISETUJUI", "DIPESAN"] } },
        include: { material: true },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.packingTask.findMany({
        where: { status: { not: "DROPOFF_SELESAI" } },
      }),
    ]);

    const activeStatuses = new Set([
      "BARU",
      "MENUNGGU_STP",
      "PROSES_LINI_2",
      "QC_PASS",
      "QC_REWORK",
      "PACKING",
      "SIAP_KIRIM",
    ]);

    const activeOrders = orders.filter((o) => activeStatuses.has(o.status));
    const awaitingStpCount = orders.filter(
      (o) => o.status === "BARU" || o.status === "MENUNGGU_STP"
    ).length;
    const inLini2Count = orders.filter(
      (o) => o.status === "PROSES_LINI_2" || o.status === "QC_REWORK"
    ).length;
    const readyToShipCount = orders.filter(
      (o) => o.status === "SIAP_KIRIM" || o.status === "PACKING"
    ).length;

    const activeRevenue = activeOrders.reduce((s, o) => s + o.totalAmount, 0);

    const criticalMaterials = materials
      .filter((m) => m.stock <= m.minStock * 1.25)
      .sort((a, b) => a.stock / Math.max(a.minStock, 1) - b.stock / Math.max(b.minStock, 1));

    const activeStpL1 = stpL1List
      .filter((s) => s.status !== "SELESAI")
      .map((s) => {
        const target = s.items.reduce((acc, it) => acc + it.targetQty, 0);
        const done = s.items.reduce((acc, it) => acc + it.completedQty, 0);
        return {
          id: s.id,
          stpCode: s.stpCode,
          status: s.status,
          weekStartDate: s.weekStartDate,
          weekEndDate: s.weekEndDate,
          totalPoints: s.totalPoints,
          targetQty: target,
          completedQty: done,
          itemCount: s.items.length,
        };
      });

    const activeStpL2 = stpL2List
      .filter((s) => s.status !== "SELESAI")
      .map((s) => {
        const totalOrders = s.orders.length;
        const doneOrders = s.orders.filter(
          (o) => o.assemblyStatus === "SELESAI"
        ).length;
        const qcPassed = s.qcChecks.filter((q) => q.result === "LOLOS").length;
        const qcRework = s.qcChecks.filter((q) => q.result === "REWORK").length;
        return {
          id: s.id,
          stpCode: s.stpCode,
          batch: s.batch,
          status: s.status,
          productionDate: s.productionDate,
          totalOrders,
          doneOrders,
          qcPassed,
          qcRework,
        };
      });

    const channelBreakdown = orders.reduce<Record<string, number>>((acc, o) => {
      acc[o.channel] = (acc[o.channel] ?? 0) + 1;
      return acc;
    }, {});

    return NextResponse.json({
      kpis: {
        activeOrdersCount: activeOrders.length,
        awaitingStpCount,
        inLini2Count,
        readyToShipCount,
        packingQueueCount: packingTasks.length,
        criticalMaterialsCount: criticalMaterials.filter(
          (m) => m.stock <= m.minStock
        ).length,
        pendingProcurementsCount: procurements.filter(
          (p) => p.status === "PENGAJUAN"
        ).length,
        activeRevenue,
      },
      activeStpL1,
      activeStpL2,
      criticalMaterials: criticalMaterials.slice(0, 8),
      recentOrders: orders.slice(0, 8),
      pendingProcurements: procurements.slice(0, 5),
      channelBreakdown,
    });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}
