import { NextRequest, NextResponse } from "next/server";
import type { OrderStatus, SalesChannel } from "@prisma/client";
import { prisma, getDbErrorMessage } from "@/lib/db";
import { generateOrderCode } from "@/lib/utils";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const tab = searchParams.get("tab") ?? "semua";
    const channel = searchParams.get("channel") ?? "ALL";
    const status = searchParams.get("status") ?? "ALL";
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();

    const [orders, products] = await Promise.all([
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          items: {
            include: { product: { select: { sku: true, name: true, category: true } } },
          },
          stpLini2Orders: {
            include: {
              stpL2: { select: { id: true, stpCode: true, batch: true, status: true } },
            },
          },
          packingTask: true,
        },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        include: { variants: true },
      }),
    ]);

    const historyStatuses = new Set(["DIKIRIM", "SELESAI", "DIBATALKAN"]);

    const filtered = orders.filter((o) => {
      if (tab === "aktif" && historyStatuses.has(o.status)) return false;
      if (tab === "riwayat" && !historyStatuses.has(o.status)) return false;
      if (tab === "menunggu_stp" && o.status !== "BARU" && o.status !== "MENUNGGU_STP")
        return false;
      if (channel !== "ALL" && o.channel !== channel) return false;
      if (status !== "ALL" && o.status !== status) return false;
      if (q) {
        const hay = [
          o.orderCode,
          o.marketplaceOrderNo ?? "",
          o.customerName,
          o.customerPhone ?? "",
          o.courier ?? "",
          o.trackingNumber ?? "",
          ...o.items.map((i) => `${i.productName} ${i.variantSku ?? ""}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const counts = {
      semua: orders.length,
      aktif: orders.filter((o) => !historyStatuses.has(o.status)).length,
      menunggu_stp: orders.filter(
        (o) => o.status === "BARU" || o.status === "MENUNGGU_STP"
      ).length,
      riwayat: orders.filter((o) => historyStatuses.has(o.status)).length,
    };

    return NextResponse.json({
      orders: filtered,
      counts,
      products,
    });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}

interface CreateOrderBody {
  channel: SalesChannel;
  marketplaceOrderNo?: string;
  storeName?: string;
  customerName: string;
  customerPhone?: string;
  shippingAddress?: string;
  courier?: string;
  notes?: string;
  isCustom?: boolean;
  customResiSeparate?: boolean;
  targetShipDate?: string;
  items: Array<{
    productId: string;
    variantSku?: string;
    qty: number;
    customNotes?: string;
  }>;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateOrderBody;

    if (!body.customerName?.trim()) {
      return NextResponse.json(
        { error: "Nama pelanggan wajib diisi." },
        { status: 400 }
      );
    }
    if (!body.items || body.items.length === 0) {
      return NextResponse.json(
        { error: "Minimal satu produk harus ditambahkan ke pesanan." },
        { status: 400 }
      );
    }

    const productIds = body.items.map((i) => i.productId);
    const dbProducts = await prisma.product.findMany({
      where: { id: { in: productIds } },
      include: { variants: true },
    });
    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    let totalAmount = 0;
    const itemCreates = body.items.map((item) => {
      const prod = productMap.get(item.productId);
      if (!prod) {
        throw new Error(`Produk tidak ditemukan: ${item.productId}`);
      }
      const variant = item.variantSku
        ? prod.variants.find((v) => v.sku === item.variantSku)
        : undefined;
      const unitPrice = prod.sellingPrice + (variant?.priceDelta ?? 0);
      const qty = Math.max(1, Number(item.qty) || 1);
      const subtotal = unitPrice * qty;
      totalAmount += subtotal;

      return {
        productId: prod.id,
        variantSku: variant?.sku ?? prod.sku,
        productName: variant ? `${prod.name} - ${variant.name}` : prod.name,
        qty,
        unitPrice,
        subtotal,
        customNotes: item.customNotes?.trim() || null,
      };
    });

    const today = new Date();
    const startOfDay = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );
    const todayCount = await prisma.order.count({
      where: { createdAt: { gte: startOfDay } },
    });

    let seq = todayCount + 1;
    let orderCode = generateOrderCode(seq, today);
    while (await prisma.order.findUnique({ where: { orderCode } })) {
      seq += 1;
      orderCode = generateOrderCode(seq, today);
    }

    const created = await prisma.order.create({
      data: {
        orderCode,
        marketplaceOrderNo: body.marketplaceOrderNo?.trim() || null,
        channel: body.channel || "WHATSAPP",
        storeName: body.storeName?.trim() || "Interiyours Official",
        customerName: body.customerName.trim(),
        customerPhone: body.customerPhone?.trim() || null,
        shippingAddress: body.shippingAddress?.trim() || null,
        courier: body.courier?.trim() || "SPX Express",
        totalAmount,
        status: "MENUNGGU_STP",
        isCustom: Boolean(body.isCustom),
        customResiSeparate: Boolean(body.isCustom && body.customResiSeparate),
        notes: body.notes?.trim() || null,
        targetShipDate: body.targetShipDate ? new Date(body.targetShipDate) : null,
        items: { create: itemCreates },
      },
      include: {
        items: true,
      },
    });

    return NextResponse.json({ order: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      id: string;
      status?: OrderStatus;
      courier?: string;
      trackingNumber?: string;
      notes?: string;
      isCustom?: boolean;
      customResiSeparate?: boolean;
    };

    if (!body.id) {
      return NextResponse.json(
        { error: "ID pesanan wajib disertakan." },
        { status: 400 }
      );
    }

    const updated = await prisma.order.update({
      where: { id: body.id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.courier !== undefined ? { courier: body.courier } : {}),
        ...(body.trackingNumber !== undefined
          ? { trackingNumber: body.trackingNumber }
          : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
        ...(body.isCustom !== undefined ? { isCustom: Boolean(body.isCustom) } : {}),
        ...(body.customResiSeparate !== undefined
          ? { customResiSeparate: Boolean(body.customResiSeparate) }
          : {}),
      },
      include: { items: true, packingTask: true },
    });

    return NextResponse.json({ order: updated });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}
