import { NextRequest, NextResponse } from "next/server";
import { TransactionType } from "@prisma/client";
import { prisma, getDbErrorMessage } from "@/lib/db";
import { formatYyyymmdd } from "@/lib/utils";

export async function GET() {
  try {
    const accounts = await prisma.financeAccount.findMany({
      orderBy: [{ isActive: "desc" }, { balance: "desc" }],
      include: {
        _count: { select: { transactions: true } },
      },
    });

    const totalBalance = accounts
      .filter((a) => a.isActive)
      .reduce((sum, a) => sum + a.balance, 0);

    return NextResponse.json({
      accounts,
      totalBalance,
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
    const action = String(body.action ?? "create");

    if (action === "transfer") {
      const fromAccountId = String(body.fromAccountId ?? "");
      const toAccountId = String(body.toAccountId ?? "");
      const amount = Math.round(Number(body.amount ?? 0));
      const notes = String(body.notes ?? "").trim();

      if (!fromAccountId || !toAccountId || fromAccountId === toAccountId) {
        return NextResponse.json(
          { error: "Pilih dua akun kas atau bank yang berbeda." },
          { status: 400 }
        );
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Nominal transfer harus lebih dari Rp 0." },
          { status: 400 }
        );
      }

      const result = await prisma.$transaction(async (tx) => {
        const fromAcc = await tx.financeAccount.findUnique({
          where: { id: fromAccountId },
        });
        const toAcc = await tx.financeAccount.findUnique({
          where: { id: toAccountId },
        });

        if (!fromAcc || !toAcc) {
          throw new Error("Akun sumber atau tujuan tidak ditemukan.");
        }
        if (fromAcc.balance < amount) {
          throw new Error("Saldo akun sumber tidak mencukupi untuk transfer ini.");
        }

        const updatedFrom = await tx.financeAccount.update({
          where: { id: fromAccountId },
          data: { balance: { decrement: amount } },
        });
        const updatedTo = await tx.financeAccount.update({
          where: { id: toAccountId },
          data: { balance: { increment: amount } },
        });

        const txCount = await tx.financeTransaction.count();
        const txCode = `TRF-${formatYyyymmdd()}-${String(txCount + 1).padStart(3, "0")}`;

        const transaction = await tx.financeTransaction.create({
          data: {
            txCode,
            accountId: fromAccountId,
            type: TransactionType.TRANSFER,
            category: "TRANSFER",
            amount,
            description:
              notes || `Transfer dari ${fromAcc.name} ke ${toAcc.name}`,
            referenceCode: toAcc.code,
            txDate: new Date(),
          },
          include: { account: true },
        });

        return { updatedFrom, updatedTo, transaction };
      });

      return NextResponse.json(result, { status: 201 });
    }

    if (action === "opening_balance") {
      const accountId = String(body.accountId ?? "");
      const newBalance = Math.round(Number(body.balance ?? 0));
      const notes = String(body.notes ?? "Penyesuaian saldo awal").trim();

      if (!accountId || !Number.isFinite(newBalance) || newBalance < 0) {
        return NextResponse.json(
          { error: "Akun dan nilai saldo awal tidak valid." },
          { status: 400 }
        );
      }

      const result = await prisma.$transaction(async (tx) => {
        const existing = await tx.financeAccount.findUnique({
          where: { id: accountId },
        });
        if (!existing) {
          throw new Error("Akun keuangan tidak ditemukan.");
        }
        const delta = newBalance - existing.balance;
        const updated = await tx.financeAccount.update({
          where: { id: accountId },
          data: { balance: newBalance },
        });

        if (delta !== 0) {
          const txCount = await tx.financeTransaction.count();
          const txCode = `ADJ-${formatYyyymmdd()}-${String(txCount + 1).padStart(3, "0")}`;
          await tx.financeTransaction.create({
            data: {
              txCode,
              accountId,
              type: delta > 0 ? TransactionType.PEMASUKAN : TransactionType.PENGELUARAN,
              category: "SALDO_AWAL",
              amount: Math.abs(delta),
              description: notes,
              referenceCode: existing.code,
              txDate: new Date(),
            },
          });
        }
        return updated;
      });

      return NextResponse.json({ account: result });
    }

    // Default: create account
    const name = String(body.name ?? "").trim();
    const accountType = String(body.accountType ?? "BANK").toUpperCase();
    const bankName = body.bankName ? String(body.bankName).trim() : null;
    const accountNumber = body.accountNumber
      ? String(body.accountNumber).trim()
      : null;
    const balance = Math.max(0, Math.round(Number(body.balance ?? 0)));

    if (!name) {
      return NextResponse.json(
        { error: "Nama akun wajib diisi." },
        { status: 400 }
      );
    }

    const count = await prisma.financeAccount.count();
    const prefix =
      accountType === "KAS" ? "KAS" : accountType === "EWALLET" ? "EW" : "BNK";
    const code = `ACC-${prefix}-${String(count + 1).padStart(2, "0")}`;

    const account = await prisma.financeAccount.create({
      data: {
        code,
        name,
        accountType,
        bankName,
        accountNumber,
        balance,
      },
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : getDbErrorMessage(err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
