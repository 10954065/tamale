import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { clientIpFromHeaders, hashIdentifier, hashIp } from "@/lib/request";
import { safeCallbackPath } from "@/lib/safe-redirect";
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
const SESSION_UPDATE_AGE_SECONDS = 30 * 60;
const LOGIN_WINDOW_SECONDS = 15 * 60;
/** Per address + account: stops guessing from one place quickly. */
const LOGIN_LIMIT_PER_IP_ACCOUNT = 8;
/** Per account from anywhere: high enough that a third party cannot easily lock a user out. */
const LOGIN_LIMIT_PER_ACCOUNT = 25;
/** Per address across accounts: slows credential stuffing. */
const LOGIN_LIMIT_PER_IP = 40;

async function enforceLoginLimits(
  email: string,
  ipHash: string | null,
): Promise<{ allowed: boolean; firstBreach: boolean }> {
  const accountKey = hashIdentifier(email);
  const checks = [rateLimit(`login:acct:${accountKey}`, LOGIN_LIMIT_PER_ACCOUNT, LOGIN_WINDOW_SECONDS)];
  if (ipHash) {
    checks.push(
      rateLimit(`login:ip:${ipHash}`, LOGIN_LIMIT_PER_IP, LOGIN_WINDOW_SECONDS),
      rateLimit(`login:ipacct:${ipHash}:${accountKey}`, LOGIN_LIMIT_PER_IP_ACCOUNT, LOGIN_WINDOW_SECONDS),
    );
  }
  const results = await Promise.all(checks);
  return {
    allowed: results.every((result) => result.allowed),
    // Audit once per window rather than on every blocked attempt.
    firstBreach: results.some((result) => result.count === result.limit + 1),
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Host trust comes from AUTH_URL / AUTH_TRUST_HOST / VERCEL (Auth.js defaults), never hard-coded.
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SECONDS, updateAge: SESSION_UPDATE_AGE_SECONDS },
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
        const ipHash = request?.headers ? hashIp(clientIpFromHeaders(request.headers)) : null;

        const limits = await enforceLoginLimits(email, ipHash);
        if (!limits.allowed) {
          if (limits.firstBreach) {
            await writeAudit({ action: "auth.login_rate_limited", entityType: "User", summary: "Sign-in rate limit reached", ipHash });
          }
          throw new RateLimitedSignin();
        }

        const user = await db.user.findUnique({ where: { email } });
        const usable = Boolean(user && user.isActive && !user.deletedAt);
        const valid = usable ? await verifyPassword(password, user!.passwordHash) : await verifyAgainstDummy(password);

        if (!user || !usable || !valid) {
          await writeAudit({
            action: "auth.login_failed",
            entityType: "User",
            entityId: user?.id ?? null,
            summary: user ? "Failed sign-in" : "Failed sign-in for an unknown account",
            ipHash,
          });
          return null;
        }

        await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
        await writeAudit({ actorId: user.id, action: "auth.login", entityType: "User", entityId: user.id, summary: "Signed in", ipHash });
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          sessionVersion: user.sessionVersion,
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) {
        token.uid = user.id;
        token.sv = user.sessionVersion ?? 1;
        // Lets the proxy send users on a temporary password to change it with a real
        // HTTP redirect. Setting a temporary password must also bump sessionVersion, so
        // the next sign-in issues a token carrying this flag.
        token.mcp = user.mustChangePassword === true;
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
    redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${safeCallbackPath(url, "/")}`;
      try {
        return new URL(url).origin === baseUrl ? url : baseUrl;
      } catch {
        return baseUrl;
      }
    },
  },
});
