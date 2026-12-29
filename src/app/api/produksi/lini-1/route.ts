import { NextRequest, NextResponse } from "next/server";
import { prisma, getDbErrorMessage } from "@/lib/db";
import {
  generatePurchaseRequestCode,
  generateInventoryReportCode,
  generateBillCode,
} from "@/lib/utils";
import { logActivity, createNotification } from "@/lib/activity";
import type { AttendanceStatus, QcResult } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const fourteenDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 14);

    const [
      stps,
      materials,
      procurements,
      purchaseOrders,
      products,
      inventoryReports,
      activityLogs,
      notifications,
      employees,
      attendances,
      attendanceHistory,
      recentLogs,
      semiFinished,
    ] = await Promise.all([
      prisma.stpLini1.findMany({
        include: {
          items: { orderBy: [{ operatorStage: "asc" }, { componentSku: "asc" }] },
          dailyLogs: { orderBy: { createdAt: "desc" }, take: 30 },
          createdBy: { select: { name: true } },
        },
        orderBy: { weekStartDate: "desc" },
        take: 6,
      }),
      prisma.material.findMany({
        where: {
          category: { in: ["BAHAN_BAKU_L1", "BAHAN_PENOLONG_L1"] },
        },
        orderBy: [{ category: "asc" }, { name: "asc" }],
      }),
      prisma.procurementRequest.findMany({
        where: {
          material: {
            category: { in: ["BAHAN_BAKU_L1", "BAHAN_PENOLONG_L1"] },
          },
        },
        include: {
          material: { select: { sku: true, name: true, unit: true } },
          requestedBy: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      prisma.purchaseOrder.findMany({
        where: {
          procurement: {
            material: {
              category: { in: ["BAHAN_BAKU_L1", "BAHAN_PENOLONG_L1"] },
            },
          },
        },
        include: {
          procurement: {
            include: {
              material: { select: { id: true, sku: true, name: true, unit: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
      prisma.product.findMany({
        where: { isActive: true },
        select: {
          id: true,
          sku: true,
          name: true,
          category: true,
          type: true,
          size: true,
          color: true,
          stockReady: true,
          bomItems: {
            where: { stage: { in: [1, 2, 3, 4] } },
            select: { componentSku: true, componentName: true, stage: true, pointsRequired: true },
          },
        },
        orderBy: { sku: "asc" },
        take: 25,
      }),
      prisma.inventoryReport.findMany({
        where: { line: "LINI_1" },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
      prisma.activityLog.findMany({
        where: { module: "LINI_1" },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.notification.findMany({
        where: {
          OR: [{ role: "KOORDINATOR_LINI_1" }, { role: null }],
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.employee.findMany({
        where: { division: "LINI_1", isActive: true },
        orderBy: { empCode: "asc" },
      }),
      prisma.attendance.findMany({
        where: {
          employee: { division: "LINI_1" },
          date: { gte: startOfDay, lt: endOfDay },
        },
      }),
      prisma.attendance.findMany({
        where: {
          employee: { division: "LINI_1" },
          date: { gte: fourteenDaysAgo, lt: endOfDay },
        },
        include: {
          employee: { select: { name: true, empCode: true, position: true } },
        },
        orderBy: { date: "desc" },
        take: 40,
      }),
      prisma.stpLini1DailyLog.findMany({
        include: {
          stp: { select: { stpCode: true } },
          stpItem: { select: { componentSku: true, componentName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.semiFinishedStock.findMany({
        orderBy: [{ operatorStage: "asc" }, { componentSku: "asc" }],
      }),
    ]);

    const activeStp =
      stps.find((s) => s.status === "BERJALAN" || s.status === "TERBIT" || s.status === "QC") ??
      stps[0] ??
      null;

    // Strip wagePerPcs completely from Lini 1 coordinator payload (ZERO rupiah wage leaks!)
    const sanitizeStp = (stp: (typeof stps)[number]) => ({
      ...stp,
      items: stp.items.map(({ wagePerPcs: _w, ...rest }) => rest),
    });

    const sanitizedStps = stps.map(sanitizeStp);
    const sanitizedActive = activeStp ? sanitizeStp(activeStp) : null;

    const allActiveItems = activeStp?.items ?? [];
    const activeStpCount = stps.filter(
      (s) => s.status === "BERJALAN" || s.status === "TERBIT" || s.status === "QC"
    ).length;
    const totalTarget = allActiveItems.reduce((acc, i) => acc + i.targetQty, 0);
    const totalCompleted = allActiveItems.reduce((acc, i) => acc + i.completedQty, 0);
    const totalDefect = allActiveItems.reduce((acc, i) => acc + i.defectQty, 0);
    const qcLolosQty = allActiveItems.reduce(
      (acc, i) => acc + (i.qcPassedQty || (i.qcStatus === "LOLOS" ? i.completedQty : 0)),
      0
    );
    const reworkCount = allActiveItems.filter((i) => i.qcStatus === "REWORK").length;
    const lowStockCount = materials.filter((m) => m.stock <= m.minStock).length;
    const presentCount = attendances.filter(
      (a) => a.status === "HADIR" || a.status === "TERLAMBAT"
    ).length;

    const targetToday = totalTarget > 0 ? Math.max(1, Math.ceil(totalTarget / 5)) : 0;
    const logsToday = recentLogs.filter(
      (l) => new Date(l.logDate) >= startOfDay && new Date(l.logDate) < endOfDay
    );
    const doneToday =
      logsToday.length > 0
        ? logsToday.reduce((acc, l) => acc + l.qtyDone, 0)
        : recentLogs.slice(0, 3).reduce((acc, l) => acc + l.qtyDone, 0);
    const weeklyProgressPct =
      totalTarget > 0 ? Math.min(100, Math.round((totalCompleted / totalTarget) * 100)) : 0;

    return NextResponse.json({
      activeStp: sanitizedActive,
      stps: sanitizedStps,
      materials,
      semiFinished,
      procurements,
      purchaseOrders,
      products,
      inventoryReports,
      activityLogs,
      notifications,
      employees: employees.map((emp) => ({
        ...emp,
        todayAttendance: attendances.find((a) => a.employeeId === emp.id) ?? null,
      })),
      attendanceHistory,
      recentLogs,
      kpis: {
        activeStpCount,
        targetToday,
        doneToday,
        weeklyProgressPct,
        totalTarget,
        totalCompleted,
        totalDefect,
        qcLolosQty,
        reworkCount,
        lowStockCount,
        presentCount,
        totalEmployees: employees.length,
        totalPoints: activeStp?.totalPoints ?? 0,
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

    if (action === "log_daily") {
      const stpId = String(body.stpId ?? "");
      const stpItemId = String(body.stpItemId ?? "");
      const dayOfWeek = String(body.dayOfWeek ?? "SENIN");
      const employeeId = body.employeeId ? String(body.employeeId) : null;
      const operatorName = String(body.operatorName ?? "Operator Lini 1");
      const qtyDone = Math.max(0, Number(body.qtyDone ?? 0));
      const qtyDefect = Math.max(0, Number(body.qtyDefect ?? 0));
      const notes = body.notes ? String(body.notes) : null;

      if (!stpId || !stpItemId || (qtyDone === 0 && qtyDefect === 0)) {
        return NextResponse.json(
          { error: "Pilih komponen STP dan isi jumlah hasil atau rework." },
          { status: 400 }
        );
      }

      const item = await prisma.stpLini1Item.findUnique({ where: { id: stpItemId } });
      if (!item) {
        return NextResponse.json({ error: "Item STP tidak ditemukan." }, { status: 404 });
      }

      if (item.completedQty + qtyDone > item.targetQty) {
        const remaining = Math.max(0, item.targetQty - item.completedQty);
        return NextResponse.json(
          {
            error: `Jumlah melebihi target STP. Sisa target untuk ${item.componentSku} adalah ${remaining} pcs.`,
          },
          { status: 400 }
        );
      }

      const pointsUsed = Number(((qtyDone + qtyDefect) * item.pointsPerPcs).toFixed(2));

      const bomMatches = await prisma.bomItem.findMany({
        where: { componentSku: item.componentSku },
        include: { material: true },
      });

      const resolvedEmp = employeeId
        ? await prisma.employee.findUnique({ where: { id: employeeId } })
        : await prisma.employee.findFirst({
            where: { division: "LINI_1", name: operatorName },
          });

      const log = await prisma.$transaction(async (tx) => {
        const createdLog = await tx.stpLini1DailyLog.create({
          data: {
            stpId,
            stpItemId,
            logDate: new Date(),
            dayOfWeek,
            operatorName: resolvedEmp?.name ?? operatorName,
            employeeId: resolvedEmp?.id ?? null,
            operatorStage: item.operatorStage,
            qtyDone,
            qtyDefect,
            pointsUsed,
            notes,
          },
        });

        await tx.stpLini1Item.update({
          where: { id: stpItemId },
          data: {
            completedQty: { increment: qtyDone },
            defectQty: { increment: qtyDefect },
            qcStatus: qtyDefect > 0 ? "REWORK" : item.qcStatus,
          },
        });

        await tx.stpLini1.update({
          where: { id: stpId },
          data: { status: "BERJALAN" },
        });

        const seenMaterials = new Set<string>();
        for (const bom of bomMatches) {
          if (!bom.material || seenMaterials.has(bom.materialId)) continue;
          seenMaterials.add(bom.materialId);
          const divisor = bom.material.pointsPerUnit > 0 ? bom.material.pointsPerUnit : 1;
          const reqPoints = (qtyDone + qtyDefect) * bom.pointsRequired;
          const unitsConsumed = reqPoints / divisor;
          if (unitsConsumed > 0) {
            const nextStock = Math.max(0, Number((bom.material.stock - unitsConsumed).toFixed(2)));
            await tx.material.update({
              where: { id: bom.materialId },
              data: { stock: nextStock },
            });
          }
        }

        return createdLog;
      });

      await logActivity({
        actorName: resolvedEmp?.name ?? operatorName,
        actorRole: "KOORDINATOR_LINI_1",
        module: "LINI_1",
        action: "Laporan Produksi Harian",
        targetCode: item.componentSku,
        details: `${qtyDone} pcs selesai${qtyDefect > 0 ? `, ${qtyDefect} rework` : ""} (${dayOfWeek})`,
      });

      return NextResponse.json({ ok: true, log });
    }

    if (action === "qc_update") {
      const stpItemId = String(body.stpItemId ?? "");
      const qcStatus = String(body.qcStatus ?? "LOLOS") as QcResult;
      const qtyLolosInput =
        body.qtyLolos !== undefined ? Math.max(0, Number(body.qtyLolos)) : undefined;
      const qtyReworkInput =
        body.qtyRework !== undefined ? Math.max(0, Number(body.qtyRework)) : undefined;
      const qtyGagalInput =
        body.qtyGagal !== undefined ? Math.max(0, Number(body.qtyGagal)) : undefined;
      const qcNotes = body.notes ? String(body.notes).trim() : null;

      if (!stpItemId) {
        return NextResponse.json({ error: "Item STP wajib dipilih." }, { status: 400 });
      }

      const existing = await prisma.stpLini1Item.findUnique({ where: { id: stpItemId } });
      if (!existing) {
        return NextResponse.json({ error: "Item STP tidak ditemukan." }, { status: 404 });
      }

      const nextPassedQty =
        qtyLolosInput !== undefined
          ? Math.min(existing.completedQty, qtyLolosInput)
          : qcStatus === "LOLOS"
            ? existing.completedQty
            : existing.qcPassedQty;

      const nextDefectQty =
        qtyReworkInput !== undefined || qtyGagalInput !== undefined
          ? (qtyReworkInput ?? 0) + (qtyGagalInput ?? 0)
          : existing.defectQty;

      const deltaPassed = Math.max(0, nextPassedQty - existing.qcPassedQty);

      const updated = await prisma.$transaction(async (tx) => {
        const nextItem = await tx.stpLini1Item.update({
          where: { id: stpItemId },
          data: {
            qcStatus,
            qcPassedQty: nextPassedQty,
            defectQty: nextDefectQty,
            stockSynced: existing.stockSynced || nextPassedQty > 0,
          },
        });

        if (deltaPassed > 0) {
          await tx.semiFinishedStock.upsert({
            where: { componentSku: existing.componentSku },
            update: {
              stock: { increment: deltaPassed },
            },
            create: {
              componentSku: existing.componentSku,
              componentName: existing.componentName,
              operatorStage: existing.operatorStage,
              stock: deltaPassed,
              minStock: 10,
              unitCost: existing.wagePerPcs,
            },
          });
        }

        const siblings = await tx.stpLini1Item.findMany({
          where: { stpId: existing.stpId },
        });
        const allPassed = siblings.length > 0 && siblings.every((s) => s.qcStatus === "LOLOS");
        const anyQcDone = siblings.some((s) => s.qcStatus !== "PENDING");

        await tx.stpLini1.update({
          where: { id: existing.stpId },
          data: {
            status: allPassed ? "SELESAI" : anyQcDone ? "QC" : "BERJALAN",
          },
        });

        return nextItem;
      });

      await logActivity({
        actorName: "Koordinator Lini 1",
        actorRole: "KOORDINATOR_LINI_1",
        module: "LINI_1",
        action: `Pemeriksaan QC: ${qcStatus}`,
        targetCode: existing.componentSku,
        details: `Lolos: ${nextPassedQty} pcs, Rework/Gagal: ${nextDefectQty} pcs${qcNotes ? ` · ${qcNotes}` : ""}`,
      });

      return NextResponse.json({ ok: true, item: updated });
    }

    if (action === "submit_inventory_report" || action === "update_stock") {
      const materialId = String(body.materialId ?? "");
      const physicalStock = Number(body.stock ?? 0);
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!materialId || physicalStock < 0) {
        return NextResponse.json({ error: "Stok fisik tidak valid." }, { status: 400 });
      }

      const mat = await prisma.material.findUnique({ where: { id: materialId } });
      if (!mat) {
        return NextResponse.json({ error: "Bahan baku tidak ditemukan." }, { status: 404 });
      }

      const count = await prisma.inventoryReport.count({ where: { line: "LINI_1" } });
      const reportCode = generateInventoryReportCode("LS-L1", count + 1);
      const diff = Number((physicalStock - mat.stock).toFixed(2));

      const report = await prisma.inventoryReport.create({
        data: {
          reportCode,
          line: "LINI_1",
          reporterName: "Budi Santoso",
          itemsJson: JSON.stringify([
            {
              materialId: mat.id,
              sku: mat.sku,
              name: mat.name,
              unit: mat.unit,
              systemStock: mat.stock,
              physicalStock,
              diff,
            },
          ]),
          status: "MENUNGGU",
          notes:
            notes ||
            `Pemeriksaan fisik ${mat.sku}: sistem ${mat.stock}, fisik ${physicalStock} (selisih ${diff})`,
        },
      });

      await Promise.all([
        createNotification({
          role: "ADMIN_OPERASIONAL",
          title: `Laporan Persediaan ${reportCode}`,
          body: `${mat.name}: stok fisik ${physicalStock} ${mat.unit} (selisih ${diff}) menunggu verifikasi.`,
          link: "/operasional/stok",
        }),
        logActivity({
          actorName: "Budi Santoso",
          actorRole: "KOORDINATOR_LINI_1",
          module: "LINI_1",
          action: "Kirim Laporan Persediaan",
          targetCode: reportCode,
          details: `${mat.sku}: fisik ${physicalStock} vs sistem ${mat.stock}`,
        }),
      ]);

      return NextResponse.json({ ok: true, report });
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
        return NextResponse.json({ error: "PO sudah diterima penuh." }, { status: 400 });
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
              category: "BAHAN_BAKU",
              amount: billAmount,
              dueDate,
              status: "BELUM_BAYAR",
              notes: `Tagihan dari penerimaan Lini 1 ${po.poCode} (baik: ${receivedGoodQty}, rusak: ${receivedDamagedQty})`,
            },
          });
        }
      });

      await logActivity({
        actorName: "Budi Santoso",
        actorRole: "KOORDINATOR_LINI_1",
        module: "LINI_1",
        action: "Terima PO Bahan Lini 1",
        targetCode: po.poCode,
        details: `Diterima baik ${receivedGoodQty}, rusak ${receivedDamagedQty}`,
      });

      return NextResponse.json({ ok: true });
    }

    if (action === "request_procurement") {
      const materialId = String(body.materialId ?? "");
      const qtyRequested = Number(body.qtyRequested ?? 0);
      const urgency = String(body.urgency ?? "NORMAL");
      const reason = body.reason ? String(body.reason) : "Kebutuhan produksi Lini 1";

      if (!materialId || qtyRequested <= 0) {
        return NextResponse.json(
          { error: "Bahan baku dan jumlah pengajuan harus valid." },
          { status: 400 }
        );
      }

      const material = await prisma.material.findUnique({ where: { id: materialId } });
      if (!material) {
        return NextResponse.json({ error: "Bahan baku tidak ditemukan." }, { status: 404 });
      }

      const countToday = await prisma.procurementRequest.count();
      const requestCode = generatePurchaseRequestCode(countToday + 1);
      const lini1User = await prisma.user.findFirst({
        where: { role: "KOORDINATOR_LINI_1" },
      });

      const created = await prisma.procurementRequest.create({
        data: {
          requestCode,
          materialId,
          requestedById: lini1User?.id ?? null,
          qtyRequested,
          estimatedCost: Math.round(qtyRequested * material.unitCost),
          urgency,
          reason,
          status: "PENGAJUAN",
        },
        include: { material: { select: { sku: true, name: true, unit: true } } },
      });

      await logActivity({
        actorName: "Budi Santoso",
        actorRole: "KOORDINATOR_LINI_1",
        module: "LINI_1",
        action: "Ajukan Pengadaan",
        targetCode: requestCode,
        details: `${material.name} (${qtyRequested} ${material.unit})`,
      });

      return NextResponse.json({ ok: true, procurement: created });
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

    if (action === "mark_notification_read") {
      const notificationId = body.notificationId ? String(body.notificationId) : null;
      if (notificationId) {
        await prisma.notification.update({
          where: { id: notificationId },
          data: { isRead: true },
        });
      } else {
        await prisma.notification.updateMany({
          where: { OR: [{ role: "KOORDINATOR_LINI_1" }, { role: null }], isRead: false },
          data: { isRead: true },
        });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: getDbErrorMessage(error) },
      { status: 500 }
    );
  }
}
