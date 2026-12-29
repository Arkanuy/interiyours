import { NextRequest, NextResponse } from "next/server";
import type { StpL1Status } from "@prisma/client";
import { prisma, getDbErrorMessage } from "@/lib/db";
import { generateStpL1Code } from "@/lib/utils";
import { logActivity } from "@/lib/activity";

export async function GET() {
  try {
    const now = new Date();
    const fourWeeksAgo = new Date(now.getTime() - 28 * 86400000);

    const [stps, materials, products, recentOrders, employees, semiFinished] =
      await Promise.all([
        prisma.stpLini1.findMany({
          orderBy: { createdAt: "desc" },
          include: {
            items: true,
            dailyLogs: { orderBy: { logDate: "asc" } },
            createdBy: { select: { name: true } },
          },
        }),
        prisma.material.findMany({
          orderBy: { sku: "asc" },
        }),
        prisma.product.findMany({
          where: { isActive: true },
          include: {
            bomItems: {
              include: { material: true },
            },
          },
        }),
        prisma.order.findMany({
          where: { createdAt: { gte: fourWeeksAgo }, status: { not: "DIBATALKAN" } },
          include: { items: true },
        }),
        prisma.employee.findMany({
          where: { division: "LINI_1", isActive: true },
          orderBy: { empCode: "asc" },
        }),
        prisma.semiFinishedStock.findMany({
          orderBy: { componentSku: "asc" },
        }),
      ]);

    const semiStockMap = new Map(semiFinished.map((s) => [s.componentSku, s]));

    // Historical QC Pass Rate across Lini 1 items
    let totalDoneHist = 0;
    let totalDefectHist = 0;
    const inProgressMap = new Map<string, number>();

    for (const stp of stps) {
      for (const it of stp.items) {
        totalDoneHist += it.completedQty;
        totalDefectHist += it.defectQty;
        if (stp.status !== "SELESAI") {
          const remaining = Math.max(0, it.targetQty - it.completedQty);
          inProgressMap.set(
            it.componentSku,
            (inProgressMap.get(it.componentSku) ?? 0) + remaining
          );
        }
      }
    }

    const qcPassRate =
      totalDoneHist + totalDefectHist > 0
        ? Math.max(0.75, totalDoneHist / (totalDoneHist + totalDefectHist))
        : 0.95;

    // 4-Week Weighted Moving Average (WMA): 40% W1, 30% W2, 20% W3, 10% W4 + Unfulfilled Orders (PP)
    const weeklySalesByProduct = new Map<string, [number, number, number, number]>();
    const pendingDemandByProduct = new Map<string, number>();
    const activeOrderStatuses = new Set(["BARU", "MENUNGGU_STP", "PROSES_LINI_2"]);

    for (const order of recentOrders) {
      const daysAgo = Math.floor(
        (now.getTime() - order.createdAt.getTime()) / 86400000
      );
      const weekBucket = Math.min(3, Math.max(0, Math.floor(daysAgo / 7)));

      for (const item of order.items) {
        const arr = weeklySalesByProduct.get(item.productId) ?? [0, 0, 0, 0];
        arr[weekBucket] += item.qty;
        weeklySalesByProduct.set(item.productId, arr);

        if (activeOrderStatuses.has(order.status)) {
          pendingDemandByProduct.set(
            item.productId,
            (pendingDemandByProduct.get(item.productId) ?? 0) + item.qty
          );
        }
      }
    }

    const componentMap = new Map<
      string,
      {
        componentSku: string;
        componentName: string;
        operatorStage: number;
        pointsPerPcs: number;
        wagePerPcs: number;
        minutesPerPcs: number;
        materialId: string;
        materialSku: string;
        materialName: string;
        predictedDemand: number;
        unfulfilledDemand: number;
        safetyStock: number;
        stockReady: number;
        inProgressQty: number;
        minStock: number;
        qcPassRatePct: number;
        recommendedQty: number;
      }
    >();

    for (const product of products) {
      const wSales = weeklySalesByProduct.get(product.id) ?? [0, 0, 0, 0];
      const wmaPd = Math.ceil(
        wSales[0] * 0.4 + wSales[1] * 0.3 + wSales[2] * 0.2 + wSales[3] * 0.1
      );
      const demand = pendingDemandByProduct.get(product.id) ?? 0;
      const l1Boms = product.bomItems.filter((b) => b.stage >= 1 && b.stage <= 4);

      for (const bom of l1Boms) {
        const sf = semiStockMap.get(bom.componentSku);
        const st = sf?.stock ?? 0;
        const minSt = sf?.minStock ?? 10;
        const ps = inProgressMap.get(bom.componentSku) ?? 0;
        const pd = Math.max(minSt, wmaPd);
        const sp = Math.ceil(pd * 0.15);
        const rawRp = Math.max(0, pd + demand + sp - st - ps);
        const adjustedRp = rawRp > 0 ? Math.ceil(rawRp / qcPassRate) : 0;

        const existing = componentMap.get(bom.componentSku);
        if (!existing) {
          componentMap.set(bom.componentSku, {
            componentSku: bom.componentSku,
            componentName: bom.componentName,
            operatorStage: bom.stage,
            pointsPerPcs: bom.pointsRequired,
            wagePerPcs: bom.wagePerPcs || 2000,
            minutesPerPcs: bom.minutesPerPcs || 8,
            materialId: bom.materialId,
            materialSku: bom.material.sku,
            materialName: bom.material.name,
            predictedDemand: pd,
            unfulfilledDemand: demand,
            safetyStock: sp,
            stockReady: st,
            inProgressQty: ps,
            minStock: minSt,
            qcPassRatePct: Math.round(qcPassRate * 100),
            recommendedQty: adjustedRp,
          });
        } else {
          existing.unfulfilledDemand += demand;
          existing.predictedDemand = Math.max(existing.predictedDemand, pd);
          existing.safetyStock = Math.ceil(existing.predictedDemand * 0.15);
          const nextRaw = Math.max(
            0,
            existing.predictedDemand +
              existing.unfulfilledDemand +
              existing.safetyStock -
              existing.stockReady -
              existing.inProgressQty
          );
          existing.recommendedQty =
            nextRaw > 0 ? Math.ceil(nextRaw / qcPassRate) : 0;
        }
      }
    }

    return NextResponse.json({
      stps,
      materials,
      semiFinished,
      qcPassRatePct: Math.round(qcPassRate * 100),
      components: Array.from(componentMap.values()),
      operators: employees,
    });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}

interface CreateStpL1Body {
  weekStartDate: string;
  weekEndDate: string;
  status?: StpL1Status;
  notes?: string;
  scheduleSummary?: string;
  items: Array<{
    componentSku: string;
    componentName: string;
    operatorStage: number;
    targetQty: number;
    pointsPerPcs: number;
    wagePerPcs: number;
  }>;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateStpL1Body;

    if (!body.items || body.items.length === 0) {
      return NextResponse.json(
        { error: "Minimal satu komponen target STP Lini 1 harus dipilih." },
        { status: 400 }
      );
    }

    const startDate = body.weekStartDate
      ? new Date(body.weekStartDate)
      : new Date();
    const endDate = body.weekEndDate
      ? new Date(body.weekEndDate)
      : new Date(startDate.getTime() + 4 * 86400000);

    const existingCount = await prisma.stpLini1.count();
    let seq = existingCount + 1;
    let stpCode = generateStpL1Code(seq, startDate);
    while (await prisma.stpLini1.findUnique({ where: { stpCode } })) {
      seq += 1;
      stpCode = generateStpL1Code(seq, startDate);
    }

    const totalPoints = body.items.reduce(
      (sum, it) => sum + it.targetQty * (it.pointsPerPcs || 1),
      0
    );

    const combinedNotes = [body.notes?.trim(), body.scheduleSummary?.trim()]
      .filter(Boolean)
      .join(" | ");

    const created = await prisma.stpLini1.create({
      data: {
        stpCode,
        weekStartDate: startDate,
        weekEndDate: endDate,
        status: body.status ?? "TERBIT",
        totalPoints: Number(totalPoints.toFixed(2)),
        notes: combinedNotes || null,
        items: {
          create: body.items.map((it) => ({
            componentSku: it.componentSku,
            componentName: it.componentName,
            operatorStage: it.operatorStage,
            targetQty: Math.max(1, Number(it.targetQty)),
            pointsPerPcs: Number(it.pointsPerPcs) || 1,
            wagePerPcs: Number(it.wagePerPcs) || 2000,
          })),
        },
      },
      include: {
        items: true,
        dailyLogs: true,
      },
    });

    await logActivity({
      actorName: "Admin Operasional",
      actorRole: "ADMIN_OPERASIONAL",
      module: "STP_L1",
      action: "TERBITKAN_STP_L1",
      targetCode: created.stpCode,
      details: `${created.items.length} SKU komponen, total ${created.totalPoints} pt`,
    });

    return NextResponse.json({ stp: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      id: string;
      action?: "status" | "revise";
      status?: StpL1Status;
      notes?: string;
      items?: Array<{ id: string; targetQty: number }>;
    };

    if (!body.id) {
      return NextResponse.json(
        { error: "ID STP wajib diisi." },
        { status: 400 }
      );
    }

    if (body.action === "revise" && body.items) {
      const updated = await prisma.$transaction(async (tx) => {
        for (const item of body.items ?? []) {
          await tx.stpLini1Item.update({
            where: { id: item.id },
            data: { targetQty: Math.max(1, Number(item.targetQty) || 1) },
          });
        }
        const refreshedItems = await tx.stpLini1Item.findMany({
          where: { stpId: body.id },
        });
        const totalPoints = refreshedItems.reduce(
          (s, it) => s + it.targetQty * it.pointsPerPcs,
          0
        );
        return tx.stpLini1.update({
          where: { id: body.id },
          data: {
            totalPoints: Number(totalPoints.toFixed(2)),
            ...(body.notes !== undefined ? { notes: body.notes } : {}),
          },
          include: { items: true, dailyLogs: true },
        });
      });

      await logActivity({
        actorName: "Admin Operasional",
        actorRole: "ADMIN_OPERASIONAL",
        module: "STP_L1",
        action: "REVISI_STP_L1",
        targetCode: updated.stpCode,
        details: body.notes ?? "Revisi target kuantitas komponen STP Lini 1",
      });

      return NextResponse.json({ stp: updated });
    }

    if (!body.status) {
      return NextResponse.json(
        { error: "Status baru wajib diisi." },
        { status: 400 }
      );
    }

    const updated = await prisma.stpLini1.update({
      where: { id: body.id },
      data: {
        status: body.status,
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
      },
      include: { items: true, dailyLogs: true },
    });

    return NextResponse.json({ stp: updated });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}
