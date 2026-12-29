import { NextRequest, NextResponse } from "next/server";
import { prisma, getDbErrorMessage } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") ?? "ALL";
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();

    const [products, materials] = await Promise.all([
      prisma.product.findMany({
        orderBy: [{ category: "asc" }, { sku: "asc" }],
        include: {
          variants: { orderBy: { sku: "asc" } },
          bomItems: {
            orderBy: { stage: "asc" },
            include: { material: true },
          },
          _count: { select: { orderItems: true } },
        },
      }),
      prisma.material.findMany({
        orderBy: [{ category: "asc" }, { sku: "asc" }],
      }),
    ]);

    const filtered = products.filter((p) => {
      if (category !== "ALL" && p.category !== category) return false;
      if (q) {
        const hay = `${p.sku} ${p.name} ${p.type} ${p.size ?? ""} ${p.color ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const categories = Array.from(new Set(products.map((p) => p.category)));

    return NextResponse.json({
      products: filtered,
      categories,
      materials,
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
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? "create_product");

    if (action === "add_variant") {
      const productId = String(body.productId ?? "");
      const sku = String(body.sku ?? "").trim().toUpperCase();
      const name = String(body.name ?? "").trim();
      if (!productId || !sku || !name) {
        return NextResponse.json(
          { error: "Produk, SKU varian, dan nama varian wajib diisi." },
          { status: 400 }
        );
      }

      const variant = await prisma.productVariant.create({
        data: {
          productId,
          sku,
          name,
          color: body.color ? String(body.color).trim() : null,
          size: body.size ? String(body.size).trim() : null,
          priceDelta: Number(body.priceDelta) || 0,
          stockReady: Number(body.stockReady) || 0,
        },
      });
      return NextResponse.json({ variant }, { status: 201 });
    }

    if (action === "add_bom") {
      const productId = String(body.productId ?? "");
      const materialId = String(body.materialId ?? "");
      const componentSku = String(body.componentSku ?? "").trim().toUpperCase();
      const componentName = String(body.componentName ?? "").trim();
      if (!productId || !materialId || !componentSku || !componentName) {
        return NextResponse.json(
          { error: "Produk, bahan, kode komponen, dan nama komponen wajib diisi." },
          { status: 400 }
        );
      }

      const bomItem = await prisma.bomItem.create({
        data: {
          productId,
          materialId,
          componentSku,
          componentName,
          pointsRequired: Number(body.pointsRequired) || 1,
          qtyPerUnit: Number(body.qtyPerUnit) || 1,
          stage: Number(body.stage) || 1,
          wagePerPcs: Number(body.wagePerPcs) || 0,
          minutesPerPcs: Number(body.minutesPerPcs) || 5,
        },
        include: { material: true },
      });
      return NextResponse.json({ bomItem }, { status: 201 });
    }

    // Default: create_product
    const sku = String(body.sku ?? "").trim().toUpperCase();
    const name = String(body.name ?? "").trim();
    const category = String(body.category ?? "Jam Dinding").trim();
    const type = String(body.type ?? "SV").trim();
    if (!sku || !name) {
      return NextResponse.json(
        { error: "SKU dan nama produk wajib diisi." },
        { status: 400 }
      );
    }

    const product = await prisma.product.create({
      data: {
        sku,
        name,
        category,
        type,
        size: body.size ? String(body.size).trim() : null,
        color: body.color ? String(body.color).trim() : null,
        sellingPrice: Math.max(0, Number(body.sellingPrice) || 0),
        hppEstimate: Math.max(0, Number(body.hppEstimate) || 0),
        stockReady: Math.max(0, Number(body.stockReady) || 0),
        minStock: Math.max(1, Number(body.minStock) || 5),
      },
      include: {
        variants: true,
        bomItems: { include: { material: true } },
        _count: { select: { orderItems: true } },
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? "update_product");

    if (action === "delete_bom") {
      const bomId = String(body.bomId ?? "");
      if (!bomId) {
        return NextResponse.json({ error: "bomId wajib diisi." }, { status: 400 });
      }
      await prisma.bomItem.delete({ where: { id: bomId } });
      return NextResponse.json({ deleted: bomId });
    }

    if (action === "update_variant") {
      const variantId = String(body.variantId ?? "");
      if (!variantId) {
        return NextResponse.json({ error: "variantId wajib diisi." }, { status: 400 });
      }
      const updated = await prisma.productVariant.update({
        where: { id: variantId },
        data: {
          ...(body.stockReady !== undefined ? { stockReady: Number(body.stockReady) } : {}),
          ...(body.priceDelta !== undefined ? { priceDelta: Number(body.priceDelta) } : {}),
          ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        },
      });
      return NextResponse.json({ variant: updated });
    }

    const id = String(body.id ?? "");
    if (!id) {
      return NextResponse.json({ error: "ID produk wajib diisi." }, { status: 400 });
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(body.name ? { name: String(body.name).trim() } : {}),
        ...(body.sellingPrice !== undefined
          ? { sellingPrice: Number(body.sellingPrice) }
          : {}),
        ...(body.hppEstimate !== undefined
          ? { hppEstimate: Number(body.hppEstimate) }
          : {}),
        ...(body.stockReady !== undefined
          ? { stockReady: Number(body.stockReady) }
          : {}),
        ...(body.minStock !== undefined ? { minStock: Number(body.minStock) } : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      },
      include: {
        variants: true,
        bomItems: { include: { material: true } },
        _count: { select: { orderItems: true } },
      },
    });

    return NextResponse.json({ product: updated });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}
