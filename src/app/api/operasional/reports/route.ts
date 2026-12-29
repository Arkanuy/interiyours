import { NextRequest, NextResponse } from "next/server";
import { prisma, getDbErrorMessage } from "@/lib/db";

function escapeCsv(val: unknown): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format");
    const section = searchParams.get("section") ?? "ringkasan";

    const [orders, stpL1, stpL2, qcChecks, materials, packingTasks, employees] =
      await Promise.all([
        prisma.order.findMany({
          orderBy: { createdAt: "desc" },
          include: { items: true },
        }),
        prisma.stpLini1.findMany({
          orderBy: { createdAt: "desc" },
          include: { items: true, dailyLogs: true },
        }),
        prisma.stpLini2.findMany({
          orderBy: { createdAt: "desc" },
          include: { orders: true, qcChecks: true },
        }),
        prisma.qcCheck.findMany({
          include: {
            order: { select: { orderCode: true, customerName: true } },
            stpL2: { select: { stpCode: true, batch: true } },
          },
          orderBy: { checkedAt: "desc" },
        }),
        prisma.material.findMany({
          orderBy: { sku: "asc" },
        }),
        prisma.packingTask.findMany({
          include: {
            order: { select: { orderCode: true, customerName: true, channel: true } },
            items: true,
          },
          orderBy: { updatedAt: "desc" },
        }),
        prisma.employee.findMany({
          where: { isActive: true },
          orderBy: [{ division: "asc" }, { empCode: "asc" }],
          include: {
            attendances: true,
            lini1DailyLogs: true,
          },
        }),
      ]);

    // Channel sales breakdown
    const channelSalesMap = new Map<
      string,
      { channel: string; orderCount: number; itemQty: number; revenue: number }
    >();
    const productSalesMap = new Map<
      string,
      { productName: string; qtySold: number; revenue: number }
    >();

    for (const o of orders) {
      if (o.status === "DIBATALKAN") continue;
      const qty = o.items.reduce((s, it) => s + it.qty, 0);
      const ch = channelSalesMap.get(o.channel) ?? {
        channel: o.channel,
        orderCount: 0,
        itemQty: 0,
        revenue: 0,
      };
      ch.orderCount += 1;
      ch.itemQty += qty;
      ch.revenue += o.totalAmount;
      channelSalesMap.set(o.channel, ch);

      for (const it of o.items) {
        const pr = productSalesMap.get(it.productName) ?? {
          productName: it.productName,
          qtySold: 0,
          revenue: 0,
        };
        pr.qtySold += it.qty;
        pr.revenue += it.subtotal;
        productSalesMap.set(it.productName, pr);
      }
    }

    const produktivitas = employees.map((emp) => {
      const hadirDays = emp.attendances.filter(
        (a) => a.status === "HADIR" || a.status === "TERLAMBAT"
      ).length;
      const outputQty = emp.lini1DailyLogs.reduce((s, l) => s + l.qtyDone, 0);
      const defectQty = emp.lini1DailyLogs.reduce((s, l) => s + l.qtyDefect, 0);
      return {
        id: emp.id,
        empCode: emp.empCode,
        name: emp.name,
        division: emp.division,
        position: emp.position,
        hadirDays,
        totalLogs: emp.lini1DailyLogs.length,
        outputQty,
        defectQty,
      };
    });

    if (format === "csv") {
      let headers: string[] = [];
      let rows: unknown[][] = [];

      if (section === "produksi") {
        headers = ["Kode STP", "Lini", "Status", "Target", "Selesai", "Total Poin / Order"];
        rows = [
          ...stpL1.map((s) => [
            s.stpCode,
            "Lini 1",
            s.status,
            s.items.reduce((a, b) => a + b.targetQty, 0),
            s.items.reduce((a, b) => a + b.completedQty, 0),
            `${s.totalPoints} pt`,
          ]),
          ...stpL2.map((s) => [
            s.stpCode,
            `Lini 2 (${s.batch})`,
            s.status,
            s.orders.length,
            s.orders.filter((o) => o.assemblyStatus === "SELESAI").length,
            `${s.orders.length} order`,
          ]),
        ];
      } else if (section === "qc") {
        headers = [
          "Kode STP L2",
          "Kode Order",
          "SKU Item",
          "Tes Jam 10m",
          "Cek Visual",
          "Hasil QC",
          "Jumlah Rework",
          "Pemeriksa",
        ];
        rows = qcChecks.map((q) => [
          q.stpL2.stpCode,
          q.order.orderCode,
          q.itemSku,
          q.clockTestPassed ? "Lulus" : "Belum",
          q.visualCheckPassed ? "Lulus" : "Belum",
          q.result,
          q.reworkCount,
          q.checkedBy ?? "-",
        ]);
      } else if (section === "persediaan") {
        headers = [
          "SKU Bahan",
          "Nama Bahan",
          "Kategori",
          "Stok",
          "Min Stok",
          "Satuan",
          "Poin/Satuan",
          "Harga Satuan",
          "Nilai Stok",
        ];
        rows = materials.map((m) => [
          m.sku,
          m.name,
          m.category,
          m.stock,
          m.minStock,
          m.unit,
          m.pointsPerUnit,
          m.unitCost,
          Math.round(m.stock * m.unitCost),
        ]);
      } else if (section === "packing") {
        headers = [
          "Kode Order",
          "Pelanggan",
          "Kanal",
          "Status Packing",
          "Jumlah Koli",
          "Kurir",
          "Resi",
          "Lokasi Drop-Off",
        ];
        rows = packingTasks.map((p) => [
          p.order.orderCode,
          p.order.customerName,
          p.order.channel,
          p.status,
          p.packageCount,
          p.courier ?? "-",
          p.trackingNumber ?? "-",
          p.dropOffLocation ?? "-",
        ]);
      } else if (section === "produktivitas") {
        headers = [
          "Kode Karyawan",
          "Nama",
          "Divisi",
          "Jabatan",
          "Hari Hadir",
          "Output L1 (pcs)",
          "Defect L1 (pcs)",
        ];
        rows = produktivitas.map((p) => [
          p.empCode,
          p.name,
          p.division,
          p.position,
          p.hadirDays,
          p.outputQty,
          p.defectQty,
        ]);
      } else {
        headers = [
          "Kode Order",
          "Kanal",
          "Pelanggan",
          "Status",
          "Jumlah Item",
          "Total Nilai (IDR)",
          "Kurir",
        ];
        rows = orders.map((o) => [
          o.orderCode,
          o.channel,
          o.customerName,
          o.status,
          o.items.reduce((a, b) => a + b.qty, 0),
          o.totalAmount,
          o.courier ?? "-",
        ]);
      }

      const csv = [
        headers.map(escapeCsv).join(","),
        ...rows.map((r) => r.map(escapeCsv).join(",")),
      ].join("\n");

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="laporan-operasional-${section}.csv"`,
        },
      });
    }

    const totalL1Target = stpL1.reduce(
      (s, stp) => s + stp.items.reduce((a, b) => a + b.targetQty, 0),
      0
    );
    const totalL1Done = stpL1.reduce(
      (s, stp) => s + stp.items.reduce((a, b) => a + b.completedQty, 0),
      0
    );
    const totalL1Defect = stpL1.reduce(
      (s, stp) => s + stp.items.reduce((a, b) => a + b.defectQty, 0),
      0
    );

    const qcLolos = qcChecks.filter((q) => q.result === "LOLOS").length;
    const qcRework = qcChecks.filter((q) => q.result === "REWORK").length;
    const qcReject = qcChecks.filter((q) => q.result === "REJECT").length;
    const qcTotalChecked = qcLolos + qcRework + qcReject;
    const qcPassRate =
      qcTotalChecked > 0 ? Math.round((qcLolos / qcTotalChecked) * 100) : 100;

    const totalInventoryValue = materials.reduce(
      (s, m) => s + Math.round(m.stock * m.unitCost),
      0
    );
    const criticalMaterials = materials.filter((m) => m.stock <= m.minStock);

    const packingDone = packingTasks.filter(
      (p) => p.status === "DROPOFF_SELESAI"
    ).length;

    return NextResponse.json({
      ringkasan: {
        totalOrders: orders.length,
        completedOrders: orders.filter(
          (o) => o.status === "SELESAI" || o.status === "DIKIRIM"
        ).length,
        totalRevenue: orders.reduce((s, o) => s + o.totalAmount, 0),
        l1CompletionRate:
          totalL1Target > 0 ? Math.round((totalL1Done / totalL1Target) * 100) : 0,
        qcPassRate,
        totalInventoryValue,
        criticalMaterialsCount: criticalMaterials.length,
        packingDone,
        packingTotal: packingTasks.length,
      },
      penjualan: {
        byChannel: Array.from(channelSalesMap.values()).sort(
          (a, b) => b.revenue - a.revenue
        ),
        topProducts: Array.from(productSalesMap.values())
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 10),
      },
      produksi: {
        stpL1,
        stpL2,
        totalL1Target,
        totalL1Done,
        totalL1Defect,
      },
      produktivitas,
      qc: {
        qcChecks,
        qcLolos,
        qcRework,
        qcReject,
        qcPassRate,
      },
      persediaan: {
        materials,
        totalInventoryValue,
        criticalMaterialsCount: criticalMaterials.length,
      },
      packing: {
        packingTasks,
        packingDone,
        packingPending: packingTasks.length - packingDone,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}
