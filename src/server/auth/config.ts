import type { NextAuthConfig } from "next-auth";

type RoleName = "OWNER" | "ADMIN_GUDANG" | "KASIR";

export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as RoleName;
      return session;
    },
  },
} satisfies NextAuthConfig;