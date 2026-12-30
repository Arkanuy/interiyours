import { NextRequest, NextResponse } from "next/server";
import { prisma, getDbErrorMessage } from "@/lib/db";
import { generateOrderCode } from "@/lib/utils";
import { createNotification, logActivity } from "@/lib/activity";

const STUDIO_CATALOG = [
  {
    productType: "JAM_EFRA",
    skuMatch: "EFRA-ABS-1",
    name: "Jam Dinding Kayu EFRA Oak",
    subtitle: "Diameter 29 cm · Kayu solid & mesin jam senyap",
    baseImage: "/3d-assets/3D_Jam_Dinding_EFRA_Oak.png",
    basePrice: 185000,
    customFee: 25000,
  },
  {
    productType: "CERMIN_ARC",
    skuMatch: "CC-B-40-HT",
    name: "Cermin Dinding Arc Endless Blue",
    subtitle: "Bingkai lengkung artisan · Kaca cermin 5 mm jernih",
    baseImage: "/3d-assets/3D_Cermin_Arc_EndlessBlue.png",
    basePrice: 285000,
    customFee: 35000,
  },
  {
    productType: "KURSI_JATI",
    skuMatch: "KY-1",
    name: "Aksen Kayu & Kursi Villa Jati",
    subtitle: "Finishing natural halus · Cocok untuk ruang tamu & kafe",
    baseImage: "/3d-assets/3D_Kursi_Villa_Jati.png",
    basePrice: 450000,
    customFee: 50000,
  },
];

export async function GET() {
  try {
    const savedDesigns = await prisma.savedDesign.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    return NextResponse.json({
      catalog: STUDIO_CATALOG,
      savedDesigns,
    });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action: "save_design" | "submit_order" | "submit_b2b";
      customerName: string;
      customerPhone?: string;
      shippingAddress?: string;
      productType: string;
      productName?: string;
      baseImage?: string;
      basePrice?: number;
      stickersJson?: string;
      customText?: string;
      qty?: number;
      notes?: string;
    };

    if (!body.customerName?.trim()) {
      return NextResponse.json(
        { error: "Mohon isi nama Anda terlebih dahulu." },
        { status: 400 }
      );
    }

    const fallbackItem =
      STUDIO_CATALOG.find((c) => c.productType === body.productType) ??
      STUDIO_CATALOG[0];

    const item = {
      productType: body.productType || fallbackItem.productType,
      skuMatch: fallbackItem.skuMatch,
      name: body.productName?.trim() || fallbackItem.name,
      baseImage:
        body.baseImage?.startsWith("/") ? body.baseImage : fallbackItem.baseImage,
      basePrice:
        typeof body.basePrice === "number" && body.basePrice > 0
          ? Math.round(body.basePrice)
          : fallbackItem.basePrice,
      customFee: fallbackItem.customFee,
    };

    const qty = Math.max(1, Number(body.qty) || 1);
    const hasCustom = Boolean(
      body.customText?.trim() || (body.stickersJson && body.stickersJson !== "[]")
    );
    const unitPrice = item.basePrice + (hasCustom ? item.customFee : 0);
    const totalPrice = unitPrice * qty;

    if (body.action === "save_design") {
      const saved = await prisma.savedDesign.create({
        data: {
          customerName: body.customerName.trim(),
          customerPhone: body.customerPhone?.trim() || null,
          productType: item.productType,
          productName: item.name,
          baseImage: item.baseImage,
          stickersJson: body.stickersJson ?? "[]",
          customText: body.customText?.trim() || null,
          totalPrice: unitPrice,
          notes: body.notes?.trim() || null,
        },
      });
      return NextResponse.json({ design: saved }, { status: 201 });
    }

    // submit_order or submit_b2b -> create SavedDesign + real Order (isCustom: true) + InboxMessage + Notification
    const dbProduct =
      (await prisma.product.findUnique({ where: { sku: item.skuMatch } })) ??
      (await prisma.product.findFirst({ where: { isActive: true } }));

    if (!dbProduct) {
      return NextResponse.json(
        { error: "Katalog produk belum tersedia." },
        { status: 500 }
      );
    }

    const isB2b = body.action === "submit_b2b";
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

    const customDetail = [
      isB2b ? `[GROSIR B2B · ${qty} pcs]` : "[STUDIO KUSTOM 3D]",
      `Produk: ${item.name}`,
      body.customText?.trim() ? `Tulisan: "${body.customText.trim()}"` : null,
      body.notes?.trim() ? `Catatan: ${body.notes.trim()}` : null,
    ]
      .filter(Boolean)
      .join(" | ");

    const result = await prisma.$transaction(async (tx) => {
      const saved = await tx.savedDesign.create({
        data: {
          customerName: body.customerName.trim(),
          customerPhone: body.customerPhone?.trim() || null,
          productType: item.productType,
          productName: item.name,
          baseImage: item.baseImage,
          stickersJson: body.stickersJson ?? "[]",
          customText: body.customText?.trim() || null,
          totalPrice,
          notes: customDetail,
        },
      });

      const order = await tx.order.create({
        data: {
          orderCode,
          channel: "WHATSAPP",
          storeName: isB2b ? "Interiyours B2B Studio" : "Interiyours Custom 3D",
          customerName: body.customerName.trim(),
          customerPhone: body.customerPhone?.trim() || null,
          shippingAddress: body.shippingAddress?.trim() || null,
          courier: qty >= 10 ? "JNE Cargo" : "SPX Express",
          totalAmount: totalPrice,
          status: "BARU",
          isCustom: true,
          customResiSeparate: true,
          notes: customDetail,
          items: {
            create: [
              {
                productId: dbProduct.id,
                variantSku: dbProduct.sku,
                productName: `${item.name} (Kustom)`,
                qty,
                unitPrice,
                subtotal: totalPrice,
                customNotes: customDetail,
              },
            ],
          },
        },
      });

      await tx.inboxMessage.create({
        data: {
          orderId: order.id,
          channel: "WHATSAPP",
          customerName: body.customerName.trim(),
          sender: "CUSTOMER",
          body: customDetail,
          isCustomRequest: true,
        },
      });

      return { saved, order };
    });

    await createNotification({
      role: "ADMIN_OPERASIONAL",
      title: isB2b ? "Permintaan Grosir B2B Baru" : "Pesanan Desain Kustom 3D Baru",
      body: `${body.customerName.trim()} memesan ${qty} pcs ${item.name} (${result.order.orderCode}).`,
      link: "/operasional/orderan",
    });

    await logActivity({
      actorName: body.customerName.trim(),
      actorRole: "CUSTOMER",
      module: "CUSTOM",
      action: isB2b ? "AJUKAN_GROSIR_B2B" : "PESAN_KUSTOM_3D",
      targetCode: result.order.orderCode,
      details: customDetail,
    });

    return NextResponse.json(
      {
        orderCode: result.order.orderCode,
        design: result.saved,
        totalPrice,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}
