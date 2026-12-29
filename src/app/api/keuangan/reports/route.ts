import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, SalesChannel, TransactionType } from "@prisma/client";
import { prisma, getDbErrorMessage } from "@/lib/db";
import { generateTransactionCode } from "@/lib/utils";
import { logActivity } from "@/lib/activity";

function resolveDateRange(
  preset: string,
  period: string,
  fromStr?: string | null,
  toStr?: string | null
): { gte: Date; lte: Date; prevGte?: Date; prevLte?: Date } | null {
  const anchor = new Date("2026-12-21T23:59:59Z");

  if (preset === "RENTANG" && fromStr && toStr) {
    const gte = new Date(`${fromStr}T00:00:00Z`);
    const lte = new Date(`${toStr}T23:59:59Z`);
    const spanMs = Math.max(86400000, lte.getTime() - gte.getTime());
    return {
      gte,
      lte,
      prevGte: new Date(gte.getTime() - spanMs),
      prevLte: new Date(gte.getTime() - 1000),
    };
  }

  if (preset === "HARIAN") {
    const gte = new Date("2026-12-21T00:00:00Z");
    const lte = anchor;
    return {
      gte,
      lte,
      prevGte: new Date("2026-12-20T00:00:00Z"),
      prevLte: new Date("2026-12-20T23:59:59Z"),
    };
  }

  if (preset === "MINGGUAN") {
    const gte = new Date("2026-12-15T00:00:00Z");
    const lte = anchor;
    return {
      gte,
      lte,
      prevGte: new Date("2026-12-08T00:00:00Z"),
      prevLte: new Date("2026-12-14T23:59:59Z"),
    };
  }

  if (preset === "TAHUNAN") {
    return {
      gte: new Date("2026-01-01T00:00:00Z"),
      lte: new Date("2026-12-31T23:59:59Z"),
      prevGte: new Date("2025-01-01T00:00:00Z"),
      prevLte: new Date("2025-12-31T23:59:59Z"),
    };
  }

  if (period && period !== "ALL") {
    const [yStr, mStr] = period.split("-");
    const y = Number(yStr);
    const m = Number(mStr);
    if (y && m && m >= 1 && m <= 12) {
      const gte = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
      const lte = new Date(Date.UTC(y, m, 0, 23, 59, 59));
      const prevGte = new Date(Date.UTC(y, m - 2, 1, 0, 0, 0));
      const prevLte = new Date(Date.UTC(y, m - 1, 0, 23, 59, 59));
      return { gte, lte, prevGte, prevLte };
    }
  }

  return null;
}

