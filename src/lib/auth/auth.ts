import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { hashIp } from "@/lib/request";
import { verifyAgainstDummy, verifyPassword } from "@/lib/auth/password";

/** Raised when too many sign-in attempts are made; surfaced to the login form. */
class RateLimitedSignin extends CredentialsSignin {
  code = "rate_limited";
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12;
const LOGIN_WINDOW_SECONDS = 15 * 60;
const LOGIN_LIMIT_PER_ACCOUNT = 8;
const LOGIN_LIMIT_PER_IP = 40;

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SECONDS, updateAge: 30 * 60 },
  pages: { signIn: "/portal/login", error: "/portal/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials, request) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        const forwarded = request?.headers?.get("x-forwarded-for");
        const ip = forwarded?.split(",")[0]?.trim() ?? "unknown";
        const [byIp, byAccount] = await Promise.all([
          rateLimit(`login:ip:${hashIp(ip)}`, LOGIN_LIMIT_PER_IP, LOGIN_WINDOW_SECONDS),
          rateLimit(`login:account:${email}`, LOGIN_LIMIT_PER_ACCOUNT, LOGIN_WINDOW_SECONDS),
        ]);
        if (!byIp.allowed || !byAccount.allowed) throw new RateLimitedSignin();

        const user = await db.user.findUnique({ where: { email } });
        if (!user || !user.isActive || user.deletedAt) {
          await verifyAgainstDummy(password);
          return null;
        }
        const valid = await verifyPassword(password, user.passwordHash);
        if (!valid) return null;

        await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
        return { id: user.id, email: user.email, name: user.name, sessionVersion: user.sessionVersion };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) {
        token.uid = user.id;
        token.sv = user.sessionVersion ?? 1;
      }
      return token;
    },
    session({ session, token }) {
      if (typeof token.uid === "string") {
        session.user.id = token.uid;
        session.user.sessionVersion = typeof token.sv === "number" ? token.sv : 1;
      }
      return session;
    },
  },
});
