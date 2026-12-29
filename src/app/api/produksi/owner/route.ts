import { NextRequest, NextResponse } from "next/server";
import { prisma, getDbErrorMessage } from "@/lib/db";
import { generateBillCode } from "@/lib/utils";
import { logActivity, createNotification } from "@/lib/activity";
import type { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export async function GET() {
  try {
    const [
      orders,
      transactions,
      accounts,
      stpL1Items,
      stpL2List,
      qcChecks,
      packingTasks,
      materials,
      pendingApprovals,
      pendingPayrolls,
      specialPayments,
      approvalDecisions,
      approvalPolicies,
      activityLogs,
      users,
    ] = await Promise.all([
      prisma.order.findMany({
        include: {
          items: { select: { productName: true, qty: true, subtotal: true } },
          packingTask: { select: { status: true, courier: true, trackingNumber: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.financeTransaction.findMany({
        orderBy: { txDate: "asc" },
      }),
      prisma.financeAccount.findMany({
        where: { isActive: true },
        orderBy: { balance: "desc" },
      }),
      prisma.stpLini1Item.findMany(),
      prisma.stpLini2.findMany({ include: { orders: true } }),
      prisma.qcCheck.findMany(),
      prisma.packingTask.findMany(),
      prisma.material.findMany(),
      prisma.procurementRequest.findMany({
        where: {
          status: "PENGAJUAN",
          estimatedCost: { gte: 1000000 },
        },
        include: {
          material: { select: { sku: true, name: true, unit: true, stock: true, minStock: true } },
          requestedBy: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.payrollRun.findMany({
        where: { status: "DRAFT" },
        include: {
          items: { select: { id: true, netPay: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.specialPaymentRequest.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.approvalDecision.findMany({
        orderBy: { decidedAt: "desc" },
        take: 30,
      }),
      prisma.approvalPolicy.findMany({
        orderBy: { key: "asc" },
      }),
      prisma.activityLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatarInitials: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: [{ role: "asc" }, { name: "asc" }],
      }),
    ]);

    const totalIncome = transactions
      .filter((t) => t.type === "PEMASUKAN")
      .reduce((acc, t) => acc + t.amount, 0);
    const totalExpense = transactions
      .filter((t) => t.type === "PENGELUARAN")
      .reduce((acc, t) => acc + t.amount, 0);
    const hppExpense = transactions
      .filter(
        (t) =>
          t.type === "PENGELUARAN" &&
          (t.category === "BAHAN_BAKU" || t.category === "PACKAGING")
      )
      .reduce((acc, t) => acc + t.amount, 0);
    const opExpense = totalExpense - hppExpense;
    const grossProfit = totalIncome - hppExpense;

    const orderRevenue = orders
      .filter((o) => o.status !== "DIBATALKAN")
      .reduce((acc, o) => acc + o.totalAmount, 0);

    const omzet = Math.max(totalIncome, orderRevenue);
    const netProfit = totalIncome - totalExpense;
    const cashBalance = accounts
      .filter((a) => a.accountType !== "MARKETPLACE")
      .reduce((acc, a) => acc + a.balance, 0);
    const marketplaceBalance = accounts
      .filter((a) => a.accountType === "MARKETPLACE")
      .reduce((acc, a) => acc + a.balance, 0);
    const netCashflow = totalIncome - totalExpense;

    const l1Target = stpL1Items.reduce((acc, i) => acc + i.targetQty, 0);
    const l1Done = stpL1Items.reduce((acc, i) => acc + i.completedQty, 0);
    const l1Lolos = stpL1Items.filter((i) => i.qcStatus === "LOLOS").length;
    const l1Efficiency = l1Target > 0 ? Math.round((l1Done / l1Target) * 100) : 0;

    const l2TotalOrders = stpL2List.flatMap((s) => s.orders).length;
    const l2QcEvaluated = qcChecks.filter((q) => q.result !== "PENDING");
    const l2QcPassed = l2QcEvaluated.filter((q) => q.result === "LOLOS").length;
    const l2QcRework = qcChecks.filter((q) => q.result === "REWORK").length;
    const l2Efficiency =
      l2QcEvaluated.length > 0
        ? Math.round((l2QcPassed / l2QcEvaluated.length) * 100)
        : 0;

    const packTotal = packingTasks.length;
    const packCompleted = packingTasks.filter(
      (p) => p.status === "DROPOFF_SELESAI" || p.status === "SIAP_DROPOFF"
    ).length;
    const packReadyDropOff = packingTasks.filter((p) => p.status === "SIAP_DROPOFF").length;
    const packEfficiency = packTotal > 0 ? Math.round((packCompleted / packTotal) * 100) : 0;

    const channelMap = new Map<string, { channel: string; orders: number; revenue: number }>();
    for (const o of orders) {
      if (o.status === "DIBATALKAN") continue;
      const prev = channelMap.get(o.channel) ?? { channel: o.channel, orders: 0, revenue: 0 };
      prev.orders += 1;
      prev.revenue += o.totalAmount;
      channelMap.set(o.channel, prev);
    }
    const channels = Array.from(channelMap.values()).sort((a, b) => b.revenue - a.revenue);

    const statusCounts: Record<string, number> = {};
    for (const o of orders) {
      statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
    }

    const txByMonth = new Map<string, { income: number; expense: number }>();
    for (const t of transactions) {
      const d = new Date(t.txDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const bucket = txByMonth.get(key) ?? { income: 0, expense: 0 };
      if (t.type === "PEMASUKAN") bucket.income += t.amount;
      if (t.type === "PENGELUARAN") bucket.expense += t.amount;
      txByMonth.set(key, bucket);
    }

    const monthlyTrend = Array.from(txByMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, bucket]) => {
        const [yearStr, monthStr] = key.split("-");
        const monthIndex = Math.max(0, Math.min(11, Number(monthStr) - 1));
        return {
          periodKey: key,
          month: `${MONTH_NAMES[monthIndex]} ${yearStr}`,
          income: bucket.income,
          expense: bucket.expense,
          profit: bucket.income - bucket.expense,
          isActual: true,
        };
      });

    const lowStockList = materials.filter((m) => m.stock <= m.minStock);
    const pendingSpecialCount = specialPayments.filter((sp) => sp.status === "MENUNGGU").length;
    const totalPendingApprovals =
      pendingApprovals.length + pendingPayrolls.length + pendingSpecialCount;

    const attentionItems: {
      id: string;
      severity: "warning" | "danger" | "info";
      title: string;
      detail: string;
      tabTarget?: "persetujuan" | "laporan";
    }[] = [];

    if (totalPendingApprovals > 0) {
      attentionItems.push({
        id: "att-approvals",
        severity: "warning",
        title: `${totalPendingApprovals} persetujuan menunggu keputusan Owner`,
        detail: `${pendingApprovals.length} pengadaan, ${pendingPayrolls.length} penggajian, ${pendingSpecialCount} pembayaran khusus.`,
        tabTarget: "persetujuan",
      });
    }
    if (lowStockList.length > 0) {
      attentionItems.push({
        id: "att-low-stock",
        severity: "danger",
        title: `${lowStockList.length} bahan baku di bawah stok minimum`,
        detail: lowStockList
          .slice(0, 3)
          .map((m) => `${m.name} (${m.stock} ${m.unit})`)
          .join(", "),
        tabTarget: "laporan",
      });
    }
    if (l1Target > 0 && l1Efficiency < 75) {
      attentionItems.push({
        id: "att-stp-l1",
        severity: "warning",
        title: `Capaian STP Lini 1 baru ${l1Efficiency}%`,
        detail: `${l1Done}/${l1Target} pcs tercatat dari target mingguan berjalan.`,
        tabTarget: "laporan",
      });
    }
    if (packReadyDropOff > 0) {
      attentionItems.push({
        id: "att-dropoff",
        severity: "info",
        title: `${packReadyDropOff} paket siap drop-off kurir`,
        detail: "Menunggu serah terima ke agen SPX / JNE / J&T.",
        tabTarget: "laporan",
      });
    }

    return NextResponse.json({
      kpis: {
        omzet,
        totalIncome,
        totalExpense,
        netProfit,
        cashBalance,
        marketplaceBalance,
        netCashflow,
        totalOrders: orders.length,
        activeOrders: orders.filter(
          (o) => !["SELESAI", "DIBATALKAN"].includes(o.status)
        ).length,
        lowStockMaterials: lowStockList.length,
        totalPendingApprovals,
      },
      financeReport: {
        penjualanKotor: totalIncome,
        hpp: hppExpense,
        labaKotor: grossProfit,
        biayaOperasional: opExpense,
        labaBersih: netProfit,
        cashBalance,
        marketplaceBalance,
      },
      efficiency: {
        lini1: {
          rate: l1Efficiency,
          done: l1Done,
          target: l1Target,
          qcPassedItems: l1Lolos,
          totalItems: stpL1Items.length,
        },
        lini2: {
          rate: l2Efficiency,
          activeBatches: stpL2List.filter((s) => s.status !== "SELESAI").length,
          totalOrders: l2TotalOrders,
          qcPassed: l2QcPassed,
          qcRework: l2QcRework,
        },
        packing: {
          rate: packEfficiency,
          completed: packCompleted,
          total: packTotal,
          inQueue: packingTasks.filter(
            (p) => p.status === "MENUNGGU" || p.status === "DIPACKING"
          ).length,
          readyDropOff: packReadyDropOff,
        },
      },
      accounts,
      channels,
      statusCounts,
      monthlyTrend,
      attentionItems,
      pendingApprovals,
      pendingPayrolls,
      specialPayments,
      approvalDecisions,
      approvalPolicies,
      activityLogs,
      users,
      recentOrders: orders.slice(0, 20),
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
    const reason = body.reason ? String(body.reason).trim() : null;
    const ownerUser = await prisma.user.findFirst({ where: { role: "OWNER" } });
    const decidedBy = ownerUser?.name ?? "Hendra Kusuma";

    if (action === "approve_procurement" || action === "reject_procurement") {
      const procurementId = String(body.procurementId ?? "");
      if (!procurementId) {
        return NextResponse.json({ error: "ID pengadaan wajib diisi." }, { status: 400 });
      }

      const existing = await prisma.procurementRequest.findUnique({
        where: { id: procurementId },
        include: { material: { select: { name: true, unit: true } } },
      });
      if (!existing) {
        return NextResponse.json({ error: "Pengajuan pengadaan tidak ditemukan." }, { status: 404 });
      }
      if (existing.status !== "PENGAJUAN") {
        return NextResponse.json({ error: "Pengajuan ini sudah diproses." }, { status: 400 });
      }

      const decision = action === "approve_procurement" ? "DISETUJUI" : "DITOLAK";

      await prisma.$transaction([
        prisma.procurementRequest.update({
          where: { id: procurementId },
          data: {
            status: decision,
            approvedById: ownerUser?.id ?? null,
            approvedAt: new Date(),
          },
        }),
        prisma.approvalDecision.create({
          data: {
            entityType: "PENGADAAN",
            entityId: existing.id,
            referenceCode: existing.requestCode,
            title: `${existing.material.name} (${existing.qtyRequested} ${existing.material.unit})`,
            amount: existing.estimatedCost,
            decision,
            reason: reason || existing.reason || null,
            decidedBy,
          },
        }),
      ]);

      await Promise.all([
        createNotification({
          role: "ADMIN_OPERASIONAL",
          title: `Pengadaan ${existing.requestCode} ${decision}`,
          body: `${existing.material.name} telah ${decision.toLowerCase()} oleh Owner.`,
          link: "/operasional/stok",
        }),
        logActivity({
          actorName: decidedBy,
          actorRole: "OWNER",
          module: "OWNER",
          action: `Persetujuan Pengadaan: ${decision}`,
          targetCode: existing.requestCode,
          details: reason ?? `${existing.material.name}`,
        }),
      ]);

      return NextResponse.json({ ok: true, decision });
    }

    if (action === "approve_payroll" || action === "reject_payroll") {
      const payrollRunId = String(body.payrollRunId ?? "");
      if (!payrollRunId) {
        return NextResponse.json({ error: "ID penggajian wajib diisi." }, { status: 400 });
      }

      const run = await prisma.payrollRun.findUnique({ where: { id: payrollRunId } });
      if (!run) {
        return NextResponse.json({ error: "Periode penggajian tidak ditemukan." }, { status: 404 });
      }

      const decision = action === "approve_payroll" ? "DISETUJUI" : "DITOLAK";
      const refCode = run.payrollCode ?? `GJI-${run.period}`;

      await prisma.$transaction([
        prisma.payrollRun.update({
          where: { id: payrollRunId },
          data: {
            status: action === "approve_payroll" ? "FINAL" : "DITOLAK",
          },
        }),
        prisma.approvalDecision.create({
          data: {
            entityType: "PENGGAJIAN",
            entityId: run.id,
            referenceCode: refCode,
            title: `Penggajian Periode ${run.period}`,
            amount: run.totalNet,
            decision,
            reason,
            decidedBy,
          },
        }),
      ]);

      await Promise.all([
        createNotification({
          role: "ADMIN_KEUANGAN",
          title: `Penggajian ${run.period} ${decision}`,
          body: `Penggajian ${refCode} telah ${decision.toLowerCase()} oleh Owner.`,
          link: "/keuangan/penggajian",
        }),
        logActivity({
          actorName: decidedBy,
          actorRole: "OWNER",
          module: "OWNER",
          action: `Persetujuan Penggajian: ${decision}`,
          targetCode: refCode,
          details: reason ?? `Periode ${run.period}`,
        }),
      ]);

      return NextResponse.json({ ok: true, decision });
    }

    if (action === "approve_special_payment" || action === "reject_special_payment") {
      const specialPaymentId = String(body.specialPaymentId ?? "");
      if (!specialPaymentId) {
        return NextResponse.json({ error: "ID pembayaran khusus wajib diisi." }, { status: 400 });
      }

      const sp = await prisma.specialPaymentRequest.findUnique({
        where: { id: specialPaymentId },
      });
      if (!sp) {
        return NextResponse.json({ error: "Pengajuan pembayaran tidak ditemukan." }, { status: 404 });
      }
      if (sp.status !== "MENUNGGU") {
        return NextResponse.json({ error: "Pengajuan pembayaran sudah diproses." }, { status: 400 });
      }

      const decision = action === "approve_special_payment" ? "DISETUJUI" : "DITOLAK";
      const billCount = await prisma.bill.count();
      const billCode = generateBillCode(billCount + 1);
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 3);

      await prisma.$transaction(async (tx) => {
        await tx.specialPaymentRequest.update({
          where: { id: specialPaymentId },
          data: {
            status: decision,
            decidedAt: new Date(),
          },
        });

        await tx.approvalDecision.create({
          data: {
            entityType: "PEMBAYARAN_KHUSUS",
            entityId: sp.id,
            referenceCode: sp.code,
            title: `${sp.title} (${sp.vendorName})`,
            amount: sp.amount,
            decision,
            reason: reason || sp.notes || null,
            decidedBy,
          },
        });

        if (decision === "DISETUJUI") {
          await tx.bill.create({
            data: {
              billCode,
              vendorName: sp.vendorName,
              category: "PEMBAYARAN_KHUSUS",
              amount: sp.amount,
              dueDate,
              status: "BELUM_BAYAR",
              notes: `Disetujui Owner (${sp.code}): ${sp.title}`,
            },
          });
        }
      });

      await Promise.all([
        createNotification({
          role: "ADMIN_KEUANGAN",
          title: `Pembayaran Khusus ${sp.code} ${decision}`,
          body:
            decision === "DISETUJUI"
              ? `${sp.title} disetujui dan tagihan ${billCode} siap dibayar di Keuangan.`
              : `${sp.title} ditolak oleh Owner.`,
          link: "/keuangan/transaksi",
        }),
        logActivity({
          actorName: decidedBy,
          actorRole: "OWNER",
          module: "OWNER",
          action: `Pembayaran Khusus: ${decision}`,
          targetCode: sp.code,
          details: reason ?? `${sp.title} (${sp.vendorName})`,
        }),
      ]);

      return NextResponse.json({ ok: true, decision });
    }

    if (action === "update_policy") {
      const policyId = String(body.policyId ?? "");
      const thresholdAmount = Math.max(0, Number(body.thresholdAmount ?? 0));
      const isActive = Boolean(body.isActive);
      if (!policyId) {
        return NextResponse.json({ error: "ID kebijakan wajib diisi." }, { status: 400 });
      }

      const updated = await prisma.approvalPolicy.update({
        where: { id: policyId },
        data: { thresholdAmount, isActive },
      });

      await logActivity({
        actorName: decidedBy,
        actorRole: "OWNER",
        module: "OWNER",
        action: "Ubah Kebijakan Persetujuan",
        targetCode: updated.key,
        details: `Batas Rp ${thresholdAmount.toLocaleString("id-ID")} · ${isActive ? "Aktif" : "Nonaktif"}`,
      });

      return NextResponse.json({ ok: true, policy: updated });
    }

    if (action === "toggle_user_active") {
      const userId = String(body.userId ?? "");
      const isActive = Boolean(body.isActive);
      if (!userId) {
        return NextResponse.json({ error: "ID pengguna wajib diisi." }, { status: 400 });
      }

      const updated = await prisma.user.update({
        where: { id: userId },
        data: { isActive },
        select: { id: true, name: true, isActive: true },
      });

      await logActivity({
        actorName: decidedBy,
        actorRole: "OWNER",
        module: "OWNER",
        action: isActive ? "Aktifkan Pengguna" : "Nonaktifkan Pengguna",
        details: updated.name,
      });

      return NextResponse.json({ ok: true, user: updated });
    }

    if (action === "create_user") {
      const name = String(body.name ?? "").trim();
      const email = String(body.email ?? "").trim().toLowerCase();
      const role = String(body.role ?? "ADMIN_OPERASIONAL") as Role;
      const passwordHash = String(body.password ?? "demo123").trim() || "demo123";

      if (!name || !email) {
        return NextResponse.json({ error: "Nama dan email wajib diisi." }, { status: 400 });
      }

      const parts = name.split(/\s+/).filter(Boolean);
      const initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
          : name.slice(0, 2).toUpperCase();

      const created = await prisma.user.create({
        data: {
          name,
          email,
          role,
          passwordHash,
          avatarInitials: initials || "IU",
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatarInitials: true,
          isActive: true,
          createdAt: true,
        },
      });

      await logActivity({
        actorName: decidedBy,
        actorRole: "OWNER",
        module: "OWNER",
        action: "Tambah Pengguna",
        details: `${created.name} (${created.role})`,
      });

      return NextResponse.json({ ok: true, user: created });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: getDbErrorMessage(error) },
      { status: 500 }
    );
  }
}
