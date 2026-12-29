import { NextRequest, NextResponse } from "next/server";
import { PayrollStatus, QcResult, TransactionType } from "@prisma/client";
import { prisma, getDbErrorMessage } from "@/lib/db";
import { generatePayrollCode, generateTransactionCode } from "@/lib/utils";
import { createNotification, logActivity } from "@/lib/activity";

export async function GET() {
  try {
    const [runs, employees, accounts, stpL1Logs, stpL1Items] = await Promise.all([
      prisma.payrollRun.findMany({
        orderBy: { startDate: "desc" },
        include: {
          items: {
            include: {
              employee: true,
            },
            orderBy: { employee: { empCode: "asc" } },
          },
        },
      }),
      prisma.employee.findMany({
        where: { isActive: true },
        orderBy: { empCode: "asc" },
      }),
      prisma.financeAccount.findMany({
        where: { isActive: true },
        orderBy: { balance: "desc" },
      }),
      prisma.stpLini1DailyLog.findMany({
        include: {
          stpItem: {
            select: {
              id: true,
              componentSku: true,
              componentName: true,
              wagePerPcs: true,
              qcStatus: true,
              payrollProcessed: true,
            },
          },
          employee: {
            select: { id: true, empCode: true, name: true },
          },
        },
        orderBy: { logDate: "desc" },
      }),
      prisma.stpLini1Item.findMany({
        select: {
          id: true,
          componentSku: true,
          componentName: true,
          operatorStage: true,
          wagePerPcs: true,
          completedQty: true,
          qcPassedQty: true,
          defectQty: true,
          qcStatus: true,
          payrollProcessed: true,
        },
      }),
    ]);

    // Aggregate Lini 1 borongan output per operator from real DB daily logs (ONLY QC LOLOS counts for wage!)
    const lini1OperatorSummary = stpL1Logs.reduce<
      Record<
        string,
        {
          employeeId: string | null;
          operatorName: string;
          operatorStage: number;
          totalGoodQty: number;
          qcPassedQty: number;
          unpaidQcQty: number;
          totalDefectQty: number;
          estimatedWage: number;
          logs: Array<{
            id: string;
            date: string;
            componentSku: string;
            componentName: string;
            qtyDone: number;
            wagePerPcs: number;
            qcStatus: string;
            payrollProcessed: boolean;
          }>;
        }
      >
    >((acc, log) => {
      const key = log.employeeId
        ? `${log.employeeId}-${log.operatorStage}`
        : `${log.operatorName}-${log.operatorStage}`;
      if (!acc[key]) {
        acc[key] = {
          employeeId: log.employeeId,
          operatorName: log.employee?.name ?? log.operatorName,
          operatorStage: log.operatorStage,
          totalGoodQty: 0,
          qcPassedQty: 0,
          unpaidQcQty: 0,
          totalDefectQty: 0,
          estimatedWage: 0,
          logs: [],
        };
      }
      acc[key].totalGoodQty += log.qtyDone;
      acc[key].totalDefectQty += log.qtyDefect;
      const isLolos = log.stpItem?.qcStatus === QcResult.LOLOS;
      const isUnprocessed = !log.stpItem?.payrollProcessed;
      if (isLolos) {
        acc[key].qcPassedQty += log.qtyDone;
        if (isUnprocessed) {
          acc[key].unpaidQcQty += log.qtyDone;
          acc[key].estimatedWage += log.qtyDone * (log.stpItem?.wagePerPcs ?? 0);
        }
      }
      acc[key].logs.push({
        id: log.id,
        date: log.logDate.toISOString(),
        componentSku: log.stpItem?.componentSku ?? "-",
        componentName: log.stpItem?.componentName ?? "-",
        qtyDone: log.qtyDone,
        wagePerPcs: log.stpItem?.wagePerPcs ?? 0,
        qcStatus: log.stpItem?.qcStatus ?? "PENDING",
        payrollProcessed: Boolean(log.stpItem?.payrollProcessed),
      });
      return acc;
    }, {});

    return NextResponse.json({
      runs,
      employees,
      accounts,
      lini1Operators: Object.values(lini1OperatorSummary),
      tariffRates: stpL1Items,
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
    const action = String(body.action ?? "");

    if (action === "create_run") {
      const period = String(body.period ?? "").trim();
      const startDateStr = String(body.startDate ?? "");
      const endDateStr = String(body.endDate ?? "");
      const mode = String(body.mode ?? "MINGGUAN"); // MINGGUAN | BULANAN

      if (!period || !startDateStr || !endDateStr) {
        return NextResponse.json(
          { error: "Kode periode, tanggal mulai, dan tanggal selesai wajib diisi." },
          { status: 400 }
        );
      }

      const existing = await prisma.payrollRun.findUnique({ where: { period } });
      if (existing) {
        return NextResponse.json(
          { error: `Periode penggajian ${period} sudah ada.` },
          { status: 409 }
        );
      }

      const startDate = new Date(`${startDateStr}T00:00:00Z`);
      const endDate = new Date(`${endDateStr}T23:59:59Z`);

      const [employees, attendances, qcPassedLogs, activeKasbons, runCount] =
        await Promise.all([
          prisma.employee.findMany({
            where: { isActive: true },
            orderBy: { empCode: "asc" },
          }),
          prisma.attendance.findMany({
            where: {
              date: { gte: startDate, lte: endDate },
            },
          }),
          // P0 Fix: strictly filter qcStatus === LOLOS AND payrollProcessed === false!
          prisma.stpLini1DailyLog.findMany({
            where: {
              logDate: { gte: startDate, lte: endDate },
              stpItem: { qcStatus: QcResult.LOLOS, payrollProcessed: false },
            },
            include: {
              stpItem: { select: { wagePerPcs: true, qcStatus: true } },
            },
          }),
          prisma.kasbon.findMany({
            where: { status: "AKTIF" },
          }),
          prisma.payrollRun.count(),
        ]);

      const divisor = mode === "MINGGUAN" ? 4 : 1;

      const itemsData = employees.map((emp) => {
        const empAtt = attendances.filter((a) => a.employeeId === emp.id);
        const hadirDays = empAtt.filter(
          (a) => a.status === "HADIR" || a.status === "TERLAMBAT"
        ).length;
        const lateDays = empAtt.filter((a) => a.status === "TERLAMBAT").length;
        const alpaDays = empAtt.filter((a) => a.status === "ALPA").length;
        // P0 Rule: 2-day paid izin quota (IZIN + IZIN_MENDESAK); excess days deducted at dailyRate
        const izinDays = empAtt.filter(
          (a) => a.status === "IZIN" || a.status === "IZIN_MENDESAK"
        ).length;
        const excessIzinDays = Math.max(0, izinDays - 2);
        const totalOvertimeMins = empAtt.reduce(
          (s, a) => s + a.overtimeMinutes,
          0
        );

        const hourlyRate =
          emp.dailyRate > 0
            ? Math.round(emp.dailyRate / 8)
            : emp.baseSalary > 0
              ? Math.round(emp.baseSalary / 173)
              : 18000;
        const overtimePay = Math.round((totalOvertimeMins / 60) * hourlyRate);

        // Optional kasbon installment info in notes
        const empKasbonRem = activeKasbons
          .filter((k) => k.employeeId === emp.id)
          .reduce((s, k) => s + Math.max(0, k.amount - k.paidAmount), 0);

        let basePay = 0;
        let boronganPay = 0;
        let deduction = 0;
        let notes = "";

        if (emp.employeeType === "BORONGAN") {
          // P0 Fix: match by employeeId first, fallback to operatorName only when employeeId is null
          const opLogs = qcPassedLogs.filter((l) =>
            l.employeeId
              ? l.employeeId === emp.id
              : l.operatorName.trim().toLowerCase() ===
                emp.name.trim().toLowerCase()
          );
          const totalPcsPassed = opLogs.reduce((s, l) => s + l.qtyDone, 0);
          boronganPay = opLogs.reduce(
            (s, l) => s + l.qtyDone * (l.stpItem?.wagePerPcs ?? 0),
            0
          );
          notes =
            totalPcsPassed > 0
              ? `Borongan ${totalPcsPassed} pcs lolos QC belum dibayar`
              : "Belum ada output lolos QC baru pada rentang tanggal ini";
        } else if (emp.employeeType === "HARIAN") {
          basePay = hadirDays * emp.dailyRate;
          deduction = lateDays * 25000;
          notes = `Upah harian ${hadirDays} hari hadir`;
        } else {
          // TETAP: CUTI & LIBUR_TERJADWAL & first 2 IZIN days are paid (0 deduction)
          basePay = Math.round(emp.baseSalary / divisor);
          deduction =
            (alpaDays + excessIzinDays) * emp.dailyRate + lateDays * 25000;
          notes = `Gaji ${mode.toLowerCase()} (${hadirDays} hadir, ${izinDays} izin, ${alpaDays} alpa)`;
        }

        if (empKasbonRem > 0) {
          notes += ` | Kasbon aktif Rp ${empKasbonRem.toLocaleString("id-ID")}`;
        }

        const allowance = Math.round(
          (emp.division === "LINI_1" ? 200000 : 250000) / divisor
        );
        const netPay = Math.max(
          0,
          basePay + boronganPay + overtimePay + allowance - deduction
        );

        return {
          employeeId: emp.id,
          basePay,
          boronganPay,
          overtimePay,
          allowance,
          deduction,
          netPay,
          notes,
        };
      });

      const totalGross = itemsData.reduce(
        (sum, it) =>
          sum + it.basePay + it.boronganPay + it.overtimePay + it.allowance,
        0
      );
      const totalNet = itemsData.reduce((sum, it) => sum + it.netPay, 0);
      const payrollCode = generatePayrollCode(runCount + 1, startDate);

      const run = await prisma.payrollRun.create({
        data: {
          payrollCode,
          period,
          startDate,
          endDate,
          status: PayrollStatus.DRAFT,
          totalGross,
          totalNet,
          items: { create: itemsData },
        },
        include: {
          items: { include: { employee: true } },
        },
      });

      await createNotification({
        role: "OWNER",
        title: `Draf Penggajian ${payrollCode} Menunggu Persetujuan`,
        body: `Periode ${period} dengan total bersih Rp ${totalNet.toLocaleString("id-ID")} untuk ${itemsData.length} karyawan.`,
        link: "/owner",
      });

      return NextResponse.json({ run }, { status: 201 });
    }

    if (action === "update_item") {
      const itemId = String(body.itemId ?? "");
      if (!itemId) {
        return NextResponse.json(
          { error: "Item penggajian tidak ditemukan." },
          { status: 400 }
        );
      }

      const result = await prisma.$transaction(async (tx) => {
        const existing = await tx.payrollItem.findUnique({
          where: { id: itemId },
          include: { payrollRun: true },
        });
        if (!existing) throw new Error("Slip gaji tidak ditemukan.");
        if (existing.payrollRun.status === PayrollStatus.DIBAYAR) {
          throw new Error(
            "Periode penggajian sudah dibayar dan tidak dapat diubah."
          );
        }

        const basePay = Math.max(
          0,
          Math.round(Number(body.basePay ?? existing.basePay))
        );
        const boronganPay = Math.max(
          0,
          Math.round(Number(body.boronganPay ?? existing.boronganPay))
        );
        const overtimePay = Math.max(
          0,
          Math.round(Number(body.overtimePay ?? existing.overtimePay))
        );
        const allowance = Math.max(
          0,
          Math.round(Number(body.allowance ?? existing.allowance))
        );
        const deduction = Math.max(
          0,
          Math.round(Number(body.deduction ?? existing.deduction))
        );
        const netPay = Math.max(
          0,
          basePay + boronganPay + overtimePay + allowance - deduction
        );

        const updatedItem = await tx.payrollItem.update({
          where: { id: itemId },
          data: {
            basePay,
            boronganPay,
            overtimePay,
            allowance,
            deduction,
            netPay,
            notes:
              body.notes !== undefined
                ? String(body.notes).trim()
                : existing.notes,
          },
        });

        const allItems = await tx.payrollItem.findMany({
          where: { payrollRunId: existing.payrollRunId },
        });
        const totalGross = allItems.reduce(
          (sum, it) =>
            sum + it.basePay + it.boronganPay + it.overtimePay + it.allowance,
          0
        );
        const totalNet = allItems.reduce((sum, it) => sum + it.netPay, 0);

        await tx.payrollRun.update({
          where: { id: existing.payrollRunId },
          data: { totalGross, totalNet },
        });

        return updatedItem;
      });

      return NextResponse.json({ item: result });
    }

    if (action === "approve") {
      const runId = String(body.runId ?? "");
      if (!runId) {
        return NextResponse.json(
          { error: "ID periode wajib diisi." },
          { status: 400 }
        );
      }

      const run = await prisma.payrollRun.update({
        where: { id: runId },
        data: { status: PayrollStatus.FINAL },
        include: { items: { include: { employee: true } } },
      });

      await logActivity({
        actorName: "Admin Keuangan",
        actorRole: "ADMIN_KEUANGAN",
        module: "KEUANGAN",
        action: "Finalisasi Penggajian",
        targetCode: run.payrollCode ?? run.period,
        details: `Penggajian periode ${run.period} dikunci menjadi FINAL.`,
      });

      return NextResponse.json({ run });
    }

    if (action === "pay") {
      const runId = String(body.runId ?? "");
      const accountId = String(body.accountId ?? "");
      if (!runId || !accountId) {
        return NextResponse.json(
          { error: "Periode penggajian dan akun pembayaran wajib dipilih." },
          { status: 400 }
        );
      }

      const result = await prisma.$transaction(async (tx) => {
        const run = await tx.payrollRun.findUnique({ where: { id: runId } });
        if (!run) throw new Error("Periode penggajian tidak ditemukan.");
        if (run.status === PayrollStatus.DIBAYAR) {
          throw new Error("Periode penggajian ini sudah dibayarkan.");
        }
        if (run.status === PayrollStatus.DITOLAK) {
          throw new Error("Periode penggajian ini ditolak Owner dan tidak dapat dibayarkan.");
        }

        const acc = await tx.financeAccount.findUnique({
          where: { id: accountId },
        });
        if (!acc) throw new Error("Akun pembayaran tidak ditemukan.");
        if (acc.balance < run.totalNet) {
          throw new Error(
            "Saldo akun tidak mencukupi untuk membayar penggajian ini."
          );
        }

        await tx.financeAccount.update({
          where: { id: accountId },
          data: { balance: { decrement: run.totalNet } },
        });

        const updatedRun = await tx.payrollRun.update({
          where: { id: runId },
          data: { status: PayrollStatus.DIBAYAR },
          include: { items: { include: { employee: true } } },
        });

        // P0 Fix: scope payrollProcessed STRICTLY to items with logs inside [run.startDate, run.endDate]!
        const scopedLogs = await tx.stpLini1DailyLog.findMany({
          where: {
            logDate: { gte: run.startDate, lte: run.endDate },
            stpItem: { qcStatus: QcResult.LOLOS, payrollProcessed: false },
          },
          select: { stpItemId: true },
        });
        const scopedItemIds = Array.from(new Set(scopedLogs.map((l) => l.stpItemId)));
        if (scopedItemIds.length > 0) {
          await tx.stpLini1Item.updateMany({
            where: { id: { in: scopedItemIds } },
            data: { payrollProcessed: true },
          });
        }

        const txCount = await tx.financeTransaction.count();
        const txCode = generateTransactionCode(txCount + 1, new Date());

        const transaction = await tx.financeTransaction.create({
          data: {
            txCode,
            accountId,
            type: TransactionType.PENGELUARAN,
            category: "GAJI",
            amount: run.totalNet,
            description: `Pembayaran penggajian periode ${run.period} (${run.payrollCode ?? run.period})`,
            referenceCode: run.payrollCode ?? run.period,
            txDate: new Date(),
          },
        });

        return { run: updatedRun, transaction };
      });

      await logActivity({
        actorName: "Admin Keuangan",
        actorRole: "ADMIN_KEUANGAN",
        module: "KEUANGAN",
        action: "Pembayaran Penggajian",
        targetCode: result.run.payrollCode ?? result.run.period,
        details: `Dibayarkan Rp ${result.run.totalNet.toLocaleString("id-ID")}`,
      });

      return NextResponse.json(result);
    }

    return NextResponse.json(
      { error: "Aksi penggajian tidak dikenali." },
      { status: 400 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : getDbErrorMessage(err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
