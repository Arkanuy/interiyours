import { NextRequest, NextResponse } from "next/server";
import { BillStatus, TransactionType } from "@prisma/client";
import { prisma, getDbErrorMessage } from "@/lib/db";
import {
  formatYyyymmdd,
  generateBillCode,
  generateTransactionCode,
} from "@/lib/utils";
import { createNotification, logActivity } from "@/lib/activity";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const typeParam = searchParams.get("type");
    const categoryParam = searchParams.get("category");
    const accountId = searchParams.get("accountId");
    const search = searchParams.get("search")?.trim();

    const where: Record<string, unknown> = {};
    if (
      typeParam &&
      (typeParam === "PEMASUKAN" ||
        typeParam === "PENGELUARAN" ||
        typeParam === "TRANSFER")
    ) {
      where.type = typeParam;
    }
    if (categoryParam && categoryParam !== "ALL") {
      where.category = categoryParam;
    }
    if (accountId && accountId !== "ALL") {
      where.accountId = accountId;
    }
    if (search) {
      where.OR = [
        { txCode: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { referenceCode: { contains: search, mode: "insensitive" } },
        { category: { contains: search, mode: "insensitive" } },
      ];
    }

    const [transactions, accounts, bills, specialPayments] = await Promise.all([
      prisma.financeTransaction.findMany({
        where,
        include: {
          account: {
            select: {
              id: true,
              code: true,
              name: true,
              accountType: true,
              bankName: true,
            },
          },
          createdBy: {
            select: { id: true, name: true },
          },
        },
        orderBy: { txDate: "desc" },
        take: 150,
      }),
      prisma.financeAccount.findMany({
        orderBy: { balance: "desc" },
      }),
      prisma.bill.findMany({
        include: {
          purchaseOrder: {
            select: { id: true, poCode: true, supplierName: true },
          },
        },
        orderBy: [{ status: "asc" }, { dueDate: "asc" }],
      }),
      prisma.specialPaymentRequest.findMany({
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const totalIn = transactions
      .filter((t) => t.type === "PEMASUKAN")
      .reduce((sum, t) => sum + t.amount, 0);
    const totalOut = transactions
      .filter((t) => t.type === "PENGELUARAN")
      .reduce((sum, t) => sum + t.amount, 0);

    return NextResponse.json({
      transactions,
      accounts,
      bills,
      specialPayments,
      summary: {
        totalIn,
        totalOut,
        net: totalIn - totalOut,
        count: transactions.length,
      },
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
    const action = String(body.action ?? "create_tx");

    if (action === "create_special_payment") {
      const title = String(body.title ?? "").trim();
      const vendorName = String(body.vendorName ?? "").trim();
      const amount = Math.round(Number(body.amount ?? 0));
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!title || !vendorName || !Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Judul pembayaran, vendor, dan nominal wajib diisi." },
          { status: 400 }
        );
      }

      const count = await prisma.specialPaymentRequest.count();
      const code = `DP-${formatYyyymmdd()}-${String(count + 1).padStart(3, "0")}`;

      const request = await prisma.specialPaymentRequest.create({
        data: {
          code,
          title,
          vendorName,
          amount,
          status: "MENUNGGU",
          notes,
          requestedBy: "Dian Pratiwi",
        },
      });

      await Promise.all([
        createNotification({
          role: "OWNER",
          title: `Pengajuan Pembayaran Khusus ${code}`,
          body: `${title} (${vendorName}) sebesar Rp ${amount.toLocaleString("id-ID")} menunggu persetujuan Owner.`,
          link: "/owner",
        }),
        logActivity({
          actorName: "Dian Pratiwi",
          actorRole: "ADMIN_KEUANGAN",
          module: "KEUANGAN",
          action: "Ajukan Pembayaran Khusus",
          targetCode: code,
          details: `${title} - ${vendorName} (Rp ${amount.toLocaleString("id-ID")})`,
        }),
      ]);

      return NextResponse.json({ specialPayment: request }, { status: 201 });
    }

    if (action === "create_bill") {
      const vendorName = String(body.vendorName ?? "").trim();
      const category = String(body.category ?? "OPERASIONAL").trim();
      const amount = Math.round(Number(body.amount ?? 0));
      const dueDateStr = String(body.dueDate ?? "");
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!vendorName || !dueDateStr || !Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Vendor, nominal, dan tanggal jatuh tempo wajib diisi." },
          { status: 400 }
        );
      }

      const dueDate = new Date(dueDateStr);
      const isOverdue = dueDate.getTime() < Date.now();
      const count = await prisma.bill.count();
      const billCode = generateBillCode(count + 1, dueDate);

      const bill = await prisma.bill.create({
        data: {
          billCode,
          vendorName,
          category,
          amount,
          dueDate,
          status: isOverdue ? BillStatus.JATUH_TEMPO : BillStatus.BELUM_BAYAR,
          notes,
        },
        include: {
          purchaseOrder: {
            select: { id: true, poCode: true, supplierName: true },
          },
        },
      });

      return NextResponse.json({ bill }, { status: 201 });
    }

    if (action === "pay_bill") {
      const billId = String(body.billId ?? "");
      const accountId = String(body.accountId ?? "");
      const requestedPayAmount =
        body.payAmount !== undefined ? Math.round(Number(body.payAmount)) : null;

      if (!billId || !accountId) {
        return NextResponse.json(
          { error: "Tagihan dan akun pembayaran wajib dipilih." },
          { status: 400 }
        );
      }

      const result = await prisma.$transaction(async (tx) => {
        const bill = await tx.bill.findUnique({
          where: { id: billId },
          include: { purchaseOrder: { select: { poCode: true } } },
        });
        if (!bill) throw new Error("Tagihan tidak ditemukan.");
        if (bill.status === BillStatus.LUNAS) {
          throw new Error("Tagihan ini sudah dibayar lunas.");
        }

        const remaining = Math.max(0, bill.amount - bill.paidAmount);
        const payAmount =
          requestedPayAmount !== null ? requestedPayAmount : remaining;

        if (!Number.isFinite(payAmount) || payAmount <= 0) {
          throw new Error("Nominal pembayaran harus lebih dari Rp 0.");
        }
        if (payAmount > remaining) {
          throw new Error(
            `Nominal pembayaran melebihi sisa tagihan (Rp ${remaining.toLocaleString("id-ID")}).`
          );
        }

        const acc = await tx.financeAccount.findUnique({
          where: { id: accountId },
        });
        if (!acc) throw new Error("Akun pembayaran tidak ditemukan.");
        if (acc.balance < payAmount) {
          throw new Error("Saldo akun tidak mencukupi untuk pembayaran tagihan.");
        }

        await tx.financeAccount.update({
          where: { id: accountId },
          data: { balance: { decrement: payAmount } },
        });

        const newPaidAmount = bill.paidAmount + payAmount;
        const isFullyPaid = newPaidAmount >= bill.amount;

        const updatedBill = await tx.bill.update({
          where: { id: billId },
          data: {
            paidAmount: newPaidAmount,
            status: isFullyPaid ? BillStatus.LUNAS : bill.status,
            paidAt: isFullyPaid ? new Date() : null,
          },
          include: {
            purchaseOrder: {
              select: { id: true, poCode: true, supplierName: true },
            },
          },
        });

        const txCount = await tx.financeTransaction.count();
        const txCode = generateTransactionCode(txCount + 1, new Date());
        const poRef = bill.purchaseOrder?.poCode
          ? ` / ${bill.purchaseOrder.poCode}`
          : "";

        const transaction = await tx.financeTransaction.create({
          data: {
            txCode,
            accountId,
            type: TransactionType.PENGELUARAN,
            category: bill.category,
            amount: payAmount,
            description: `${isFullyPaid ? "Pelunasan" : "Pembayaran sebagian"} tagihan ${bill.vendorName} (${bill.billCode}${poRef})`,
            referenceCode: bill.purchaseOrder?.poCode ?? bill.billCode,
            txDate: new Date(),
          },
        });

        return { bill: updatedBill, transaction, isFullyPaid };
      });

      return NextResponse.json(result);
    }

    // Default: create PEMASUKAN or PENGELUARAN
    const accountId = String(body.accountId ?? "");
    const typeRaw = String(body.type ?? "PENGELUARAN");
    const category = String(body.category ?? "OPERASIONAL").trim();
    const amount = Math.round(Number(body.amount ?? 0));
    const description = String(body.description ?? "").trim();
    const referenceCode = body.referenceCode
      ? String(body.referenceCode).trim()
      : null;
    const txDate = body.txDate ? new Date(String(body.txDate)) : new Date();

    if (
      !accountId ||
      !description ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      (typeRaw !== "PEMASUKAN" && typeRaw !== "PENGELUARAN")
    ) {
      return NextResponse.json(
        { error: "Akun, jenis transaksi, nominal, dan keterangan wajib diisi." },
        { status: 400 }
      );
    }

    const txType =
      typeRaw === "PEMASUKAN"
        ? TransactionType.PEMASUKAN
        : TransactionType.PENGELUARAN;

    const result = await prisma.$transaction(async (tx) => {
      const acc = await tx.financeAccount.findUnique({
        where: { id: accountId },
      });
      if (!acc) throw new Error("Akun keuangan tidak ditemukan.");
      if (txType === TransactionType.PENGELUARAN && acc.balance < amount) {
        throw new Error("Saldo akun tidak mencukupi untuk pengeluaran ini.");
      }

      await tx.financeAccount.update({
        where: { id: accountId },
        data: {
          balance:
            txType === TransactionType.PEMASUKAN
              ? { increment: amount }
              : { decrement: amount },
        },
      });

      const txCount = await tx.financeTransaction.count();
      const txCode = generateTransactionCode(txCount + 1, txDate);

      const created = await tx.financeTransaction.create({
        data: {
          txCode,
          accountId,
          type: txType,
          category,
          amount,
          description,
          referenceCode,
          txDate,
        },
        include: { account: true },
      });

      return created;
    });

    return NextResponse.json({ transaction: result }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : getDbErrorMessage(err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
