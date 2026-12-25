/**
 * Transactional email content. Pure functions: every value placed in HTML is
 * escaped, and action links must be absolute http(s) URLs built by the server.
 */

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

interface EmailAction {
  label: string;
  url: string;
}

interface EmailBody {
  heading: string;
  paragraphs: string[];
  action?: EmailAction;
  /** Small print under the action, e.g. expiry or "ignore this if…". */
  note?: string;
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}

function assertHttpUrl(url: string): string {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Email links must use http or https.");
  }
  return parsed.toString();
}

function renderText(siteName: string, body: EmailBody): string {
  const lines = [body.heading, "", ...body.paragraphs.flatMap((paragraph) => [paragraph, ""])];
  if (body.action) lines.push(`${body.action.label}: ${body.action.url}`, "");
  if (body.note) lines.push(body.note, "");
  lines.push(`— ${siteName}`);
  return lines.join("\n");
}

function renderHtml(siteName: string, body: EmailBody): string {
  const paragraphs = body.paragraphs
    .map((paragraph) => `<p style="margin:0 0 16px;line-height:1.55">${escapeHtml(paragraph)}</p>`)
    .join("");
  const action = body.action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(body.action.url)}" style="display:inline-block;background:#174C3C;color:#F7F3EA;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:6px">${escapeHtml(body.action.label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;color:#5e6661;word-break:break-all">If the button does not work, copy this link into your browser:<br>${escapeHtml(body.action.url)}</p>`
    : "";
  const note = body.note ? `<p style="margin:0;font-size:13px;color:#5e6661">${escapeHtml(body.note)}</p>` : "";
  return `<!doctype html>
<html lang="en"><body style="margin:0;background:#F7F3EA;font-family:Arial,Helvetica,sans-serif;color:#202522">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F3EA;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #E9DCC3">
<tr><td style="background:#103629;color:#C69A45;padding:18px 24px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:13px">${escapeHtml(siteName)}</td></tr>
<tr><td style="height:4px;background:#C69A45"></td></tr>
<tr><td style="padding:28px 24px 24px">
<h1 style="margin:0 0 16px;font-size:22px;color:#103629">${escapeHtml(body.heading)}</h1>
${paragraphs}${action}${note}
</td></tr>
</table>
<p style="margin:16px 0 0;font-size:12px;color:#5e6661">This is an automated message from ${escapeHtml(siteName)}. Please do not reply.</p>
</td></tr></table>
</body></html>`;
}

function renderEmail(siteName: string, subject: string, body: EmailBody): EmailContent {
  const safeBody = body.action ? { ...body, action: { ...body.action, url: assertHttpUrl(body.action.url) } } : body;
  return { subject, text: renderText(siteName, safeBody), html: renderHtml(siteName, safeBody) };
}

export function passwordResetEmail(input: { siteName: string; name: string; url: string; minutes: number }): EmailContent {
  return renderEmail(input.siteName, "Reset your password", {
    heading: "Reset your password",
    paragraphs: [
      `Hello ${input.name},`,
      "We received a request to reset the password for your tournament account. Use the button below to choose a new password.",
    ],
    action: { label: "Choose a new password", url: input.url },
    note: `This link expires in ${input.minutes} minutes and can be used once. If you did not ask for a reset, you can ignore this email: your password will not change.`,
  });
}

export function passwordChangedEmail(input: { siteName: string; name: string; supportUrl: string }): EmailContent {
  return renderEmail(input.siteName, "Your password was changed", {
    heading: "Your password was changed",
    paragraphs: [
      `Hello ${input.name},`,
      "The password for your tournament account was just changed, and you have been signed out on your other devices.",
      "If you made this change, no further action is needed.",
    ],
    action: { label: "I did not do this", url: input.supportUrl },
    note: "If you did not change your password, contact the organisers straight away.",
  });
}

/** Generic wrapper for in-app notifications that are also emailed. */
export function notificationEmail(input: { siteName: string; title: string; body: string; url?: string }): EmailContent {
  return renderEmail(input.siteName, input.title, {
    heading: input.title,
    paragraphs: input.body.split(/\n{2,}/).filter(Boolean),
    action: input.url ? { label: "View in the portal", url: input.url } : undefined,
  });
}
