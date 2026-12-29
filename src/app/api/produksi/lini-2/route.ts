import { NextRequest, NextResponse } from "next/server";
import { prisma, getDbErrorMessage } from "@/lib/db";
import {
  generateBillCode,
  generatePurchaseRequestCode,
  generateInventoryReportCode,
} from "@/lib/utils";
import { logActivity, createNotification } from "@/lib/activity";
import type { AttendanceStatus, QcResult } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    const [
      stps,
      materials,
      purchaseOrders,
      products,
      inventoryReports,
      activityLogs,
      employees,
      attendances,
    ] = await Promise.all([
      prisma.stpLini2.findMany({
        include: {
          coordinator: { select: { name: true } },
          orders: {
            include: {
              order: {
                include: {
                  items: {
                    include: {
                      product: { select: { sku: true, name: true, category: true } },
                    },
                  },
                },
              },
            },
            orderBy: { priority: "asc" },
          },
          qcChecks: {
            include: {
              order: { select: { orderCode: true, customerName: true, channel: true } },
            },
            orderBy: { id: "asc" },
          },
        },
        orderBy: [{ productionDate: "desc" }, { createdAt: "desc" }],
        take: 15,
      }),
      prisma.material.findMany({
        where: { category: "BAHAN_PERAKITAN_L2" },
        orderBy: { name: "asc" },
      }),
      prisma.purchaseOrder.findMany({
        where: {
          procurement: {
            material: { category: "BAHAN_PERAKITAN_L2" },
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
        },
        orderBy: { sku: "asc" },
        take: 25,
      }),
      prisma.inventoryReport.findMany({
        where: { line: "LINI_2" },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
      prisma.activityLog.findMany({
        where: { module: "LINI_2" },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.employee.findMany({
        where: { division: "LINI_2", isActive: true },
        orderBy: { empCode: "asc" },
      }),
      prisma.attendance.findMany({
        where: {
          employee: { division: "LINI_2" },
          date: { gte: startOfDay, lt: endOfDay },
        },
      }),
    ]);

    const activeStps = stps.filter((s) => s.status !== "SELESAI");
    const historyStps = stps.filter((s) => s.status === "SELESAI");

    const allOrders = activeStps.flatMap((s) => s.orders);
    const totalTargetUnits = allOrders.reduce((acc, o) => acc + o.targetQty, 0);
    const totalAssembledUnits = allOrders.reduce((acc, o) => acc + o.assembledQty, 0);

    const allQc = stps.flatMap((s) => s.qcChecks);
    const qcPassedCount = allQc.filter((q) => q.result === "LOLOS").length;
    const qcReworkCount = allQc.filter((q) => q.result === "REWORK").length;
    const qcPendingCount = allQc.filter((q) => q.result === "PENDING").length;

    const presentCount = attendances.filter(
      (a) => a.status === "HADIR" || a.status === "TERLAMBAT"
    ).length;

    return NextResponse.json({
      activeStps,
      historyStps,
      materials,
      purchaseOrders,
      products,
      inventoryReports,
      activityLogs,
      employees: employees.map((emp) => ({
        ...emp,
        todayAttendance: attendances.find((a) => a.employeeId === emp.id) ?? null,
      })),
      kpis: {
        activeBatchCount: activeStps.length,
        totalTargetUnits,
        totalAssembledUnits,
        qcPassedCount,
        qcReworkCount,
        qcPendingCount,
        presentCount,
        totalEmployees: employees.length,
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

    if (action === "record_assembly") {
      const stpL2OrderId = String(body.stpL2OrderId ?? "");
      const assembledQty = Math.max(0, Number(body.assembledQty ?? 0));
      const notes = body.notes ? String(body.notes) : null;

      if (!stpL2OrderId) {
        return NextResponse.json({ error: "Pesanan STP wajib dipilih." }, { status: 400 });
      }

      const stpOrder = await prisma.stpLini2Order.findUnique({
        where: { id: stpL2OrderId },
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
      });

      if (!stpOrder) {
        return NextResponse.json({ error: "Data perakitan tidak ditemukan." }, { status: 404 });
      }

      const clampedQty = Math.min(stpOrder.targetQty, assembledQty);
      const delta = Math.max(0, clampedQty - stpOrder.assembledQty);
      const isDone = clampedQty >= stpOrder.targetQty;

      await prisma.$transaction(async (tx) => {
        await tx.stpLini2Order.update({
          where: { id: stpL2OrderId },
          data: {
            assembledQty: clampedQty,
            assemblyStatus: isDone ? "SELESAI" : clampedQty > 0 ? "PERAKITAN" : "ANTRIAN",
            notes,
          },
        });

        await tx.order.update({
          where: { id: stpOrder.orderId },
          data: { status: "PROSES_LINI_2" },
        });

        if (delta > 0) {
          const productItems = stpOrder.order.items;
          const totalOrderQty = Math.max(
            1,
            productItems.reduce((sum, i) => sum + i.qty, 0)
          );
          const ratio = delta / totalOrderQty;

          const semiDeductions = new Map<string, number>();
          const l2MatDeductions = new Map<string, number>();

          for (const oi of productItems) {
            const units = Math.max(1, Math.round(oi.qty * ratio));
            for (const bom of oi.product.bomItems) {
              if (bom.stage >= 1 && bom.stage <= 4) {
                semiDeductions.set(
                  bom.componentSku,
                  (semiDeductions.get(bom.componentSku) ?? 0) + units
                );
              } else if (bom.stage === 5 || bom.material.category === "BAHAN_PERAKITAN_L2") {
                const consume = bom.qtyPerUnit * units;
                l2MatDeductions.set(
                  bom.materialId,
                  (l2MatDeductions.get(bom.materialId) ?? 0) + consume
                );
              }
            }
          }

          for (const [componentSku, qty] of semiDeductions.entries()) {
            const existingSf = await tx.semiFinishedStock.findUnique({
              where: { componentSku },
            });
            if (existingSf) {
              await tx.semiFinishedStock.update({
                where: { componentSku },
                data: { stock: Math.max(0, existingSf.stock - qty) },
              });
            }
          }

          if (l2MatDeductions.size > 0) {
            for (const [materialId, qty] of l2MatDeductions.entries()) {
              const mat = await tx.material.findUnique({ where: { id: materialId } });
              if (mat) {
                await tx.material.update({
                  where: { id: materialId },
                  data: { stock: Math.max(0, Number((mat.stock - qty).toFixed(2))) },
                });
              }
            }
          } else {
            const l2Defaults = await tx.material.findMany({
              where: { sku: { in: ["BB-MESIN-SWEEP", "BB-JARUM-STD", "BB-GANTUNG-STD"] } },
            });
            for (const mat of l2Defaults) {
              await tx.material.update({
                where: { id: mat.id },
                data: { stock: Math.max(0, Number((mat.stock - delta).toFixed(2))) },
              });
            }
          }
        }

        if (clampedQty > 0) {
          const existingQc = await tx.qcCheck.findFirst({
            where: { stpL2Id: stpOrder.stpL2Id, orderId: stpOrder.orderId },
          });
          if (!existingQc) {
            const firstSku = stpOrder.order.items[0]?.variantSku ?? stpOrder.order.orderCode;
            await tx.qcCheck.create({
              data: {
                stpL2Id: stpOrder.stpL2Id,
                orderId: stpOrder.orderId,
                itemSku: firstSku,
                result: "PENDING",
              },
            });
          }
        }

        const siblings = await tx.stpLini2Order.findMany({
          where: { stpL2Id: stpOrder.stpL2Id },
        });
        const allAssembled = siblings.every((s) => s.assemblyStatus === "SELESAI");

        await tx.stpLini2.update({
          where: { id: stpOrder.stpL2Id },
          data: { status: allAssembled ? "QC" : "PERAKITAN" },
        });
      });

      await logActivity({
        actorName: "Agus Wijaya",
        actorRole: "KOORDINATOR_LINI_2",
        module: "LINI_2",
        action: "Catat Hasil Perakitan",
        targetCode: stpOrder.order.orderCode,
        details: `Dirakit ${clampedQty}/${stpOrder.targetQty} unit`,
      });

      return NextResponse.json({ ok: true });
    }

    if (action === "start_qc_timer") {
      const qcCheckId = String(body.qcCheckId ?? "");
      if (!qcCheckId) {
        return NextResponse.json({ error: "ID QC wajib diisi." }, { status: 400 });
      }

      const updated = await prisma.qcCheck.update({
        where: { id: qcCheckId },
        data: { clockTestStartedAt: new Date() },
      });

      return NextResponse.json({ ok: true, qcCheck: updated });
    }

    if (action === "submit_qc") {
      const qcCheckId = String(body.qcCheckId ?? "");
      const result = String(body.result ?? "LOLOS") as QcResult;
      const clockTestPassed = Boolean(body.clockTestPassed);
      const visualCheckPassed = Boolean(body.visualCheckPassed);
      const reworkNotes = body.reworkNotes ? String(body.reworkNotes) : null;
      const checkedBy = String(body.checkedBy ?? "Agus Wijaya");

      if (!qcCheckId) {
        return NextResponse.json({ error: "ID QC wajib diisi." }, { status: 400 });
      }

      const existing = await prisma.qcCheck.findUnique({
        where: { id: qcCheckId },
        include: {
          order: { include: { items: true } },
        },
      });

      if (!existing) {
        return NextResponse.json({ error: "Data QC tidak ditemukan." }, { status: 404 });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const nextQc = await tx.qcCheck.update({
          where: { id: qcCheckId },
          data: {
            clockTestPassed,
            visualCheckPassed,
            result,
            reworkNotes,
            reworkCount: result === "REWORK" ? existing.reworkCount + 1 : existing.reworkCount,
            checkedBy,
            checkedAt: new Date(),
          },
        });

        if (result === "LOLOS") {
          await tx.order.update({
            where: { id: existing.orderId },
            data: { status: "QC_PASS" },
          });

          const existingPacking = await tx.packingTask.findUnique({
            where: { orderId: existing.orderId },
          });
          if (!existingPacking) {
            const packingUser = await tx.user.findFirst({
              where: { role: "PACKING" },
            });
            await tx.packingTask.create({
              data: {
                orderId: existing.orderId,
                assignedToId: packingUser?.id ?? null,
                status: "MENUNGGU",
                packageCount: 1,
                courier: existing.order.courier ?? "SPX",
                trackingNumber: existing.order.trackingNumber ?? null,
                notes: existing.order.notes ?? null,
                items: {
                  create: existing.order.items.map((it) => ({
                    itemName: it.productName,
                    sku: it.variantSku ?? "SKU-STD",
                    qty: it.qty,
                    packed: false,
                    bubbleWrapUsed: true,
                    boxType: "Dus 32x32",
                  })),
                },
              },
            });
          }
        } else if (result === "REWORK") {
          await tx.order.update({
            where: { id: existing.orderId },
            data: { status: "QC_REWORK" },
          });
        }

        const allStpQc = await tx.qcCheck.findMany({
          where: { stpL2Id: existing.stpL2Id },
        });
        const allStpOrders = await tx.stpLini2Order.findMany({
          where: { stpL2Id: existing.stpL2Id },
        });
        const allOrdersPassed =
          allStpOrders.length > 0 &&
          allStpQc.length >= allStpOrders.length &&
          allStpQc.every((q) => q.result === "LOLOS");

        await tx.stpLini2.update({
          where: { id: existing.stpL2Id },
          data: { status: allOrdersPassed ? "SELESAI" : "QC" },
        });

        return nextQc;
      });

      await logActivity({
        actorName: checkedBy,
        actorRole: "KOORDINATOR_LINI_2",
        module: "LINI_2",
        action: `QC 10 Menit: ${result}`,
        targetCode: existing.order.orderCode,
        details: reworkNotes ?? `Item ${existing.itemSku}`,
      });

      return NextResponse.json({ ok: true, qcCheck: updated });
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
          { error: "PO ini sudah diterima penuh sebelumnya." },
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
              category: "BAHAN_BAKU",
              amount: billAmount,
              dueDate,
              status: "BELUM_BAYAR",
              notes: `Tagihan otomatis penerimaan ${po.poCode} (baik: ${receivedGoodQty}, rusak: ${receivedDamagedQty})`,
            },
          });
        }
      });

      await logActivity({
        actorName: "Agus Wijaya",
        actorRole: "KOORDINATOR_LINI_2",
        module: "LINI_2",
        action: isPartial ? "Terima Sebagian PO" : "Terima PO Lini 2",
        targetCode: po.poCode,
        details: `Baik: ${receivedGoodQty}, Rusak: ${receivedDamagedQty}`,
      });

      return NextResponse.json({ ok: true });
    }

    if (action === "request_procurement") {
      const materialId = String(body.materialId ?? "");
      const qtyRequested = Number(body.qtyRequested ?? 0);
      const urgency = String(body.urgency ?? "NORMAL");
      const reason = body.reason ? String(body.reason) : "Kebutuhan perakitan Lini 2";

      if (!materialId || qtyRequested <= 0) {
        return NextResponse.json({ error: "Bahan dan jumlah harus valid." }, { status: 400 });
      }
      const material = await prisma.material.findUnique({ where: { id: materialId } });
      if (!material) {
        return NextResponse.json({ error: "Bahan tidak ditemukan." }, { status: 404 });
      }

      const count = await prisma.procurementRequest.count();
      const requestCode = generatePurchaseRequestCode(count + 1);
      const l2User = await prisma.user.findFirst({ where: { role: "KOORDINATOR_LINI_2" } });

      const created = await prisma.procurementRequest.create({
        data: {
          requestCode,
          materialId,
          requestedById: l2User?.id ?? null,
          qtyRequested,
          estimatedCost: Math.round(qtyRequested * material.unitCost),
          urgency,
          reason,
          status: "PENGAJUAN",
        },
      });

      await Promise.all([
        createNotification({
          role: "ADMIN_OPERASIONAL",
          title: `Pengajuan Pengadaan Lini 2 (${requestCode})`,
          body: `${material.name} (${qtyRequested} ${material.unit}) diajukan oleh Lini 2.`,
          link: "/operasional/stok",
        }),
        logActivity({
          actorName: "Agus Wijaya",
          actorRole: "KOORDINATOR_LINI_2",
          module: "LINI_2",
          action: "Ajukan Pengadaan",
          targetCode: requestCode,
          details: `${material.name} (${qtyRequested} ${material.unit})`,
        }),
      ]);

      return NextResponse.json({ ok: true, procurement: created });
    }

    if (action === "submit_inventory_report") {
      const materialId = String(body.materialId ?? "");
      const physicalStock = Number(body.stock ?? 0);
      const notes = body.notes ? String(body.notes).trim() : null;

      const mat = await prisma.material.findUnique({ where: { id: materialId } });
      if (!mat) {
        return NextResponse.json({ error: "Bahan tidak ditemukan." }, { status: 404 });
      }

      const count = await prisma.inventoryReport.count({ where: { line: "LINI_2" } });
      const reportCode = generateInventoryReportCode("LP-STOK-L2", count + 1);
      const diff = Number((physicalStock - mat.stock).toFixed(2));

      const report = await prisma.inventoryReport.create({
        data: {
          reportCode,
          line: "LINI_2",
          reporterName: "Agus Wijaya",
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

      await logActivity({
        actorName: "Agus Wijaya",
        actorRole: "KOORDINATOR_LINI_2",
        module: "LINI_2",
        action: "Kirim Laporan Persediaan",
        targetCode: reportCode,
        details: `${mat.sku}: fisik ${physicalStock} vs sistem ${mat.stock}`,
      });

      return NextResponse.json({ ok: true, report });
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
