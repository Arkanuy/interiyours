import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import prisma from "@/lib/db";
import {
  DEMO_ACCOUNTS,
  SESSION_COOKIE_NAME,
  encodeSessionCookie,
  getRoleHomePath,
  type SessionUser,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      role?: Role;
    };

    let sessionUser: SessionUser | null = null;

    // 1-click demo role login
    if (body.role) {
      const demo = DEMO_ACCOUNTS.find((a) => a.role === body.role);
      if (!demo) {
        return NextResponse.json(
          { error: "Peran demo tidak ditemukan." },
          { status: 400 }
        );
      }

      try {
        const dbUser = await prisma.user.findUnique({
          where: { email: demo.email },
        });
        if (dbUser) {
          if (!dbUser.isActive) {
            return NextResponse.json(
              { error: "Akun dinonaktifkan oleh Owner." },
              { status: 403 }
            );
          }
          sessionUser = {
            id: dbUser.id,
            email: dbUser.email,
            name: dbUser.name,
            role: dbUser.role,
            avatarInitials: dbUser.avatarInitials,
          };
        }
      } catch {
        // Fallback to demo user metadata when DB is offline
      }

      if (!sessionUser) {
        sessionUser = {
          id: `demo-${demo.role.toLowerCase()}`,
          email: demo.email,
          name: demo.name,
          role: demo.role,
          avatarInitials: demo.avatarInitials,
        };
      }
    } else if (body.email) {
      const email = body.email.trim().toLowerCase();
      const password = body.password ?? "";

      try {
        const dbUser = await prisma.user.findUnique({
          where: { email },
        });
        if (dbUser && (dbUser.passwordHash === password || password === "demo123")) {
          if (!dbUser.isActive) {
            return NextResponse.json(
              { error: "Akun dinonaktifkan oleh Owner." },
              { status: 403 }
            );
          }
          sessionUser = {
            id: dbUser.id,
            email: dbUser.email,
            name: dbUser.name,
            role: dbUser.role,
            avatarInitials: dbUser.avatarInitials,
          };
        }
      } catch {
        // Fallback to demo list if DB is unavailable
        const demo = DEMO_ACCOUNTS.find((a) => a.email === email);
        if (demo && password === "demo123") {
          sessionUser = {
            id: `demo-${demo.role.toLowerCase()}`,
            email: demo.email,
            name: demo.name,
            role: demo.role,
            avatarInitials: demo.avatarInitials,
          };
        }
      }

      if (!sessionUser) {
        return NextResponse.json(
          { error: "Email atau kata sandi tidak sesuai. Gunakan demo123 untuk akun demo." },
          { status: 401 }
        );
      }
    } else {
      return NextResponse.json(
        { error: "Masukkan email dan kata sandi atau pilih peran demo." },
        { status: 400 }
      );
    }

    const token = encodeSessionCookie(sessionUser);
    const redirectTo = getRoleHomePath(sessionUser.role);

    const response = NextResponse.json({
      user: sessionUser,
      redirectTo,
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal memproses login.",
      },
      { status: 500 }
    );
  }
}
