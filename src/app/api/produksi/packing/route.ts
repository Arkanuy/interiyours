import { NextRequest, NextResponse } from "next/server";
import { prisma, getDbErrorMessage } from "@/lib/db";
import { generateBillCode, generateTransactionCode } from "@/lib/utils";
import { logActivity } from "@/lib/activity";
import type { AttendanceStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

const BUBBLE_METERS_PER_UNIT = 1.5;

export async function GET() {
  try {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const sevenDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7);

    const [tasks, packingMaterials, packingPOs, employees, recentAttendances, activityLogs] =
      await Promise.all([
        prisma.packingTask.findMany({
          include: {
            order: {
              include: {
                items: {
                  include: {
                    product: { select: { sku: true, name: true, category: true } },
                  },
                },
                stpLini2Orders: { select: { id: true } },
              },
            },
            assignedTo: { select: { name: true } },
            items: { orderBy: { id: "asc" } },
          },
          orderBy: [{ createdAt: "desc" }],
        }),
        prisma.material.findMany({
          where: { category: "BAHAN_PACKING" },
          orderBy: { name: "asc" },
        }),
        prisma.purchaseOrder.findMany({
          where: {
            procurement: {
              material: { category: "BAHAN_PACKING" },
            },
          },
          include: {
            procurement: {
              include: {
                material: { select: { id: true, sku: true, name: true, unit: true, stock: true } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.employee.findMany({
          where: { division: "PACKING", isActive: true },
          orderBy: { empCode: "asc" },
        }),
        prisma.attendance.findMany({
          where: {
            employee: { division: "PACKING" },
            date: { gte: sevenDaysAgo, lt: endOfDay },
          },
          include: {
            employee: { select: { name: true, empCode: true, position: true } },
          },
          orderBy: { date: "desc" },
          take: 20,
        }),
        prisma.activityLog.findMany({
          where: { module: "PACKING" },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
      ]);

    const enrichedTasks = tasks.map((t) => {
      const hasMirror =
        t.order.items.some(
          (i) =>
            i.product.category.toLowerCase().includes("cermin") ||
            i.productName.toLowerCase().includes("cermin")
        ) || t.items.some((i) => i.itemName.toLowerCase().includes("cermin"));
      const fromLini2 = t.order.stpLini2Orders.length > 0;
      const sourceType: "LINI_2" | "STOK_JADI" | "GABUNGAN" = fromLini2
        ? t.order.items.length > 1
          ? "GABUNGAN"
          : "LINI_2"
        : "STOK_JADI";

      return {
        ...t,
        needsWoodenCrate: hasMirror,
        sourceType,
      };
    });

    const activeQueue = enrichedTasks.filter(
      (t) => t.status === "MENUNGGU" || t.status === "DIPACKING"
    );
    const readyDropOff = enrichedTasks.filter((t) => t.status === "SIAP_DROPOFF");
    const history = enrichedTasks.filter((t) => t.status === "DROPOFF_SELESAI");

    const totalPendingUnits = activeQueue.reduce(
      (acc, task) => acc + task.items.reduce((s, i) => s + i.qty, 0),
      0
    );

    const materialValidation = packingMaterials.map((mat) => {
      const lowerName = mat.name.toLowerCase();
      const isBubble = mat.sku === "PK-BUBBLE-125" || lowerName.includes("bubble");
      const isFoam =
        mat.sku === "PK-BUSA-SDT" || lowerName.includes("busa") || lowerName.includes("sudut");

      if (isBubble) {
        const metersPerRoll = mat.unitLengthMeters ?? 50;
        const neededMeters = Number((totalPendingUnits * BUBBLE_METERS_PER_UNIT).toFixed(1));
        const availableMeters = Number((mat.stock * metersPerRoll).toFixed(1));
        const diffMeters = Number((availableMeters - neededMeters).toFixed(1));
        return {
          id: mat.id,
          sku: mat.sku,
          name: mat.name,
          unit: "meter",
          rawRolls: mat.stock,
          metersPerRoll,
          needed: neededMeters,
          available: availableMeters,
          diff: diffMeters,
          sufficient: diffMeters >= 0,
        };
      }

      const needed = isFoam ? totalPendingUnits * 4 : totalPendingUnits;
      const diff = Number((mat.stock - needed).toFixed(1));
      return {
        id: mat.id,
        sku: mat.sku,
        name: mat.name,
        unit: mat.unit,
        needed,
        available: mat.stock,
        diff,
        sufficient: diff >= 0,
      };
    });

    const todayAttendances = recentAttendances.filter(
      (a) => new Date(a.date) >= startOfDay && new Date(a.date) < endOfDay
    );

    const unprintedResiCount = [...activeQueue, ...readyDropOff].filter(
      (t) => !t.resiPrinted
    ).length;

    const todayShippedCount = history.filter(
      (t) => t.dropOffAt && new Date(t.dropOffAt) >= startOfDay
    ).length;

    return NextResponse.json({
      activeQueue,
      readyDropOff,
      history,
      materialValidation,
      packingPOs,
      activityLogs,
      employees: employees.map((emp) => ({
        ...emp,
        todayAttendance: todayAttendances.find((a) => a.employeeId === emp.id) ?? null,
      })),
      recentAttendances,
      dailySummary: {
        todayShippedCount,
        woodenCrateQueueCount: activeQueue.filter((t) => t.needsWoodenCrate).length,
        printedTotalCount: enrichedTasks.filter((t) => t.resiPrinted).length,
      },
      kpis: {
        queueCount: activeQueue.length,
        readyDropOffCount: readyDropOff.length,
        shippedCount: history.length,
        totalPendingUnits,
        unprintedResiCount,
        openPoCount: packingPOs.filter(
          (po) => po.status !== "SELESAI" && po.status !== "DIBATALKAN"
        ).length,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: getDbErrorMessage(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? "");

    if (action === "toggle_item") {
      const packingItemId = String(body.packingItemId ?? "");
      const packed = Boolean(body.packed);

      if (!packingItemId) {
        return NextResponse.json({ error: "Item kemas tidak ditemukan." }, { status: 400 });
      }

      const item = await prisma.packingItem.update({
        where: { id: packingItemId },
        data: { packed },
      });

      const task = await prisma.packingTask.findUnique({
        where: { id: item.packingTaskId },
      });

      if (task && task.status === "MENUNGGU") {
        await prisma.$transaction([
          prisma.packingTask.update({
            where: { id: task.id },
            data: { status: "DIPACKING" },
          }),
          prisma.order.update({
            where: { id: task.orderId },
            data: { status: "PACKING" },
          }),
        ]);
      }

      return NextResponse.json({ ok: true, item });
    }

    if (action === "mark_resi_printed") {
      const ids = Array.isArray(body.packingTaskIds)
        ? body.packingTaskIds.map((id) => String(id)).filter(Boolean)
        : body.packingTaskId
          ? [String(body.packingTaskId)]
          : [];

      if (ids.length === 0) {
        return NextResponse.json(
          { error: "Pilih minimal satu paket untuk cetak resi." },
          { status: 400 }
        );
      }

      await prisma.packingTask.updateMany({
        where: { id: { in: ids } },
        data: {
          resiPrinted: true,
          resiPrintedAt: new Date(),
        },
      });

      await logActivity({
        actorName: "Siti Rahayu",
        actorRole: "PACKING",
        module: "PACKING",
        action: ids.length > 1 ? "Cetak Resi Massal" : "Cetak Resi Satuan",
        details: `${ids.length} label resi dicetak`,
      });

      return NextResponse.json({ ok: true, printedCount: ids.length });
    }

    if (action === "confirm_packed") {
      const packingTaskId = String(body.packingTaskId ?? "");
      const courier = String(body.courier ?? "SPX");
      const trackingNumber = body.trackingNumber ? String(body.trackingNumber).trim() : null;
      const packageCount = Math.max(1, Number(body.packageCount ?? 1));
      const customResiSeparate = Boolean(body.customResiSeparate);
      const conditionNotes = body.notes ? String(body.notes).trim() : "";

      if (!packingTaskId) {
        return NextResponse.json({ error: "Tugas packing tidak ditemukan." }, { status: 400 });
      }

      const task = await prisma.packingTask.findUnique({
        where: { id: packingTaskId },
        include: { items: true, order: { select: { orderCode: true } } },
      });

      if (!task) {
        return NextResponse.json({ error: "Tugas packing tidak ditemukan." }, { status: 404 });
      }

      const totalUnits = Math.max(
        1,
        task.items.reduce((sum, i) => sum + i.qty, 0)
      );

      const mergedNotes = [
        customResiSeparate ? "[Resi Kustom Terpisah]" : null,
        conditionNotes || null,
      ]
        .filter(Boolean)
        .join(" ");

      await prisma.$transaction(async (tx) => {
        await tx.packingItem.updateMany({
          where: { packingTaskId },
          data: { packed: true },
        });

        await tx.packingTask.update({
          where: { id: packingTaskId },
          data: {
            status: "SIAP_DROPOFF",
            courier,
            trackingNumber: trackingNumber || task.trackingNumber,
            packageCount,
            notes: mergedNotes || task.notes,
          },
        });

        await tx.order.update({
          where: { id: task.orderId },
          data: {
            status: "SIAP_KIRIM",
            courier,
            trackingNumber: trackingNumber || task.trackingNumber,
            customResiSeparate,
          },
        });

        const packMats = await tx.material.findMany({
          where: { category: "BAHAN_PACKING" },
        });

        for (const mat of packMats) {
          const lower = mat.name.toLowerCase();
          let deduct = 0;
          if (mat.sku === "PK-DUS-30" || lower.includes("kardus") || lower.includes("dus")) {
            deduct = packageCount;
          } else if (mat.sku === "PK-BUBBLE-125" || lower.includes("bubble")) {
            // Fixed: deduct in meters converted to rolls (1.5m / 50m = 0.03 roll per unit)
            const metersPerRoll = mat.unitLengthMeters ?? 50;
            deduct = Number(((totalUnits * BUBBLE_METERS_PER_UNIT) / metersPerRoll).toFixed(3));
          } else if (mat.sku === "PK-BUSA-SDT" || lower.includes("busa") || lower.includes("sudut")) {
            deduct = totalUnits * 4;
          }
          if (deduct > 0) {
            await tx.material.update({
              where: { id: mat.id },
              data: { stock: Math.max(0, Number((mat.stock - deduct).toFixed(3))) },
            });
          }
        }
      });

      await logActivity({
        actorName: "Siti Rahayu",
        actorRole: "PACKING",
        module: "PACKING",
        action: "Konfirmasi Kemas",
        targetCode: task.order.orderCode,
        details: `${packageCount} koli · Kurir ${courier}`,
      });

      return NextResponse.json({ ok: true });
    }

    if (action === "confirm_dropoff") {
      const packingTaskId = String(body.packingTaskId ?? "");
      const courier = String(body.courier ?? "SPX");
      const trackingNumber = body.trackingNumber ? String(body.trackingNumber).trim() : null;
      const dropOffLocation = String(
        body.dropOffLocation ?? `Counter ${courier} Bandung`
      ).trim();
      const handoverNote = body.handoverNote ? String(body.handoverNote).trim() : null;

      if (!packingTaskId) {
        return NextResponse.json({ error: "Tugas packing tidak ditemukan." }, { status: 400 });
      }

      const task = await prisma.packingTask.findUnique({
        where: { id: packingTaskId },
        include: { order: true },
      });
      if (!task) {
        return NextResponse.json({ error: "Tugas packing tidak ditemukan." }, { status: 404 });
      }
      if (task.status === "DROPOFF_SELESAI") {
        return NextResponse.json({ error: "Paket ini sudah selesai drop-off." }, { status: 400 });
      }

      const finalResi =
        trackingNumber ||
        task.trackingNumber ||
        `${courier.replace(/[^A-Z]/g, "")}-${Date.now().toString().slice(-8)}`;

      const isDirectChannel =
        task.order.channel === "WHATSAPP" || task.order.channel === "OFFLINE";

      const combinedNotes = [task.notes, handoverNote ? `[Bukti Serah: ${handoverNote}]` : null]
        .filter(Boolean)
        .join(" ");

      await prisma.$transaction(async (tx) => {
        await tx.packingTask.update({
          where: { id: packingTaskId },
          data: {
            status: "DROPOFF_SELESAI",
            courier,
            trackingNumber: finalResi,
            dropOffLocation,
            dropOffAt: new Date(),
            notes: combinedNotes || null,
          },
        });

        if (isDirectChannel && task.order.settlementStatus !== "SETTLED") {
          await tx.order.update({
            where: { id: task.orderId },
            data: {
              status: "SELESAI",
              courier,
              trackingNumber: finalResi,
              settlementStatus: "SETTLED",
              settledAt: new Date(),
            },
          });

          const bcaAccount =
            (await tx.financeAccount.findFirst({
              where: {
                isActive: true,
                OR: [
                  { name: { contains: "BCA", mode: "insensitive" } },
                  { accountType: "BANK" },
                ],
              },
            })) ?? (await tx.financeAccount.findFirst({ where: { isActive: true } }));

          if (bcaAccount && task.order.totalAmount > 0) {
            const txCount = await tx.financeTransaction.count();
            const txCode = generateTransactionCode(txCount + 1);
            await tx.financeTransaction.create({
              data: {
                txCode,
                accountId: bcaAccount.id,
                type: "PEMASUKAN",
                category: "PENJUALAN",
                amount: task.order.totalAmount,
                description: `Penjualan ${task.order.channel} ${task.order.orderCode} (${task.order.customerName})`,
                referenceCode: task.order.orderCode,
                txDate: new Date(),
              },
            });
            await tx.financeAccount.update({
              where: { id: bcaAccount.id },
              data: { balance: { increment: task.order.totalAmount } },
            });
          }
        } else {
          await tx.order.update({
            where: { id: task.orderId },
            data: {
              status: "DIKIRIM",
              courier,
              trackingNumber: finalResi,
              settlementStatus: "PENDING",
            },
          });
        }
      });

      await logActivity({
        actorName: "Siti Rahayu",
        actorRole: "PACKING",
        module: "PACKING",
        action: "Drop-Off Kurir Mandiri",
        targetCode: task.order.orderCode,
        details: `${courier} · Resi ${finalResi} · ${dropOffLocation}`,
      });

      return NextResponse.json({
        ok: true,
        trackingNumber: finalResi,
        settledDirectly: isDirectChannel,
      });
    }

    if (action === "receive_po") {
      const poId = String(body.poId ?? "");
      if (!poId) {
        return NextResponse.json({ error: "ID PO wajib diisi." }, { status: 400 });
      }

      const po = await prisma.purchaseOrder.findUnique({
        where: { id: poId },
        include: { procurement: true, bill: true },
      });
      if (!po) {
        return NextResponse.json({ error: "PO tidak ditemukan." }, { status: 404 });
      }
      if (po.status === "SELESAI") {
        return NextResponse.json(
          { error: "PO kemasan ini sudah diterima penuh sebelumnya." },
          { status: 400 }
        );
      }

      const orderedQty = po.procurement?.qtyRequested ?? 1;
      const receivedGoodQty =
        body.receivedGoodQty !== undefined
          ? Math.max(0, Number(body.receivedGoodQty))
          : orderedQty;
      const receivedDamagedQty =
        body.receivedDamagedQty !== undefined
          ? Math.max(0, Number(body.receivedDamagedQty))
          : 0;
      const damageNotes = body.damageNotes ? String(body.damageNotes).trim() : null;

      const isPartial = receivedGoodQty < orderedQty;
      const billAmount =
        receivedDamagedQty > 0 && orderedQty > 0
          ? Math.round(po.totalAmount * (receivedGoodQty / orderedQty))
          : po.totalAmount;

      const billCount = await prisma.bill.count();
      const billCode = generateBillCode(billCount + 1);
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 7);

      await prisma.$transaction(async (tx) => {
        await tx.purchaseOrder.update({
          where: { id: poId },
          data: {
            status: isPartial ? "DITERIMA_SEBAGIAN" : "SELESAI",
            receivedDate: new Date(),
            receivedGoodQty,
            receivedDamagedQty,
            damageNotes,
          },
        });

        if (po.procurement) {
          await tx.procurementRequest.update({
            where: { id: po.procurement.id },
            data: { status: "DITERIMA" },
          });
          if (receivedGoodQty > 0) {
            await tx.material.update({
              where: { id: po.procurement.materialId },
              data: { stock: { increment: receivedGoodQty } },
            });
          }
        }

        if (!po.bill && billAmount > 0) {
          await tx.bill.create({
            data: {
              billCode,
              purchaseOrderId: po.id,
              vendorName: po.supplierName,
              category: "PACKAGING",
              amount: billAmount,
              dueDate,
              status: "BELUM_BAYAR",
              notes: `Tagihan otomatis penerimaan PO kemasan ${po.poCode} (baik: ${receivedGoodQty}, rusak: ${receivedDamagedQty})`,
            },
          });
        }
      });

      await logActivity({
        actorName: "Siti Rahayu",
        actorRole: "PACKING",
        module: "PACKING",
        action: isPartial ? "Terima Sebagian PO Kemasan" : "Terima PO Kemasan",
        targetCode: po.poCode,
        details: `Baik: ${receivedGoodQty}, Rusak: ${receivedDamagedQty}`,
      });

      return NextResponse.json({ ok: true });
    }

    if (action === "record_attendance") {
      const employeeId = String(body.employeeId ?? "");
      const status = String(body.status ?? "HADIR") as AttendanceStatus;
      const notes = body.notes ? String(body.notes) : null;

      if (!employeeId) {
        return NextResponse.json({ error: "Karyawan wajib dipilih." }, { status: 400 });
      }

      const now = new Date();
      const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      const attendance = await prisma.attendance.upsert({
        where: {
          employeeId_date: {
            employeeId,
            date: todayDate,
          },
        },
        update: {
          status,
          checkIn: status === "HADIR" || status === "TERLAMBAT" ? now : null,
          notes,
        },
        create: {
          employeeId,
          date: todayDate,
          status,
          checkIn: status === "HADIR" || status === "TERLAMBAT" ? now : null,
          notes,
        },
      });

      return NextResponse.json({ ok: true, attendance });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: getDbErrorMessage(error) },
      { status: 500 }
    );
  }
}
