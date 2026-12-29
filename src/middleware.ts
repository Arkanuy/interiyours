import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "interiyours_session";

interface EdgeSessionUser {
  id: string;
  email: string;
  name: string;
  role: string;
  avatarInitials?: string;
}

function decodeEdgeSession(raw: string | undefined): EdgeSessionUser | null {
  if (!raw) return null;
  try {
    const normalized = raw.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "="
    );
    const json = atob(padded);
    const parsed = JSON.parse(json) as Partial<EdgeSessionUser>;
    if (parsed && parsed.email && parsed.role) {
      return {
        id: parsed.id ?? "demo",
        email: parsed.email,
        name: parsed.name ?? "User",
        role: parsed.role,
        avatarInitials: parsed.avatarInitials,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function getRoleHomePathEdge(role: string): string {
  switch (role) {
    case "ADMIN_OPERASIONAL":
      return "/operasional";
    case "ADMIN_KEUANGAN":
      return "/keuangan";
    case "KOORDINATOR_LINI_1":
      return "/lini-1";
    case "KOORDINATOR_LINI_2":
      return "/lini-2";
    case "PACKING":
      return "/packing";
    case "OWNER":
      return "/owner";
    default:
      return "/login";
  }
}

function isRoleAllowedOnPage(role: string, pathname: string): boolean {
  if (pathname.startsWith("/operasional/laporan")) {
    return (
      role === "ADMIN_OPERASIONAL" ||
      role === "ADMIN_KEUANGAN" ||
      role === "OWNER"
    );
  }
  if (pathname.startsWith("/operasional")) {
    return role === "ADMIN_OPERASIONAL" || role === "OWNER";
  }
  if (pathname.startsWith("/keuangan")) {
    return role === "ADMIN_KEUANGAN" || role === "OWNER";
  }
  if (pathname.startsWith("/lini-1")) {
    return role === "KOORDINATOR_LINI_1" || role === "OWNER";
  }
  if (pathname.startsWith("/lini-2")) {
    return role === "KOORDINATOR_LINI_2" || role === "OWNER";
  }
  if (pathname.startsWith("/packing")) {
    return role === "PACKING" || role === "OWNER";
  }
  if (pathname.startsWith("/owner")) {
    return role === "OWNER";
  }
  return true;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow public pages, public APIs, static assets, and Next internals
  if (
    pathname === "/" ||
    pathname === "/login" ||
    pathname.startsWith("/custom") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/custom") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/3d-assets") ||
    pathname === "/icon.svg" ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const rawCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = decodeEdgeSession(rawCookie);

  // Protect all non-public /api/* routes with HTTP 401
  if (pathname.startsWith("/api/")) {
    if (!session) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan. Silakan masuk terlebih dahulu." },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // Protect all workspace pages
  const isProtectedPage =
    pathname.startsWith("/operasional") ||
    pathname.startsWith("/keuangan") ||
    pathname.startsWith("/lini-1") ||
    pathname.startsWith("/lini-2") ||
    pathname.startsWith("/packing") ||
    pathname.startsWith("/owner");

  if (isProtectedPage) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (!isRoleAllowedOnPage(session.role, pathname)) {
      return NextResponse.redirect(
        new URL(getRoleHomePathEdge(session.role), request.url)
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|3d-assets/).*)",
  ],
};
