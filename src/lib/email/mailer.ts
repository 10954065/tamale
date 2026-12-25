import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { isProduction, smtpConfig } from "@/lib/env";
import type { EmailContent } from "@/lib/email/templates";

export type EmailOutcome = "SENT" | "FAILED" | "NOT_CONFIGURED";

/** Keeps a slow or unreachable mail server from holding up a request. */
const SMTP_TIMEOUT_MS = 10_000;

let transporter: Transporter | null = null;

function getTransporter(config: NonNullable<ReturnType<typeof smtpConfig>>): Transporter {
  transporter ??= nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.user ? { user: config.user, pass: config.password } : undefined,
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
  });
  return transporter;
}

/**
 * Sends a transactional email. Email is optional: without SMTP settings nothing is
 * sent, and in development the message is printed to the server console instead so
 * flows such as password reset can be tested locally. Never throws.
 */
export async function sendEmail(to: string, content: EmailContent): Promise<EmailOutcome> {
  const config = smtpConfig();
  if (!config) {
    if (!isProduction) {
      console.info(`[email:development] To: ${to}\nSubject: ${content.subject}\n\n${content.text}\n`);
    }
    return "NOT_CONFIGURED";
  }

  try {
    await getTransporter(config).sendMail({
      from: config.from,
      to,
      subject: content.subject,
      text: content.text,
      html: content.html,
    });
    return "SENT";
  } catch (error) {
    // The recipient address is personal data: it is deliberately left out of the log.
    console.error("[email] delivery failed:", error instanceof Error ? error.message : "unknown error");
    return "FAILED";
  }
}
