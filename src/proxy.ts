import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { ROLE_HOME } from "@/lib/labels";
import { authConfig } from "@/server/auth/config";

const { auth } = NextAuth(authConfig);

const ACCESS: Record<string, string[]> = {
  "/owner": ["OWNER"],
  "/gudang": ["OWNER", "ADMIN_GUDANG"],
  "/kasir": ["OWNER", "KASIR"],
};

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const user = req.auth?.user;

  if (pathname === "/login") {
    // ?berakhir=1: akun dinonaktifkan atau sesi tidak berlaku lagi. Jangan dilempar balik ke beranda.
    const expired = req.nextUrl.searchParams.has("berakhir");
    return user && !expired
      ? NextResponse.redirect(new URL(ROLE_HOME[user.role], req.url))
      : NextResponse.next();
  }
  
  if (pathname === "/") {
    return NextResponse.redirect(new URL(user ? ROLE_HOME[user.role] : "/login", req.url));
  }

  const area = Object.keys(ACCESS).find((p) => pathname === p || pathname.startsWith(p + "/"));
  if (!area) return NextResponse.next();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  if (!ACCESS[area].includes(user.role)) {
    return NextResponse.redirect(new URL(ROLE_HOME[user.role], req.url));
  }
  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};