/**
 * Envío de correos vía el gateway de Resend de Lovable. Solo servidor.
 * Usa el remitente configurado para Rúben Castellanos.
 */
const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

export const EMAIL_FROM = "Rúben Castellanos <agenda@rubencastellanos.co>";

export interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
}

export async function sendResendEmail({ to, subject, html }: SendEmailParams): Promise<void> {
  const LOVABLE_API_KEY = process.env.LOVABLE_API_KEY;
  const RESEND_API_KEY = process.env.RESEND_API_KEY;

  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");
  if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY is not configured");

  const response = await fetch(`${GATEWAY_URL}/emails`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": RESEND_API_KEY,
    },
    body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, html }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error(`[Resend] send failed [${response.status}]: ${errorBody}`);
    throw new Error(`Resend request failed [${response.status}]: ${errorBody}`);
  }
}