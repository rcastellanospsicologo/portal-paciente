export type AppointmentStatus = "confirmada" | "pendiente";

export interface Appointment {
  patient: string;
  time: string; // "10:00 AM"
  reason: string;
  status: AppointmentStatus;
  /** day offset from today: 0 = today */
  dayOffset: number;
}

export const psychologist = {
  name: "Rubén",
  title: "Psicólogo Clínico",
  greeting: "Que tengas un día sereno",
};

/** Mock agenda — keyed by offset from "today". */
export const appointments: Appointment[] = [
  { patient: "Lucía Fernández", time: "9:00 AM", reason: "Terapia individual", status: "confirmada", dayOffset: 0 },
  { patient: "Mateo Herrera", time: "10:30 AM", reason: "Seguimiento ansiedad", status: "confirmada", dayOffset: 0 },
  { patient: "Valeria Ortiz", time: "12:00 PM", reason: "Primera consulta", status: "pendiente", dayOffset: 0 },
  { patient: "Diego Navarro", time: "4:00 PM", reason: "Terapia de pareja", status: "confirmada", dayOffset: 0 },
  { patient: "Sara Molina", time: "6:00 PM", reason: "Manejo del estrés", status: "pendiente", dayOffset: 0 },

  { patient: "Andrés Gil", time: "9:30 AM", reason: "Terapia cognitiva", status: "confirmada", dayOffset: 1 },
  { patient: "Carmen Ruiz", time: "11:00 AM", reason: "Seguimiento", status: "pendiente", dayOffset: 1 },
  { patient: "Pablo Castro", time: "5:00 PM", reason: "Terapia individual", status: "confirmada", dayOffset: 1 },

  { patient: "Elena Vargas", time: "8:30 AM", reason: "Primera consulta", status: "pendiente", dayOffset: 2 },
  { patient: "Hugo Ramos", time: "1:00 PM", reason: "Seguimiento duelo", status: "confirmada", dayOffset: 2 },

  { patient: "Nora Delgado", time: "10:00 AM", reason: "Terapia individual", status: "confirmada", dayOffset: 3 },
  { patient: "Iván Soto", time: "3:30 PM", reason: "Manejo del estrés", status: "pendiente", dayOffset: 3 },
];

export const DAILY_CAPACITY = 8;

/** Working hours per weekday (0 = Sunday … 6 = Saturday). */
function workingRange(weekday: number): { start: number; end: number } | null {
  // Sunday closed
  if (weekday === 0) return null;
  // Saturday 8:00 – 13:00
  if (weekday === 6) return { start: 8 * 60, end: 13 * 60 };
  // Friday 12:30 – 19:00
  if (weekday === 5) return { start: 12 * 60 + 30, end: 19 * 60 };
  // Mon–Thu 8:00 – 19:00
  return { start: 8 * 60, end: 19 * 60 };
}

export function isClosed(date: Date): boolean {
  return workingRange(date.getDay()) === null;
}

function formatMinutes(total: number): string {
  const h24 = Math.floor(total / 60);
  const m = total % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  let h12 = h24 % 12;
  if (h12 === 0) h12 = 12;
  return `${h12}:${m.toString().padStart(2, "0")} ${period}`;
}

/** Valid 30-minute time slots for the given date, respecting Rubén's hours. */
export function getTimeSlots(date: Date): string[] {
  const range = workingRange(date.getDay());
  if (!range) return [];
  const slots: string[] = [];
  for (let t = range.start; t < range.end; t += 60) {
    slots.push(formatMinutes(t));
  }
  return slots;
}

const WEEKDAYS_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export function weekdayShort(date: Date): string {
  return WEEKDAYS_SHORT[date.getDay()];
}

export function formatLongDate(date: Date): string {
  return `${date.getDate()} de ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Parse a "10:30 AM" style label into minutes for sorting. */
export function timeToMinutes(label: string): number {
  const match = label.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return 0;
  let h = parseInt(match[1], 10) % 12;
  const m = parseInt(match[2], 10);
  if (match[3].toUpperCase() === "PM") h += 12;
  return h * 60 + m;
}

export function appointmentsForOffset(offset: number): Appointment[] {
  return appointments
    .filter((a) => a.dayOffset === offset)
    .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
}

/* ============================================================
 * Patient-facing data (vista del paciente)
 * ========================================================== */

export const consultorio = {
  address: "Calle Serrano 21, 3.º B · Madrid",
  mapsUrl: "https://maps.google.com/?q=Calle+Serrano+21+Madrid",
  meetUrl: "https://meet.google.com/abc-defg-hij",
};

/** WhatsApp directo con Rubén. */
export const whatsappUrl = "https://wa.me/573148574637";

/** Datos para apartar la cita por transferencia. */
export const pago = {
  banco: "Bancolombia",
  tipoCuenta: "Ahorros",
  numeroCuenta: "123 456789 00",
  titular: "Rubén Darío Castellanos",
  documento: "C.C. 00.000.000",
  valorSesion: "$120.000 COP",
};

/** Construye un enlace de WhatsApp con un mensaje prellenado. */
export function whatsappWith(message: string): string {
  return `${whatsappUrl}?text=${encodeURIComponent(message)}`;
}

export type Modality = "presencial" | "zoom";

/** La próxima sesión confirmada del paciente que ha iniciado sesión. */
export const myAppointment: {
  patient: string;
  dayOffset: number;
  time: string;
  reason: string;
  modality: Modality;
} = {
  patient: "Lucía Fernández",
  dayOffset: 1,
  time: "5:00 PM",
  reason: "Terapia individual",
  modality: "presencial",
};

export type ArticleTint = "peach" | "sage" | "cream" | "blush";

export interface Article {
  title: string;
  excerpt: string;
  category: string;
  readingTime: string;
  tint: ArticleTint;
}

export const articles: Article[] = [
  {
    title: "5 técnicas de respiración para calmar la ansiedad",
    excerpt: "Pequeños ejercicios para recuperar la calma en momentos de tensión.",
    category: "Ansiedad",
    readingTime: "4 min",
    tint: "sage",
  },
  {
    title: "Cómo poner límites sanos sin sentir culpa",
    excerpt: "Aprende a comunicar tus necesidades cuidando tus vínculos.",
    category: "Relaciones",
    readingTime: "6 min",
    tint: "peach",
  },
  {
    title: "Higiene del sueño: descansa de verdad",
    excerpt: "Hábitos sencillos para dormir mejor y despertar con energía.",
    category: "Bienestar",
    readingTime: "5 min",
    tint: "cream",
  },
];