import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    sessionVersion?: number;
    mustChangePassword?: boolean;
  }

  interface Session {
    user: {
      id: string;
      sessionVersion?: number;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    sv?: number;
    /** Signed in with a temporary password that must be changed first (read by src/proxy.ts). */
    mcp?: boolean;
  }
}
