import type { DefaultSession } from "next-auth";

type RoleName = "OWNER" | "ADMIN_GUDANG" | "KASIR";

declare module "next-auth" {
  interface User {
    role: RoleName;
  }
  interface Session {
    user: { id: string; role: RoleName } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: RoleName;
  }
}