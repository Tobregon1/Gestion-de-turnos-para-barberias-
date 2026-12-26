import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";
import { getDatabaseUrl } from "@/lib/env";

const PUBLIC_PAGE_PREFIXES = ["/reservar", "/login"];
const PUBLIC_API_PREFIXES = [
  "/api/public",
  "/api/health",
  "/api/auth",
  "/api/webhooks",
];

const BARBER_ALLOWED_PAGE_PREFIXES = ["/agenda", "/clientes"];
const ADMIN_ONLY_API_PREFIXES = [
  "/api/cash-movements",
  "/api/commissions",
  "/api/settings",
  "/api/staff",
  "/api/blocks",
];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isPublicPath(pathname: string): boolean {
  if (
    pathname === "/manifest.webmanifest" ||
    pathname.startsWith("/icon") ||
    pathname.startsWith("/apple-icon")
  ) {
    return true;
  }
  return (
    matchesPrefix(pathname, PUBLIC_PAGE_PREFIXES) ||
    matchesPrefix(pathname, PUBLIC_API_PREFIXES)
  );
}

export async function middleware(request: NextRequest) {
  const hasDatabase = Boolean(getDatabaseUrl());
  if (!hasDatabase) {
    return NextResponse.next();
  }

  const pathname = request.nextUrl.pathname;
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "No autenticado. Iniciá sesión para continuar." },
        { status: 401 }
      );
    }

    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  // Restricción de rol: los barberos solo acceden a Agenda y Clientes
  if (session.role === "barber") {
    if (pathname.startsWith("/api/")) {
      if (matchesPrefix(pathname, ADMIN_ONLY_API_PREFIXES)) {
        return NextResponse.json(
          { error: "Esta sección es exclusiva del administrador." },
          { status: 403 }
        );
      }
      return NextResponse.next();
    }

    if (!matchesPrefix(pathname, BARBER_ALLOWED_PAGE_PREFIXES)) {
      const url = request.nextUrl.clone();
      url.pathname = "/agenda";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
