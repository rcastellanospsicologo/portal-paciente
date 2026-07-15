/**
 * Plantillas de correo para citas (confirmación, recordatorio, cancelación y
 * cambio de horario). Funciones puras y aptas para el cliente: construyen el
 * asunto y el HTML del correo a partir de los datos de la cita. El envío real
 * se hace en el servidor vía Resend.
 */
import { consultorio, pago, whatsappUrl } from "@/lib/clinic";
import { formatLongDateCO, formatInstantTimeCO } from "@/lib/schedule";

export type AppointmentEmailType =
  | "confirmation"
  | "reminder"
  | "cancellation"
  | "reschedule";

export type EmailModality = "virtual" | "presencial";

export interface AppointmentEmailData {
  patientName: string;
  sessionType: string;
  modality: EmailModality;
  /** ISO del inicio de la cita (nuevo horario en caso de reprogramación). */
  startsAt: string;
  /** ISO del horario anterior (solo para cambio de horario). */
  previousStartsAt?: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
}

/* ----------------------------- Paleta de marca ---------------------------- */
const COLORS = {
  bg: "#f5f2ec",
  card: "#ffffff",
  ink: "#3a3f4b",
  soft: "#6b7280",
  primary: "#565f6e",
  accent: "#e7dcc7",
  line: "#ece7de",
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function modalityLabel(m: EmailModality): string {
  return m === "virtual" ? "Virtual (Google Meet)" : "Presencial";
}

/** Bloque de información relevante según la modalidad. */
function modalityDetails(m: EmailModality): string {
  if (m === "virtual") {
    return `
      <p style="margin:0 0 6px;font-size:14px;color:${COLORS.soft}">Enlace de la sesión</p>
      <a href="${consultorio.meetUrl}" style="display:inline-block;font-size:15px;font-weight:600;color:${COLORS.primary};text-decoration:none;word-break:break-all">${consultorio.meetUrl}</a>
      <p style="margin:10px 0 0;font-size:13px;color:${COLORS.soft}">Conéctate unos minutos antes desde un lugar tranquilo y con buena conexión.</p>`;
  }
  return `
      <p style="margin:0 0 6px;font-size:14px;color:${COLORS.soft}">Dirección del consultorio</p>
      <p style="margin:0 0 8px;font-size:15px;font-weight:600;color:${COLORS.ink}">${esc(consultorio.address)}</p>
      <a href="${consultorio.mapsUrl}" style="display:inline-block;font-size:14px;font-weight:600;color:${COLORS.primary};text-decoration:none">Ver ubicación en el mapa →</a>`;
}

function detailRow(label: string, value: string): string {
  return `
    <tr>
      <td style="padding:8px 0;font-size:14px;color:${COLORS.soft}">${esc(label)}</td>
      <td style="padding:8px 0;font-size:14px;font-weight:600;color:${COLORS.ink};text-align:right">${value}</td>
    </tr>`;
}

interface LayoutOptions {
  preheader: string;
  eyebrow: string;
  title: string;
  intro: string;
  data: AppointmentEmailData;
  extraBlock?: string;
  showPayment?: boolean;
  footerNote?: string;
}

function layout(o: LayoutOptions): string {
  const start = new Date(o.data.startsAt);
  const dateStr = formatLongDateCO(start);
  const timeStr = `${formatInstantTimeCO(start)} (Colombia, GMT-5)`;

  const details = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${COLORS.line};border-bottom:1px solid ${COLORS.line};margin:4px 0 0">
      ${detailRow("Tipo de consulta", esc(o.data.sessionType))}
      ${detailRow("Fecha", `<span style="text-transform:capitalize">${esc(dateStr)}</span>`)}
      ${detailRow("Hora", esc(timeStr))}
      ${detailRow("Modalidad", esc(modalityLabel(o.data.modality)))}
    </table>`;

  const paymentBlock = o.showPayment
    ? `
    <div style="margin:20px 0 0;padding:16px 18px;background:${COLORS.bg};border-radius:16px">
      <p style="margin:0 0 10px;font-size:14px;font-weight:700;color:${COLORS.ink}">Aparta tu cita con el pago</p>
      <p style="margin:0 0 4px;font-size:13px;color:${COLORS.soft}">${esc(pago.banco)} · ${esc(pago.tipoCuenta)}</p>
      <p style="margin:0 0 4px;font-size:13px;color:${COLORS.soft}">Cuenta: <strong style="color:${COLORS.ink}">${esc(pago.numeroCuenta)}</strong></p>
      <p style="margin:0 0 4px;font-size:13px;color:${COLORS.soft}">Titular: ${esc(pago.titular)} (${esc(pago.documento)})</p>
      <p style="margin:0 0 10px;font-size:13px;color:${COLORS.soft}">Valor sesión: <strong style="color:${COLORS.ink}">${esc(pago.valorSesion)}</strong></p>
      <a href="${whatsappUrl}" style="display:inline-block;padding:10px 18px;background:${COLORS.primary};color:#ffffff;border-radius:12px;font-size:14px;font-weight:600;text-decoration:none">Enviar comprobante por WhatsApp</a>
    </div>`
    : "";

  const extra = o.extraBlock
    ? `<div style="margin:20px 0 0;padding:16px 18px;background:${COLORS.bg};border-radius:16px">${o.extraBlock}</div>`
    : "";

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light only" />
</head>
<body style="margin:0;padding:0;background:${COLORS.bg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.bg};padding:28px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${COLORS.card};border-radius:24px;overflow:hidden;box-shadow:0 6px 24px rgba(60,60,80,0.06)">
        <tr><td style="padding:28px 28px 0">
          <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${COLORS.primary}">${esc(o.eyebrow)}</p>
          <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;color:${COLORS.ink}">${esc(o.title)}</h1>
        </td></tr>
        <tr><td style="padding:16px 28px 0">
          <p style="margin:0;font-size:15px;line-height:1.6;color:${COLORS.soft}">${o.intro}</p>
        </td></tr>
        <tr><td style="padding:20px 28px 0">${details}</td></tr>
        <tr><td style="padding:18px 28px 0">
          <div style="padding:16px 18px;background:${COLORS.bg};border-radius:16px">${modalityDetails(o.data.modality)}</div>
        </td></tr>
        <tr><td style="padding:0 28px">${extra}</td></tr>
        <tr><td style="padding:0 28px">${paymentBlock}</td></tr>
        <tr><td style="padding:22px 28px 28px">
          ${o.footerNote ? `<p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:${COLORS.soft}">${o.footerNote}</p>` : ""}
          <hr style="border:none;border-top:1px solid ${COLORS.line};margin:0 0 14px" />
          <p style="margin:0;font-size:13px;color:${COLORS.ink};font-weight:600">Rúben Castellanos</p>
          <p style="margin:2px 0 0;font-size:12px;color:${COLORS.soft}">Psicólogo Clínico · Espacio Terapéutico</p>
          <p style="margin:8px 0 0;font-size:12px;color:${COLORS.soft}">¿Dudas? Escríbenos por <a href="${whatsappUrl}" style="color:${COLORS.primary};font-weight:600;text-decoration:none">WhatsApp</a>.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/** Construye el asunto y HTML del correo según el tipo. */
export function renderAppointmentEmail(
  type: AppointmentEmailType,
  data: AppointmentEmailData,
): RenderedEmail {
  const first = data.patientName?.trim().split(/\s+/)[0] || "Hola";

  switch (type) {
    case "confirmation":
      return {
        subject: "Tu cita está reservada · Rúben Castellanos",
        html: layout({
          preheader: "Tu cita quedó reservada. Aparta el horario con tu pago.",
          eyebrow: "Cita reservada",
          title: `${first}, tu cita quedó reservada`,
          intro:
            "Guardamos tu espacio en la agenda de Rúben. Aparta el horario realizando tu pago; una vez confirmado, tu cita quedará asegurada.",
          data,
          showPayment: true,
          footerNote:
            "Si necesitas cambiar o cancelar, puedes hacerlo desde la app en «Mis citas».",
        }),
      };
    case "reminder":
      return {
        subject: "Recordatorio de tu cita · Rúben Castellanos",
        html: layout({
          preheader: "Te esperamos pronto en tu sesión con Rúben.",
          eyebrow: "Recordatorio",
          title: `${first}, tu cita es muy pronto`,
          intro:
            "Este es un recordatorio de tu próxima sesión. Aquí tienes todos los detalles para llegar a tiempo.",
          data,
          footerNote:
            "Si no puedes asistir, avísanos con anticipación desde «Mis citas» o por WhatsApp.",
        }),
      };
    case "cancellation":
      return {
        subject: "Tu cita fue cancelada · Rúben Castellanos",
        html: layout({
          preheader: "Tu cita fue cancelada. Puedes reagendar cuando quieras.",
          eyebrow: "Cita cancelada",
          title: `${first}, tu cita fue cancelada`,
          intro:
            "Registramos la cancelación de la siguiente cita. Cuando estés listo, puedes agendar un nuevo horario desde la app.",
          data,
          footerNote:
            "Si ya habías realizado el pago, escríbenos por WhatsApp para gestionarlo.",
        }),
      };
    case "reschedule": {
      const prevBlock = data.previousStartsAt
        ? `<p style="margin:0 0 4px;font-size:13px;color:${COLORS.soft}">Horario anterior</p>
           <p style="margin:0;font-size:14px;font-weight:600;color:${COLORS.ink};text-transform:capitalize">${esc(
             formatLongDateCO(new Date(data.previousStartsAt)),
           )} · ${esc(formatInstantTimeCO(new Date(data.previousStartsAt)))}</p>`
        : undefined;
      return {
        subject: "Cambio de horario de tu cita · Rúben Castellanos",
        html: layout({
          preheader: "Actualizamos el horario de tu cita.",
          eyebrow: "Cambio de horario",
          title: `${first}, actualizamos tu cita`,
          intro:
            "Tu cita fue reprogramada. Estos son los datos de tu nuevo horario:",
          data,
          extraBlock: prevBlock,
          showPayment: true,
          footerNote:
            "Si este cambio no fue solicitado por ti, contáctanos por WhatsApp.",
        }),
      };
    }
  }
}