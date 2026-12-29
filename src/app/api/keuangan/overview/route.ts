import { NextResponse } from "next/server";
import { prisma, getDbErrorMessage } from "@/lib/db";

export async function GET() {
  try {
    const [accounts, transactions, bills, latestPayroll, products, hppRecords, orders] =
      await Promise.all([
        prisma.financeAccount.findMany({
          where: { isActive: true },
          orderBy: { balance: "desc" },
        }),
        prisma.financeTransaction.findMany({
          include: { account: { select: { id: true, name: true, code: true, accountType: true } } },
          orderBy: { txDate: "desc" },
          take: 50,
        }),
        prisma.bill.findMany({
          orderBy: { dueDate: "asc" },
        }),
        prisma.payrollRun.findFirst({
          orderBy: { startDate: "desc" },
          include: {
            items: {
              include: {
                employee: { select: { id: true, name: true, division: true, employeeType: true } },
              },
            },
          },
        }),
        prisma.product.findMany({
          where: { isActive: true },
          select: { id: true, sku: true, name: true, sellingPrice: true, hppEstimate: true },
        }),
        prisma.hppRecord.findMany({
          orderBy: { calculatedAt: "desc" },
        }),
        prisma.order.findMany({
          where: { status: { not: "DIBATALKAN" } },
          select: { channel: true, totalAmount: true, status: true },
        }),
      ]);

    const totalBalance = accounts.reduce((sum, acc) => sum + acc.balance, 0);

    const monthlyIncome = transactions
      .filter((t) => t.type === "PEMASUKAN")
      .reduce((sum, t) => sum + t.amount, 0);

    const monthlyExpense = transactions
      .filter((t) => t.type === "PENGELUARAN")
      .reduce((sum, t) => sum + t.amount, 0);

    const netProfit = monthlyIncome - monthlyExpense;

    const unpaidBills = bills.filter((b) => b.status !== "LUNAS");
    const overdueBills = bills.filter((b) => b.status === "JATUH_TEMPO");
    const totalUnpaidAmount = unpaidBills.reduce((sum, b) => sum + b.amount, 0);

    const productsWithHpp = new Set(hppRecords.map((r) => r.productId)).size;
    const avgMargin =
      hppRecords.length > 0
        ? Number(
            (
              hppRecords.reduce((sum, r) => sum + r.marginPercent, 0) /
              hppRecords.length
            ).toFixed(1)
          )
        : 0;

    const marketplacePending = orders
      .filter(
        (o) =>
          (o.channel === "SHOPEE" ||
            o.channel === "TOKOPEDIA" ||
            o.channel === "TIKTOK_SHOP") &&
          o.status !== "SELESAI"
      )
      .reduce((sum, o) => sum + o.totalAmount, 0);

    return NextResponse.json({
      summary: {
        totalBalance,
        monthlyIncome,
        monthlyExpense,
        netProfit,
        totalUnpaidAmount,
        unpaidBillCount: unpaidBills.length,
        overdueBillCount: overdueBills.length,
        productsTotal: products.length,
        productsWithHpp,
        avgMargin,
        marketplacePending,
      },
      accounts,
      recentTransactions: transactions.slice(0, 8),
      alertBills: unpaidBills.slice(0, 6),
      latestPayroll,
    });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}
