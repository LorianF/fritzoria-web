const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const RESEND_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_FROM = "Fritzoria <onboarding@resend.dev>";

export type EmailSendResult = {
  sent: boolean;
  skipped?: boolean;
  id?: string;
  error?: string;
};

export type TransactionalEmailInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

function stripEmDashes(value: string): string {
  return value.replace(/\s*\u2014\s*/g, ", ").trim();
}

export function isEmailNotificationEnabled(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export async function sendTransactionalEmail(
  input: TransactionalEmailInput,
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, skipped: true };
  }

  const to = input.to.trim().toLowerCase();
  if (!to || to.length > 254 || !EMAIL_RE.test(to)) {
    return { sent: false, error: "Invalid recipient email." };
  }

  const subject = stripEmDashes(input.subject).slice(0, 180);
  const text = stripEmDashes(input.text).slice(0, 10000);
  if (!subject || !text) {
    return { sent: false, error: "Email subject and text are required." };
  }

  const from = process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;
  const payload: Record<string, string> = { from, to, subject, text };
  if (input.html?.trim()) {
    payload.html = stripEmDashes(input.html).slice(0, 20000);
  }

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return { sent: false, error: `Email provider returned ${response.status}.` };
    }
    const data = (await response.json().catch(() => ({}))) as { id?: unknown };
    return {
      sent: true,
      ...(typeof data.id === "string" ? { id: data.id } : {}),
    };
  } catch {
    return { sent: false, error: "Email delivery timed out or failed." };
  }
}

export function buildWaitlistConfirmationEmail(input: {
  to: string;
  bookTitle: string;
  bookSlug: string;
  format: "fisik" | "ebook";
  siteUrl?: string;
}): TransactionalEmailInput {
  const baseUrl = (input.siteUrl || "https://fritzoria-web.vercel.app").replace(/\/+$/, "");
  const editionLabel = input.format === "ebook" ? "edisi E-book" : "edisi Buku Fisik";
  return {
    to: input.to,
    subject: `Daftar tunggu Fritzoria: ${input.bookTitle}`,
    text: [
      `Halo pembaca Fritzoria,`,
      ``,
      `Email Anda telah terdaftar dalam daftar tunggu untuk "${input.bookTitle}" (${editionLabel}).`,
      `Kami akan segera mengabari begitu edisi tersebut tersedia kembali.`,
      ``,
      `Halaman buku: ${baseUrl}/buku/${input.bookSlug}`,
      `Bantuan CS WhatsApp: https://wa.me/6285349851329`,
    ].join("\n"),
  };
}

export function buildOrderPaidEmail(input: {
  to: string;
  customerName?: string;
  orderNumber: string;
  totalFormatted: string;
  status: string;
  siteUrl?: string;
}): TransactionalEmailInput {
  const baseUrl = (input.siteUrl || "https://fritzoria-web.vercel.app").replace(/\/+$/, "");
  const greeting = input.customerName?.trim()
    ? `Halo ${input.customerName.trim()},`
    : "Halo pembaca Fritzoria,";
  return {
    to: input.to,
    subject: `Pembayaran pesanan ${input.orderNumber} terkonfirmasi`,
    text: [
      greeting,
      ``,
      `Pembayaran pesanan Anda di Fritzoria telah diterima.`,
      `Nomor pesanan: ${input.orderNumber}`,
      `Total: ${input.totalFormatted}`,
      `Status saat ini: ${input.status}`,
      ``,
      `Lacak status pesanan Anda di: ${baseUrl}/lacak`,
      `Bantuan CS WhatsApp: https://wa.me/6285349851329`,
    ].join("\n"),
  };
}
