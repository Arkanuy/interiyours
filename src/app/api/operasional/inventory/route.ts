import { NextRequest, NextResponse } from "next/server";
import type { PoStatus, ProcurementStatus } from "@prisma/client";
import { prisma, getDbErrorMessage } from "@/lib/db";
import { formatYyyymmdd } from "@/lib/utils";
import { logActivity } from "@/lib/activity";

const OWNER_APPROVAL_THRESHOLD = 1_000_000;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") ?? "ALL";
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();

    const [
      materials,
      procurementsRaw,
      purchaseOrders,
      activeStpL1,
      semiFinished,
      suppliers,
    ] = await Promise.all([
      prisma.material.findMany({
        orderBy: [{ category: "asc" }, { sku: "asc" }],
        include: {
          bomItems: {
            include: { product: { select: { sku: true, name: true } } },
          },
          procurementRequests: {
            orderBy: { createdAt: "desc" },
            take: 5,
          },
        },
      }),
      prisma.procurementRequest.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          material: true,
          requestedBy: { select: { name: true } },
          approvedBy: { select: { name: true } },
          purchaseOrders: true,
        },
      }),
      prisma.purchaseOrder.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          procurement: {
            include: { material: true },
          },
          supplier: { select: { id: true, code: true, name: true, phone: true } },
          bill: { select: { id: true, billCode: true, status: true, amount: true } },
        },
      }),
      prisma.stpLini1.findMany({
        where: { status: { in: ["TERBIT", "BERJALAN", "QC"] } },
        include: { items: true },
      }),
      prisma.semiFinishedStock.findMany({
        orderBy: [{ operatorStage: "asc" }, { componentSku: "asc" }],
      }),
      prisma.supplier.findMany({
        orderBy: { code: "asc" },
        include: { _count: { select: { purchaseOrders: true } } },
      }),
    ]);

    const filteredMaterials = materials.filter((m) => {
      if (category !== "ALL" && m.category !== category) return false;
      if (q) {
        const hay = `${m.sku} ${m.name} ${m.supplierName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const procurements = procurementsRaw.map((pr) => ({
      ...pr,
      needsOwnerApproval: pr.estimatedCost >= OWNER_APPROVAL_THRESHOLD,
    }));

    const activePointsTotal = activeStpL1.reduce((s, stp) => s + stp.totalPoints, 0);

    return NextResponse.json({
      materials: filteredMaterials,
      semiFinished,
      procurements,
      purchaseOrders,
      suppliers,
      summary: {
        totalMaterials: materials.length,
        totalSemiFinished: semiFinished.length,
        totalSuppliers: suppliers.filter((s) => s.isActive).length,
        criticalCount: materials.filter((m) => m.stock <= m.minStock).length,
        lowCount: materials.filter(
          (m) => m.stock > m.minStock && m.stock <= m.minStock * 1.5
        ).length,
        totalInventoryValue: materials.reduce(
          (s, m) => s + Math.round(m.stock * m.unitCost),
          0
        ),
        activeAllocatedPoints: Number(activePointsTotal.toFixed(1)),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? "create_procurement");

    if (action === "create_supplier") {
      const name = String(body.name ?? "").trim();
      if (!name) {
        return NextResponse.json(
          { error: "Nama supplier wajib diisi." },
          { status: 400 }
        );
      }
      const count = await prisma.supplier.count();
      let seq = count + 1;
      let code = `SUP-${String(seq).padStart(3, "0")}`;
      while (await prisma.supplier.findUnique({ where: { code } })) {
        seq += 1;
        code = `SUP-${String(seq).padStart(3, "0")}`;
      }

      const supplier = await prisma.supplier.create({
        data: {
          code,
          name,
          phone: body.phone ? String(body.phone).trim() : null,
          email: body.email ? String(body.email).trim() : null,
          address: body.address ? String(body.address).trim() : null,
          category: body.category ? String(body.category).trim() : "MDF_KAYU",
        },
      });

      await logActivity({
        actorName: "Admin Operasional",
        actorRole: "ADMIN_OPERASIONAL",
        module: "STOK",
        action: "TAMBAH_SUPPLIER",
        targetCode: supplier.code,
        details: supplier.name,
      });

      return NextResponse.json({ supplier }, { status: 201 });
    }

    if (action === "create_po") {
      const supplierId = body.supplierId ? String(body.supplierId) : null;
      let supplierName = String(body.supplierName ?? "").trim();
      if (supplierId && !supplierName) {
        const sup = await prisma.supplier.findUnique({ where: { id: supplierId } });
        if (sup) supplierName = sup.name;
      }

      const totalAmount = Math.max(0, Number(body.totalAmount) || 0);
      const procurementId = body.procurementId
        ? String(body.procurementId)
        : null;

      if (!supplierName || totalAmount <= 0) {
        return NextResponse.json(
          { error: "Nama supplier dan nilai PO wajib diisi." },
          { status: 400 }
        );
      }

      const count = await prisma.purchaseOrder.count();
      let seq = count + 1;
      let poCode = `PO-${formatYyyymmdd()}-${String(seq).padStart(3, "0")}`;
      while (await prisma.purchaseOrder.findUnique({ where: { poCode } })) {
        seq += 1;
        poCode = `PO-${formatYyyymmdd()}-${String(seq).padStart(3, "0")}`;
      }

      const po = await prisma.$transaction(async (tx) => {
        const createdPo = await tx.purchaseOrder.create({
          data: {
            poCode,
            procurementId,
            supplierId,
            supplierName,
            totalAmount,
            status: "DIKIRIM",
            expectedDate: body.expectedDate
              ? new Date(String(body.expectedDate))
              : new Date(Date.now() + 3 * 86400000),
            notes: body.notes ? String(body.notes).trim() : null,
          },
          include: {
            procurement: { include: { material: true } },
            bill: true,
          },
        });

        if (procurementId) {
          await tx.procurementRequest.update({
            where: { id: procurementId },
            data: { status: "DIPESAN" },
          });
        }

        return createdPo;
      });

      return NextResponse.json({ purchaseOrder: po }, { status: 201 });
    }

    // Default: create_procurement
    const materialId = String(body.materialId ?? "");
    const qtyRequested = Math.max(1, Number(body.qtyRequested) || 0);
    if (!materialId || qtyRequested <= 0) {
      return NextResponse.json(
        { error: "Bahan dan jumlah pengajuan wajib diisi." },
        { status: 400 }
      );
    }

    const material = await prisma.material.findUnique({
      where: { id: materialId },
    });
    if (!material) {
      return NextResponse.json(
        { error: "Bahan tidak ditemukan." },
        { status: 404 }
      );
    }

    const count = await prisma.procurementRequest.count();
    let seq = count + 1;
    let requestCode = `PR-${formatYyyymmdd()}-${String(seq).padStart(3, "0")}`;
    while (await prisma.procurementRequest.findUnique({ where: { requestCode } })) {
      seq += 1;
      requestCode = `PR-${formatYyyymmdd()}-${String(seq).padStart(3, "0")}`;
    }

    const estimatedCost =
      Number(body.estimatedCost) || Math.round(qtyRequested * material.unitCost);

    const requester = await prisma.user.findFirst({
      where: { role: "ADMIN_OPERASIONAL" },
    });

    const procurement = await prisma.procurementRequest.create({
      data: {
        requestCode,
        materialId,
        requestedById: requester?.id ?? null,
        qtyRequested,
        estimatedCost,
        urgency: body.urgency === "MENDESAK" ? "MENDESAK" : "NORMAL",
        reason: body.reason ? String(body.reason).trim() : null,
        status: "PENGAJUAN",
      },
      include: { material: true, purchaseOrders: true },
    });

    return NextResponse.json(
      {
        procurement: {
          ...procurement,
          needsOwnerApproval: procurement.estimatedCost >= OWNER_APPROVAL_THRESHOLD,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? "update_procurement");

    if (action === "toggle_supplier") {
      const supplierId = String(body.supplierId ?? "");
      const existing = await prisma.supplier.findUnique({ where: { id: supplierId } });
      if (!existing) {
        return NextResponse.json({ error: "Supplier tidak ditemukan." }, { status: 404 });
      }
      const updated = await prisma.supplier.update({
        where: { id: supplierId },
        data: { isActive: !existing.isActive },
      });
      return NextResponse.json({ supplier: updated });
    }

    if (action === "adjust_stock") {
      const materialId = String(body.materialId ?? "");
      const stock = Number(body.stock);
      if (!materialId || Number.isNaN(stock) || stock < 0) {
        return NextResponse.json(
          { error: "ID bahan dan jumlah stok valid wajib diisi." },
          { status: 400 }
        );
      }

      const updated = await prisma.material.update({
        where: { id: materialId },
        data: { stock },
      });
      return NextResponse.json({ material: updated });
    }

    if (action === "update_po") {
      const poId = String(body.poId ?? "");
      const requestedStatus = (body.status as PoStatus) || "SELESAI";
      if (!poId) {
        return NextResponse.json(
          { error: "ID PO wajib diisi." },
          { status: 400 }
        );
      }

      const existing = await prisma.purchaseOrder.findUnique({
        where: { id: poId },
        include: { procurement: true, bill: true },
      });
      if (!existing) {
        return NextResponse.json({ error: "PO tidak ditemukan." }, { status: 404 });
      }
      if (existing.status === "SELESAI") {
        return NextResponse.json(
          { error: "PO ini sudah selesai diterima sebelumnya." },
          { status: 400 }
        );
      }

      const orderedQty = existing.procurement?.qtyRequested ?? 0;
      const incomingGood =
        body.receivedGoodQty !== undefined
          ? Math.max(0, Number(body.receivedGoodQty))
          : orderedQty;
      const incomingDamaged =
        body.receivedDamagedQty !== undefined
          ? Math.max(0, Number(body.receivedDamagedQty))
          : 0;
      const damageNotes = body.damageNotes
        ? String(body.damageNotes).trim()
        : null;

      const cumulativeGood = existing.receivedGoodQty + incomingGood;
      const cumulativeDamaged = existing.receivedDamagedQty + incomingDamaged;

      // Support Partial GR: DITERIMA_SEBAGIAN when cumulative good+damaged < orderedQty
      const isPartial =
        requestedStatus === "DITERIMA_SEBAGIAN" ||
        (orderedQty > 0 && cumulativeGood + cumulativeDamaged < orderedQty);
      const finalStatus: PoStatus = isPartial ? "DITERIMA_SEBAGIAN" : "SELESAI";

      const updatedPo = await prisma.$transaction(async (tx) => {
        const po = await tx.purchaseOrder.update({
          where: { id: poId },
          data: {
            status: finalStatus,
            receivedDate: new Date(),
            receivedGoodQty: cumulativeGood,
            receivedDamagedQty: cumulativeDamaged,
            damageNotes: damageNotes ?? existing.damageNotes,
          },
          include: {
            procurement: { include: { material: true } },
            bill: true,
          },
        });

        // Increment Material.stock ONLY by newly receivedGoodQty
        if (existing.procurement && incomingGood > 0) {
          await tx.material.update({
            where: { id: existing.procurement.materialId },
            data: {
              stock: { increment: incomingGood },
            },
          });
        }

        if (finalStatus === "SELESAI" && existing.procurement) {
          await tx.procurementRequest.update({
            where: { id: existing.procurement.id },
            data: { status: "DITERIMA" },
          });
        }

        // Auto-create or update Bill when goods received
        const billRatio =
          orderedQty > 0
            ? Math.min(1, cumulativeGood / orderedQty)
            : cumulativeGood + cumulativeDamaged > 0
            ? cumulativeGood / (cumulativeGood + cumulativeDamaged)
            : 1;
        const proratedAmount = Math.max(0, Math.round(existing.totalAmount * billRatio));

        if (!existing.bill && proratedAmount > 0) {
          const now = new Date();
          const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
          const billCount = await tx.bill.count();
          let bSeq = billCount + 1;
          let billCode = `BILL-${ym}-${String(bSeq).padStart(3, "0")}`;
          while (await tx.bill.findUnique({ where: { billCode } })) {
            bSeq += 1;
            billCode = `BILL-${ym}-${String(bSeq).padStart(3, "0")}`;
          }

          await tx.bill.create({
            data: {
              billCode,
              purchaseOrderId: existing.id,
              vendorName: existing.supplierName,
              category: "BAHAN_BAKU",
              amount: proratedAmount,
              dueDate: new Date(Date.now() + 7 * 86400000),
              status: "BELUM_BAYAR",
              notes: `Tagihan ${finalStatus === "DITERIMA_SEBAGIAN" ? "parsial " : ""}dari ${existing.poCode} (Baik: ${cumulativeGood}, Rusak/Retur: ${cumulativeDamaged})`,
            },
          });
        } else if (existing.bill && existing.bill.status !== "LUNAS") {
          await tx.bill.update({
            where: { id: existing.bill.id },
            data: {
              amount: proratedAmount,
              notes: `Tagihan diperbarui dari ${existing.poCode} (Baik: ${cumulativeGood}, Rusak/Retur: ${cumulativeDamaged})`,
            },
          });
        }

        return po;
      });

      await logActivity({
        actorName: "Admin Operasional",
        actorRole: "ADMIN_OPERASIONAL",
        module: "STOK",
        action: isPartial ? "GR_PARSIAL_PO" : "GR_SELESAI_PO",
        targetCode: existing.poCode,
        details: `Diterima baik +${incomingGood}, rusak/retur +${incomingDamaged}`,
      });

      return NextResponse.json({ purchaseOrder: updatedPo });
    }

    // Default: update_procurement
    const procurementId = String(body.procurementId ?? "");
    const status = body.status as ProcurementStatus;
    if (!procurementId || !status) {
      return NextResponse.json(
        { error: "ID pengadaan dan status wajib diisi." },
        { status: 400 }
      );
    }

    const existingPr = await prisma.procurementRequest.findUnique({
      where: { id: procurementId },
    });
    if (!existingPr) {
      return NextResponse.json(
        { error: "Pengajuan pengadaan tidak ditemukan." },
        { status: 404 }
      );
    }

    if (
      status === "DISETUJUI" &&
      existingPr.estimatedCost >= OWNER_APPROVAL_THRESHOLD
    ) {
      return NextResponse.json(
        {
          error:
            "Pengadaan dengan estimasi >= Rp 1.000.000 wajib disetujui oleh Owner melalui Dashboard Owner.",
        },
        { status: 403 }
      );
    }

    const updated = await prisma.procurementRequest.update({
      where: { id: procurementId },
      data: {
        status,
        ...(status === "DISETUJUI" ? { approvedAt: new Date() } : {}),
      },
      include: { material: true, purchaseOrders: true },
    });

    return NextResponse.json({
      procurement: {
        ...updated,
        needsOwnerApproval: updated.estimatedCost >= OWNER_APPROVAL_THRESHOLD,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}
