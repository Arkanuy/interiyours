import { NextRequest, NextResponse } from "next/server";
import type { SalesChannel } from "@prisma/client";
import { prisma, getDbErrorMessage } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const channel = searchParams.get("channel") ?? "ALL";
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();

    const messages = await prisma.inboxMessage.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        order: {
          select: {
            id: true,
            orderCode: true,
            status: true,
            isCustom: true,
            customResiSeparate: true,
          },
        },
      },
    });

    // Group into threads by orderId or (customerName + channel)
    const threadMap = new Map<
      string,
      {
        threadKey: string;
        orderId: string | null;
        orderCode: string | null;
        orderStatus: string | null;
        customerName: string;
        channel: SalesChannel;
        isCustomRequest: boolean;
        lastMessageAt: Date;
        messages: typeof messages;
      }
    >();

    for (const msg of messages) {
      const key = msg.orderId ?? `${msg.channel}:${msg.customerName.toLowerCase()}`;
      const existing = threadMap.get(key);
      if (!existing) {
        threadMap.set(key, {
          threadKey: key,
          orderId: msg.orderId,
          orderCode: msg.order?.orderCode ?? null,
          orderStatus: msg.order?.status ?? null,
          customerName: msg.customerName,
          channel: msg.channel,
          isCustomRequest: msg.isCustomRequest || Boolean(msg.order?.isCustom),
          lastMessageAt: msg.createdAt,
          messages: [msg],
        });
      } else {
        existing.messages.push(msg);
        if (msg.isCustomRequest) existing.isCustomRequest = true;
        if (msg.createdAt > existing.lastMessageAt) {
          existing.lastMessageAt = msg.createdAt;
        }
      }
    }

    const threads = Array.from(threadMap.values())
      .sort((a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime())
      .filter((t) => {
        if (channel !== "ALL" && t.channel !== channel) return false;
        if (q) {
          const hay = [
            t.customerName,
            t.orderCode ?? "",
            ...t.messages.map((m) => m.body),
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    return NextResponse.json({ threads });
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
      orderId?: string | null;
      channel: SalesChannel;
      customerName: string;
      sender?: "ADMIN" | "CUSTOMER";
      body: string;
      isCustomRequest?: boolean;
    };

    if (!body.customerName?.trim() || !body.body?.trim()) {
      return NextResponse.json(
        { error: "Nama pelanggan dan isi pesan wajib diisi." },
        { status: 400 }
      );
    }

    const created = await prisma.inboxMessage.create({
      data: {
        orderId: body.orderId || null,
        channel: body.channel || "WHATSAPP",
        customerName: body.customerName.trim(),
        sender: body.sender === "CUSTOMER" ? "CUSTOMER" : "ADMIN",
        body: body.body.trim(),
        isCustomRequest: Boolean(body.isCustomRequest),
      },
      include: {
        order: {
          select: { id: true, orderCode: true, status: true },
        },
      },
    });

    return NextResponse.json({ message: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}