const MARKETPLACE_WALLET_CODE: Partial<Record<SalesChannel, string>> = {
  SHOPEE: "ACC-MP-SHP",
  TOKOPEDIA: "ACC-MP-TKP",
  TIKTOK_SHOP: "ACC-MP-TTS",
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const period = searchParams.get("period") ?? "ALL";
    const preset = searchParams.get("preset") ?? (period === "ALL" ? "ALL" : "BULANAN");
    const fromStr = searchParams.get("from");
    const toStr = searchParams.get("to");

    const range = resolveDateRange(preset, period, fromStr, toStr);

    const [
      accounts,
      allTransactions,
      filteredTransactions,
      prevTransactions,
      orders,
      bills,
      payrollRuns,
    ] = await Promise.all([
      prisma.financeAccount.findMany({
        where: { isActive: true },
        orderBy: { balance: "desc" },
      }),
      prisma.financeTransaction.findMany({
        select: { txDate: true, accountId: true, type: true, amount: true, category: true },
        orderBy: { txDate: "desc" },
      }),
      prisma.financeTransaction.findMany({
        where: range ? { txDate: { gte: range.gte, lte: range.lte } } : undefined,
        include: {
          account: {
            select: { id: true, code: true, name: true, accountType: true },
          },
        },
        orderBy: { txDate: "asc" },
      }),
      range?.prevGte && range?.prevLte
        ? prisma.financeTransaction.findMany({
            where: { txDate: { gte: range.prevGte, lte: range.prevLte } },
            select: { type: true, amount: true },
          })
        : Promise.resolve([]),
      prisma.order.findMany({
        where: {
          status: { not: "DIBATALKAN" },
          ...(range ? { createdAt: { gte: range.gte, lte: range.lte } } : {}),
        },
        include: {
          items: {
            include: {
              product: { select: { hppEstimate: true } },
            },
          },
        },
      }),
      prisma.bill.findMany({
        orderBy: { dueDate: "asc" },
      }),
      prisma.payrollRun.findMany({
        orderBy: { startDate: "desc" },
      }),
    ]);

    const periodSet = new Set<string>();
    for (const t of allTransactions) {
      const d = new Date(t.txDate);
      periodSet.add(
        `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`
      );
    }
    const availablePeriods = Array.from(periodSet).sort((a, b) =>
      b.localeCompare(a)
    );

    const totalIncome = filteredTransactions
      .filter((t) => t.type === "PEMASUKAN")
      .reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = filteredTransactions
      .filter((t) => t.type === "PENGELUARAN")
      .reduce((sum, t) => sum + t.amount, 0);
    const totalTransfer = filteredTransactions
      .filter((t) => t.type === "TRANSFER")
      .reduce((sum, t) => sum + t.amount, 0);
    const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);

    // P0 Multi-Step Accounting Laba Rugi
    const penjualanKotor = filteredTransactions
      .filter((t) => t.type === "PEMASUKAN" && t.category === "PENJUALAN")
      .reduce((sum, t) => sum + t.amount, 0);
    const pendapatanLain = totalIncome - penjualanKotor;

    // Marketplace commission/potongan (recorded or 8% of marketplace order sales)
    const recordedMpFee = filteredTransactions
      .filter((t) => t.type === "PENGELUARAN" && t.category === "BIAYA_MARKETPLACE")
      .reduce((sum, t) => sum + t.amount, 0);
    const mpOrderGross = orders
      .filter(
        (o) =>
          o.channel === "SHOPEE" ||
          o.channel === "TOKOPEDIA" ||
          o.channel === "TIKTOK_SHOP"
      )
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const potonganMarketplace =
      recordedMpFee > 0 ? recordedMpFee : Math.round(mpOrderGross * 0.08);

    const penjualanBersih = Math.max(0, penjualanKotor - potonganMarketplace);

    // HPP (Cost of Goods Sold): Bahan Baku expenses + Manufacturing HPP estimate of orders
    const bahanBakuExpense = filteredTransactions
      .filter((t) => t.type === "PENGELUARAN" && t.category === "BAHAN_BAKU")
      .reduce((sum, t) => sum + t.amount, 0);
    const orderHppEstimate = orders.reduce(
      (sum, o) =>
        sum +
        o.items.reduce(
          (s, it) => s + it.qty * (it.product?.hppEstimate ?? 0),
          0
        ),
      0
    );
    const hpp = bahanBakuExpense > 0 ? bahanBakuExpense : orderHppEstimate;
    const labaKotor = penjualanBersih - hpp;

    const biayaOperasional = filteredTransactions
      .filter(
        (t) =>
          t.type === "PENGELUARAN" &&
          t.category !== "BAHAN_BAKU" &&
          t.category !== "BIAYA_MARKETPLACE"
      )
      .reduce((sum, t) => sum + t.amount, 0);

    const labaBersih = labaKotor + pendapatanLain - biayaOperasional;
    const profitMargin =
      penjualanBersih > 0
        ? Number(((labaBersih / penjualanBersih) * 100).toFixed(1))
        : 0;

    // Cashflow summary with Saldo Awal & Saldo Akhir
    const saldoAkhir = totalBalance;
    const saldoAwal = Math.max(0, saldoAkhir - (totalIncome - totalExpense));

    // Period Comparison
    const prevIncome = prevTransactions
      .filter((t) => t.type === "PEMASUKAN")
      .reduce((s, t) => s + t.amount, 0);
    const prevExpense = prevTransactions
      .filter((t) => t.type === "PENGELUARAN")
      .reduce((s, t) => s + t.amount, 0);
    const incomeDeltaPct =
      prevIncome > 0
        ? Number((((totalIncome - prevIncome) / prevIncome) * 100).toFixed(1))
        : null;
    const expenseDeltaPct =
      prevExpense > 0
        ? Number((((totalExpense - prevExpense) / prevExpense) * 100).toFixed(1))
        : null;

    // Chart series
    const seriesMap = new Map<
      string,
      { label: string; pemasukan: number; pengeluaran: number }
    >();
    for (const t of filteredTransactions) {
      const d = new Date(t.txDate);
      const useMonthly = preset === "ALL" || preset === "TAHUNAN";
      const key = useMonthly
        ? `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`
        : `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
      const label = useMonthly
        ? key
        : `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      const cur = seriesMap.get(key) ?? { label, pemasukan: 0, pengeluaran: 0 };
      if (t.type === "PEMASUKAN") cur.pemasukan += t.amount;
      if (t.type === "PENGELUARAN") cur.pengeluaran += t.amount;
      seriesMap.set(key, cur);
    }
    const cashflowSeries = Array.from(seriesMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);

    // Category breakdown
    const incomeByCategory: Record<string, number> = {};
    const expenseByCategory: Record<string, number> = {};
    for (const t of filteredTransactions) {
      if (t.type === "PEMASUKAN") {
        incomeByCategory[t.category] =
          (incomeByCategory[t.category] ?? 0) + t.amount;
      } else if (t.type === "PENGELUARAN") {
        expenseByCategory[t.category] =
          (expenseByCategory[t.category] ?? 0) + t.amount;
      }
    }

    // Marketplace funds breakdown
    const channelStats: Record<
      string,
      {
        channel: string;
        orderCount: number;
        pendingCount: number;
        settledAmount: number;
        pendingAmount: number;
        walletBalance: number;
      }
    > = {};
    for (const o of orders) {
      if (!channelStats[o.channel]) {
        const walletCode = MARKETPLACE_WALLET_CODE[o.channel];
        const wallet = accounts.find((a) => a.code === walletCode);
        channelStats[o.channel] = {
          channel: o.channel,
          orderCount: 0,
          pendingCount: 0,
          settledAmount: 0,
          pendingAmount: 0,
          walletBalance: wallet?.balance ?? 0,
        };
      }
      channelStats[o.channel].orderCount += 1;
      if (o.settlementStatus === "SETTLED") {
        channelStats[o.channel].settledAmount += o.totalAmount;
      } else {
        channelStats[o.channel].pendingCount += 1;
        channelStats[o.channel].pendingAmount += o.totalAmount;
      }
    }

    // Reconciliation
    const reconciliation = accounts.map((acc) => {
      const accAllTx = allTransactions.filter((t) => t.accountId === acc.id);
      const inflows = accAllTx
        .filter((t) => t.type === "PEMASUKAN")
        .reduce((s, t) => s + t.amount, 0);
      const outflows = accAllTx
        .filter((t) => t.type === "PENGELUARAN" || t.type === "TRANSFER")
        .reduce((s, t) => s + t.amount, 0);
      const netMutation = inflows - outflows;
      const impliedOpening = acc.balance - netMutation;
      const status = impliedOpening >= 0 ? "TEREKONSILIASI" : "PERLU_CEK";

      return {
        accountId: acc.id,
        code: acc.code,
        name: acc.name,
        accountType: acc.accountType,
        currentBalance: acc.balance,
        recordedInflows: inflows,
        recordedOutflows: outflows,
        netMutation,
        impliedOpening,
        txCount: accAllTx.length,
        status,
      };
    });

    return NextResponse.json({
      period,
      preset,
      availablePeriods,
      summary: {
        totalIncome,
        totalExpense,
        totalTransfer,
        netProfit: labaBersih,
        labaKotor,
        hpp,
        profitMargin,
        totalBalance,
        unpaidBillsTotal: bills
          .filter((b) => b.status !== "LUNAS")
          .reduce((s, b) => s + b.amount - b.paidAmount, 0),
        payrollTotal: payrollRuns.reduce((s, r) => s + r.totalNet, 0),
      },
      cashflowSummary: {
        saldoAwal,
        totalMasuk: totalIncome,
        totalKeluar: totalExpense,
        totalTransfer,
        saldoAkhir,
      },
      comparison: {
        currentIncome: totalIncome,
        prevIncome,
        incomeDeltaPct,
        currentExpense: totalExpense,
        prevExpense,
        expenseDeltaPct,
      },
      cashflowSeries,
      accounts,
      marketplaceFunds: Object.values(channelStats),
      profitLoss: {
        penjualanKotor,
        potonganMarketplace,
        penjualanBersih,
        hpp,
        labaKotor,
        pendapatanLain,
        biayaOperasional,
        labaBersih,
        incomeLines: Object.entries(incomeByCategory).map(
          ([category, amount]) => ({
            category,
            amount,
          })
        ),
        expenseLines: Object.entries(expenseByCategory).map(
          ([category, amount]) => ({
            category,
            amount,
          })
        ),
      },
      transactions: [...filteredTransactions].reverse(),
      reconciliation,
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

    if (action === "settle_marketplace") {
      const channelRaw = String(body.channel ?? "") as SalesChannel;
      const accountId = body.accountId ? String(body.accountId) : null;

      const validChannels: SalesChannel[] = [
        "SHOPEE",
        "TOKOPEDIA",
        "TIKTOK_SHOP",
        "WHATSAPP",
        "OFFLINE",
      ];
      if (!validChannels.includes(channelRaw)) {
        return NextResponse.json(
          { error: "Saluran penjualan tidak valid." },
          { status: 400 }
        );
      }

      const result = await prisma.$transaction(async (tx) => {
        const pendingOrders = await tx.order.findMany({
          where: {
            channel: channelRaw,
            settlementStatus: "PENDING",
            status: { not: OrderStatus.DIBATALKAN },
          },
          select: { id: true, orderCode: true, totalAmount: true, status: true },
        });

        if (pendingOrders.length === 0) {
          throw new Error(
            `Tidak ada dana tertahan (PENDING) untuk saluran ${channelRaw}.`
          );
        }

        const targetBank = accountId
          ? await tx.financeAccount.findUnique({ where: { id: accountId } })
          : await tx.financeAccount.findFirst({
              where: { isActive: true, accountType: "BANK" },
              orderBy: { balance: "desc" },
            });

        if (!targetBank) {
          throw new Error("Akun bank tujuan pencairan tidak ditemukan.");
        }

        const totalSettled = pendingOrders.reduce(
          (sum, o) => sum + o.totalAmount,
          0
        );

        // P0 Fix: Record TRANSFER from Marketplace wallet to Bank (eliminating double-revenue!)
        const walletCode = MARKETPLACE_WALLET_CODE[channelRaw];
        const sourceWallet = walletCode
          ? await tx.financeAccount.findUnique({ where: { code: walletCode } })
          : null;

        if (sourceWallet) {
          const nextWalletBal = Math.max(0, sourceWallet.balance - totalSettled);
          await tx.financeAccount.update({
            where: { id: sourceWallet.id },
            data: { balance: nextWalletBal },
          });
        }

        await tx.financeAccount.update({
          where: { id: targetBank.id },
          data: { balance: { increment: totalSettled } },
        });

        const now = new Date();
        await tx.order.updateMany({
          where: { id: { in: pendingOrders.map((o) => o.id) } },
          data: {
            settlementStatus: "SETTLED",
            settledAt: now,
          },
        });

        const shippedIds = pendingOrders
          .filter((o) => o.status === OrderStatus.DIKIRIM)
          .map((o) => o.id);
        if (shippedIds.length > 0) {
          await tx.order.updateMany({
            where: { id: { in: shippedIds } },
            data: { status: OrderStatus.SELESAI },
          });
        }

        const txCount = await tx.financeTransaction.count();
        const txCode = generateTransactionCode(txCount + 1, now);

        const transaction = await tx.financeTransaction.create({
          data: {
            txCode,
            accountId: sourceWallet ? sourceWallet.id : targetBank.id,
            type: TransactionType.TRANSFER,
            category: "PENCAIRAN_MARKETPLACE",
            amount: totalSettled,
            description: `Transfer pencairan dana ${sourceWallet?.name ?? channelRaw.replace("_", " ")} ke ${targetBank.name} (${pendingOrders.length} pesanan)`,
            referenceCode: targetBank.code,
            txDate: now,
          },
        });

        return {
          settledCount: pendingOrders.length,
          totalSettled,
          sourceWalletName: sourceWallet?.name ?? channelRaw,
          accountName: targetBank.name,
          transaction,
        };
      });

      await logActivity({
        actorName: "Admin Keuangan",
        actorRole: "ADMIN_KEUANGAN",
        module: "KEUANGAN",
        action: "Pencairan Dana Marketplace",
        targetCode: result.transaction.txCode,
        details: `Transfer Rp ${result.totalSettled.toLocaleString("id-ID")} dari ${result.sourceWalletName} ke ${result.accountName}`,
      });

      return NextResponse.json(result, { status: 201 });
    }

    return NextResponse.json(
      { error: "Aksi laporan tidak dikenali." },
      { status: 400 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : getDbErrorMessage(err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
