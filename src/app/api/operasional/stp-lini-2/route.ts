import { NextRequest, NextResponse } from "next/server";
import type { StpL2Batch, StpL2Status } from "@prisma/client";
import { prisma, getDbErrorMessage } from "@/lib/db";
import { generateStpL2Code } from "@/lib/utils";
import { logActivity } from "@/lib/activity";

function classifyCutOffBatch(order: {
  createdAt: Date;
  isCustom: boolean;
  customResiSeparate: boolean;
  notes: string | null;
}): "B01" | "B02" | "T01" {
  if (
    order.isCustom ||
    order.customResiSeparate ||
    (order.notes && /urgent|prioritas|custom|kustom/i.test(order.notes))
  ) {
    return "T01";
  }
  const wibHour = (order.createdAt.getUTCHours() + 7) % 24;
  if (wibHour >= 7 && wibHour < 12) {
    return "B02";
  }
  return "B01";
}

export async function GET() {
  try {
    const [stps, eligibleOrdersRaw, materials, semiFinished] = await Promise.all([
      prisma.stpLini2.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          coordinator: { select: { name: true } },
          orders: {
            include: {
              order: {
                include: {
                  items: {
                    include: {
                      product: {
                        include: {
                          bomItems: { include: { material: true } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          qcChecks: true,
        },
      }),
      prisma.order.findMany({
        where: {
          status: { in: ["BARU", "MENUNGGU_STP"] },
        },
        orderBy: { createdAt: "asc" },
        include: {
          items: {
            include: {
              product: {
                include: {
                  bomItems: { include: { material: true } },
                },
              },
            },
          },
        },
      }),
      prisma.material.findMany({
        where: {
          category: { in: ["BAHAN_PERAKITAN_L2", "BAHAN_PACKING", "BAHAN_BAKU_L1"] },
        },
        orderBy: { sku: "asc" },
      }),
      prisma.semiFinishedStock.findMany({
        orderBy: { componentSku: "asc" },
      }),
    ]);

    const eligibleOrders = eligibleOrdersRaw.map((o) => ({
      ...o,
      suggestedBatch: classifyCutOffBatch(o),
      remainingQty: o.items.reduce(
        (s, it) => s + Math.max(0, it.qty - it.allocatedQty),
        0
      ),
    }));

    const channelSummary = {
      SHOPEE: eligibleOrders.filter((o) => o.channel === "SHOPEE").length,
      TOKOPEDIA: eligibleOrders.filter((o) => o.channel === "TOKOPEDIA").length,
      TIKTOK_SHOP: eligibleOrders.filter((o) => o.channel === "TIKTOK_SHOP").length,
      MANUAL: eligibleOrders.filter(
        (o) => o.channel === "WHATSAPP" || o.channel === "OFFLINE"
      ).length,
    };

    const lini1StockByComponent: Record<string, number> = {};
    for (const sf of semiFinished) {
      lini1StockByComponent[sf.componentSku] = sf.stock;
    }

    return NextResponse.json({
      stps,
      eligibleOrders,
      channelSummary,
      materials,
      semiFinished,
      lini1StockByComponent,
    });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}

interface CreateStpL2Body {
  productionDate: string;
  batch: StpL2Batch;
  orderIds: string[];
  allocations?: Record<string, number>; // optional partial allocation per orderItemId
  notes?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateStpL2Body;

    if (!body.orderIds || body.orderIds.length === 0) {
      return NextResponse.json(
        { error: "Pilih minimal satu pesanan untuk dialokasikan ke batch STP Lini 2." },
        { status: 400 }
      );
    }

    const [selectedOrders, semiFinished, materials] = await Promise.all([
      prisma.order.findMany({
        where: { id: { in: body.orderIds } },
        include: {
          items: {
            include: {
              product: {
                include: {
                  bomItems: { include: { material: true } },
                },
              },
            },
          },
        },
      }),
      prisma.semiFinishedStock.findMany(),
      prisma.material.findMany(),
    ]);

    if (selectedOrders.length === 0) {
      return NextResponse.json(
        { error: "Pesanan terpilih tidak ditemukan." },
        { status: 404 }
      );
    }

    const sfMap = new Map(semiFinished.map((s) => [s.componentSku, s.stock]));
    const matMap = new Map(materials.map((m) => [m.id, m]));

    // HARD-BLOCK stock validation for BOTH L1 SemiFinishedStock AND L2 assembly materials
    const l1Need = new Map<string, { name: string; needed: number }>();
    const l2Need = new Map<string, { sku: string; name: string; needed: number }>();

    for (const ord of selectedOrders) {
      for (const item of ord.items) {
        const remaining = Math.max(0, item.qty - item.allocatedQty);
        const allocQty =
          body.allocations && body.allocations[item.id] !== undefined
            ? Math.min(remaining, Math.max(0, Number(body.allocations[item.id])))
            : remaining > 0
            ? remaining
            : item.qty;

        if (allocQty <= 0) continue;

        for (const bom of item.product.bomItems) {
          const req = allocQty * bom.qtyPerUnit;
          if (bom.stage >= 1 && bom.stage <= 4) {
            const prev = l1Need.get(bom.componentSku);
            l1Need.set(bom.componentSku, {
              name: bom.componentName,
              needed: (prev?.needed ?? 0) + req,
            });
          } else {
            const prev = l2Need.get(bom.materialId);
            l2Need.set(bom.materialId, {
              sku: bom.material.sku,
              name: bom.material.name,
              needed: (prev?.needed ?? 0) + req,
            });
          }
        }
      }
    }

    const shortages: string[] = [];
    for (const [sku, info] of l1Need.entries()) {
      const avail = sfMap.get(sku) ?? 0;
      if (avail < info.needed) {
        shortages.push(
          `${sku} (${info.name}): butuh ${info.needed} pcs, tersedia ${avail} pcs`
        );
      }
    }
    for (const [matId, info] of l2Need.entries()) {
      const mat = matMap.get(matId);
      const avail = mat?.stock ?? 0;
      if (avail < info.needed) {
        shortages.push(
          `${info.sku} (${info.name}): butuh ${info.needed}, tersedia ${avail}`
        );
      }
    }

    if (shortages.length > 0) {
      return NextResponse.json(
        {
          error: `Penerbitan STP Lini 2 diblokir karena stok tidak mencukupi: ${shortages.join("; ")}`,
          shortages,
        },
        { status: 400 }
      );
    }

    const prodDate = body.productionDate
      ? new Date(body.productionDate)
      : new Date();
    const batch: StpL2Batch = body.batch || "B01";

    let stpCode = generateStpL2Code(batch, prodDate);
    let suffix = 1;
    while (await prisma.stpLini2.findUnique({ where: { stpCode } })) {
      suffix += 1;
      stpCode = `${generateStpL2Code(batch, prodDate)}-${suffix}`;
    }

    const coordinator = await prisma.user.findFirst({
      where: { role: "KOORDINATOR_LINI_2" },
    });

    const created = await prisma.$transaction(async (tx) => {
      const orderLinks: Array<{
        orderId: string;
        priority: number;
        assemblyStatus: string;
        targetQty: number;
        assembledQty: number;
      }> = [];
      const qcCreates: Array<{
        orderId: string;
        itemSku: string;
        result: "PENDING";
      }> = [];

      for (let idx = 0; idx < selectedOrders.length; idx++) {
        const ord = selectedOrders[idx];
        let totalAllocatedThisBatch = 0;
        let allItemsFullyAllocated = true;

        for (const item of ord.items) {
          const remaining = Math.max(0, item.qty - item.allocatedQty);
          const allocQty =
            body.allocations && body.allocations[item.id] !== undefined
              ? Math.min(remaining, Math.max(0, Number(body.allocations[item.id])))
              : remaining > 0
              ? remaining
              : item.qty;

          if (allocQty > 0) {
            totalAllocatedThisBatch += allocQty;
            const newAlloc = Math.min(item.qty, item.allocatedQty + allocQty);
            await tx.orderItem.update({
              where: { id: item.id },
              data: { allocatedQty: newAlloc },
            });
            if (newAlloc < item.qty) {
              allItemsFullyAllocated = false;
            }
            // Create QcCheck per OrderItem!
            qcCreates.push({
              orderId: ord.id,
              itemSku: item.variantSku ?? item.product.sku,
              result: "PENDING",
            });
          } else if (item.allocatedQty < item.qty) {
            allItemsFullyAllocated = false;
          }
        }

        if (totalAllocatedThisBatch > 0) {
          orderLinks.push({
            orderId: ord.id,
            priority: idx + 1,
            assemblyStatus: "ANTRIAN",
            targetQty: totalAllocatedThisBatch,
            assembledQty: 0,
          });

          if (allItemsFullyAllocated) {
            await tx.order.update({
              where: { id: ord.id },
              data: { status: "PROSES_LINI_2" },
            });
          }
        }
      }

      const stp = await tx.stpLini2.create({
        data: {
          stpCode,
          productionDate: prodDate,
          batch,
          status: "TERBIT",
          coordinatorId: coordinator?.id ?? null,
          notes: body.notes?.trim() || null,
          orders: { create: orderLinks },
          qcChecks: { create: qcCreates },
        },
        include: {
          orders: { include: { order: { include: { items: true } } } },
          qcChecks: true,
        },
      });

      return stp;
    });

    await logActivity({
      actorName: "Admin Operasional",
      actorRole: "ADMIN_OPERASIONAL",
      module: "STP_L2",
      action: "TERBITKAN_STP_L2",
      targetCode: created.stpCode,
      details: `Batch ${batch} berisi ${created.orders.length} pesanan dan ${created.qcChecks.length} item QC`,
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
      status: StpL2Status;
      notes?: string;
    };

    if (!body.id || !body.status) {
      return NextResponse.json(
        { error: "ID STP Lini 2 dan status wajib diisi." },
        { status: 400 }
      );
    }

    const updated = await prisma.stpLini2.update({
      where: { id: body.id },
      data: {
        status: body.status,
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
      },
      include: {
        orders: { include: { order: true } },
        qcChecks: true,
      },
    });

    return NextResponse.json({ stp: updated });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}
