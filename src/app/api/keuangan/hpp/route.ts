import { NextRequest, NextResponse } from "next/server";
import { prisma, getDbErrorMessage } from "@/lib/db";

export async function GET() {
  try {
    const [products, packingMaterials, overheadTx, orderItems, payrollItems, stpL1Logs] =
      await Promise.all([
        prisma.product.findMany({
          where: { isActive: true },
          orderBy: { sku: "asc" },
          include: {
            variants: true,
            bomItems: {
              include: {
                material: {
                  select: {
                    id: true,
                    sku: true,
                    name: true,
                    unit: true,
                    unitCost: true,
                    pointsPerUnit: true,
                  },
                },
              },
            },
            hppRecords: {
              orderBy: { calculatedAt: "desc" },
            },
          },
        }),
        prisma.material.findMany({
          where: { category: "BAHAN_PACKING" },
          select: { sku: true, name: true, unitCost: true, unitLengthMeters: true },
        }),
        prisma.financeTransaction.findMany({
          where: {
            type: "PENGELUARAN",
            category: { in: ["LISTRIK", "OPERASIONAL"] },
          },
          select: { amount: true },
        }),
        prisma.orderItem.findMany({
          select: { productId: true, qty: true },
        }),
        prisma.payrollItem.findMany({
          include: { employee: { select: { division: true } } },
        }),
        prisma.stpLini1DailyLog.findMany({
          select: { stpItem: { select: { componentSku: true } } },
        }),
      ]);

    const dusCost =
      packingMaterials.find((m) => m.sku === "PK-DUS-30")?.unitCost ?? 3500;
    const bubbleMat = packingMaterials.find((m) => m.sku === "PK-BUBBLE-125");
    const bubblePerMeter = bubbleMat
      ? Math.round(bubbleMat.unitCost / (bubbleMat.unitLengthMeters || 50))
      : 3300;
    const busaSudutCost =
      packingMaterials.find((m) => m.sku === "PK-BUSA-SDT")?.unitCost ?? 1500;
    const basePackingUnitCost = Math.round(
      dusCost + bubblePerMeter * 1.5 + busaSudutCost * 2
    );

    const totalOverheadMonthly = overheadTx.reduce((s, t) => s + t.amount, 0);
    const totalUnitsVolume = Math.max(
      100,
      orderItems.reduce((s, it) => s + it.qty, 0) * 15
    );
    const overheadPerUnit = Math.round(totalOverheadMonthly / totalUnitsVolume);

    const lini2PayrollTotal = payrollItems
      .filter((p) => p.employee.division === "LINI_2")
      .reduce((s, p) => s + p.netPay, 0);
    const lini2LaborPerUnit =
      lini2PayrollTotal > 0 ? Math.round(lini2PayrollTotal / 600) : 3500;

    const producedSkus = new Set(stpL1Logs.map((l) => l.stpItem.componentSku));
    const orderedProductIds = new Set(orderItems.map((o) => o.productId));

    const periodSet = new Set<string>();
    const categorySet = new Set<string>();

    const items = products.map((product) => {
      categorySet.add(product.category);
      for (const r of product.hppRecords) periodSet.add(r.period);

      const bomMaterialCost = Math.round(
        product.bomItems.reduce((sum, b) => {
          const ptsPerUnit = b.material.pointsPerUnit || 1;
          const costPerPoint = b.material.unitCost / ptsPerUnit;
          const itemCost =
            b.pointsRequired > 0
              ? costPerPoint * b.pointsRequired
              : b.material.unitCost * b.qtyPerUnit;
          return sum + itemCost;
        }, 0)
      );

      const bomLaborCost = Math.round(
        product.bomItems.reduce((sum, b) => sum + b.wagePerPcs * b.qtyPerUnit, 0)
      );

      const isMirror = product.category.toLowerCase().includes("cermin");
      // Fulfillment / packing cost is separated from manufacturing HPP
      const suggestedPackingCost = isMirror
        ? Math.round(basePackingUnitCost + busaSudutCost * 2)
        : basePackingUnitCost;
      const suggestedLaborCost = bomLaborCost + lini2LaborPerUnit;
      const suggestedOverheadCost = Math.max(2500, overheadPerUnit);

      const latestActual = product.hppRecords[0] ?? null;
      // Manufacturing HPP = Material + Labor + Overhead (strictly excludes packingCost)
      const latestManufacturingActual = latestActual
        ? latestActual.materialCost + latestActual.laborCost + latestActual.overheadCost
        : null;

      const estimatedManufacturingHpp =
        bomMaterialCost > 0
          ? bomMaterialCost + suggestedLaborCost + suggestedOverheadCost
          : product.hppEstimate > 0
            ? product.hppEstimate
            : 0;

      const hasProductionData =
        orderedProductIds.has(product.id) ||
        product.bomItems.some((b) => producedSkus.has(b.componentSku));

      let hppStatus:
        | "HPP_TERSEDIA"
        | "PERLU_DIPERBARUI"
        | "SIAP_DIHITUNG"
        | "MENUNGGU_DATA_PRODUKSI"
        | "MENUNGGU_BOM";

      if (product.bomItems.length === 0 && !latestActual) {
        hppStatus = "MENUNGGU_BOM";
      } else if (latestManufacturingActual !== null) {
        const variancePct =
          estimatedManufacturingHpp > 0
            ? Math.abs(latestManufacturingActual - estimatedManufacturingHpp) /
              estimatedManufacturingHpp
            : 0;
        hppStatus = variancePct > 0.12 ? "PERLU_DIPERBARUI" : "HPP_TERSEDIA";
      } else if (!hasProductionData) {
        hppStatus = "MENUNGGU_DATA_PRODUKSI";
      } else {
        hppStatus = "SIAP_DIHITUNG";
      }

      const activeHpp =
        latestManufacturingActual !== null
          ? latestManufacturingActual
          : estimatedManufacturingHpp;
      const marginPercent =
        product.sellingPrice > 0 && activeHpp > 0
          ? Number(
              (((product.sellingPrice - activeHpp) / product.sellingPrice) * 100).toFixed(1)
            )
          : 0;

      return {
        id: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category,
        type: product.type,
        size: product.size,
        color: product.color,
        sellingPrice: product.sellingPrice,
        hppEstimate: estimatedManufacturingHpp,
        hppActual: latestManufacturingActual,
        fulfillmentPackingCost: latestActual?.packingCost ?? suggestedPackingCost,
        lastPeriod: latestActual?.period ?? null,
        hppStatus,
        marginPercent,
        bomCount: product.bomItems.length,
        bomMaterialCost,
        bomLaborCost,
        suggestedHpp: {
          materialCost: bomMaterialCost,
          laborCost: suggestedLaborCost,
          overheadCost: suggestedOverheadCost,
          packingCost: suggestedPackingCost,
        },
        bomItems: product.bomItems,
        hppRecords: product.hppRecords.map((r) => ({
          ...r,
          manufacturingHpp: r.materialCost + r.laborCost + r.overheadCost,
        })),
      };
    });

    const summary = {
      totalProducts: items.length,
      hppTersedia: items.filter((i) => i.hppStatus === "HPP_TERSEDIA").length,
      siapDihitung: items.filter((i) => i.hppStatus === "SIAP_DIHITUNG").length,
      menungguDataProduksi: items.filter(
        (i) => i.hppStatus === "MENUNGGU_DATA_PRODUKSI"
      ).length,
      menungguBom: items.filter((i) => i.hppStatus === "MENUNGGU_BOM").length,
      perluDiperbarui: items.filter((i) => i.hppStatus === "PERLU_DIPERBARUI")
        .length,
      avgMargin:
        items.filter((i) => i.marginPercent > 0).length > 0
          ? Number(
              (
                items
                  .filter((i) => i.marginPercent > 0)
                  .reduce((sum, i) => sum + i.marginPercent, 0) /
                items.filter((i) => i.marginPercent > 0).length
              ).toFixed(1)
            )
          : 0,
    };

    return NextResponse.json({
      items,
      summary,
      categories: Array.from(categorySet).sort(),
      availablePeriods: Array.from(periodSet).sort((a, b) => b.localeCompare(a)),
    });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const productId = String(body.productId ?? "");
    const calcType = String(body.calcType ?? "AKTUAL");
    const period = String(body.period ?? "2026-12").trim();
    const materialCost = Math.max(0, Math.round(Number(body.materialCost ?? 0)));
    const laborCost = Math.max(0, Math.round(Number(body.laborCost ?? 0)));
    const overheadCost = Math.max(0, Math.round(Number(body.overheadCost ?? 0)));
    const packingCost = Math.max(0, Math.round(Number(body.packingCost ?? 0)));
    const sellingPriceInput = Math.max(
      0,
      Math.round(Number(body.sellingPrice ?? 0))
    );
    const updateSellingPrice = Boolean(body.updateSellingPrice);

    if (!productId || !period) {
      return NextResponse.json(
        { error: "Produk dan periode perhitungan wajib diisi." },
        { status: 400 }
      );
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan." },
        { status: 404 }
      );
    }

    // P0 Split: Manufacturing HPP = Material + Tenaga Kerja + Overhead (packingCost stored separately as Fulfillment)
    const totalHpp = materialCost + laborCost + overheadCost;
    const sellingPrice =
      sellingPriceInput > 0 ? sellingPriceInput : product.sellingPrice;
    const marginPercent =
      sellingPrice > 0
        ? Number((((sellingPrice - totalHpp) / sellingPrice) * 100).toFixed(1))
        : 0;

    const result = await prisma.$transaction(async (tx) => {
      const record = await tx.hppRecord.create({
        data: {
          productId,
          period,
          materialCost,
          laborCost,
          overheadCost,
          packingCost,
          totalHpp,
          sellingPrice,
          marginPercent,
        },
      });

      const productUpdate: { hppEstimate?: number; sellingPrice?: number } = {};
      if (calcType === "ESTIMASI" || product.hppEstimate === 0) {
        productUpdate.hppEstimate = totalHpp;
      }
      if (updateSellingPrice && sellingPriceInput > 0) {
        productUpdate.sellingPrice = sellingPriceInput;
      }

      if (Object.keys(productUpdate).length > 0) {
        await tx.product.update({
          where: { id: productId },
          data: productUpdate,
        });
      }

      return record;
    });

    return NextResponse.json({ record: result }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const productId = String(body.productId ?? "");
    const sellingPrice = Math.round(Number(body.sellingPrice ?? 0));

    if (!productId || !Number.isFinite(sellingPrice) || sellingPrice <= 0) {
      return NextResponse.json(
        { error: "Produk dan harga jual baru wajib valid." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id: productId },
        data: { sellingPrice },
      });

      const latestHpp = await tx.hppRecord.findFirst({
        where: { productId },
        orderBy: { calculatedAt: "desc" },
      });

      if (latestHpp) {
        const mfgHpp =
          latestHpp.materialCost + latestHpp.laborCost + latestHpp.overheadCost;
        const marginPercent = Number(
          (((sellingPrice - mfgHpp) / sellingPrice) * 100).toFixed(1)
        );
        await tx.hppRecord.update({
          where: { id: latestHpp.id },
          data: { sellingPrice, totalHpp: mfgHpp, marginPercent },
        });
      }

      return product;
    });

    return NextResponse.json({ product: result });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 400 }
    );
  }
}
