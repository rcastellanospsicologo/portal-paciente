/**
 * Motor de agendamiento — Zona horaria de Colombia (GMT-5, sin horario de verano).
 *
 * Ventanas de atención por modalidad y día de la semana, duración de sesión y
 * buffer obligatorio entre citas. Todo el cálculo de horas se hace en hora
 * Colombia y se convierte a instantes UTC para guardar/consultar.
 */

export type Modality = "virtual" | "presencial";

/** Duración real de una sesión, en minutos. */
export const SESSION_DURATION_MIN = 60;
/** Buffer obligatorio entre el fin de una sesión y el inicio de la siguiente. */
export const BUFFER_MIN = 15;
/** Paso entre horas candidatas mostradas en el selector. */
export const SLOT_STEP_MIN = 30;
/** Offset fijo de Colombia respecto a UTC, en minutos. */
export const CO_OFFSET_MIN = -300; // GMT-5

interface Window {
  start: number; // minutos desde medianoche (hora Colombia)
  end: number;
}

/** 0 = Domingo … 6 = Sábado */
const WINDOWS: Record<Modality, Record<number, Window | undefined>> = {
  presencial: {
    1: { start: 8 * 60 + 30, end: 18 * 60 }, // Lunes 8:30 a.m. – 6:00 p.m.
    4: { start: 8 * 60 + 30, end: 17 * 60 + 30 }, // Jueves 8:30 a.m. – 5:30 p.m.
    6: { start: 8 * 60 + 15, end: 13 * 60 }, // Sábado 8:15 a.m. – 1:00 p.m.
  },
  virtual: {
    1: { start: 8 * 60 + 30, end: 18 * 60 }, // Lunes 8:30 a.m. – 6:00 p.m.
    2: { start: 8 * 60 + 30, end: 18 * 60 }, // Martes 8:30 a.m. – 6:00 p.m.
    3: { start: 8 * 60 + 30, end: 18 * 60 }, // Miércoles 8:30 a.m. – 6:00 p.m.
    4: { start: 8 * 60 + 30, end: 17 * 60 + 30 }, // Jueves 8:30 a.m. – 5:30 p.m.
    5: { start: 14 * 60, end: 18 * 60 }, // Viernes 2:00 p.m. – 6:00 p.m.
    6: { start: 8 * 60 + 15, end: 13 * 60 }, // Sábado 8:15 a.m. – 1:00 p.m.
  },
};

/** Componentes de fecha (hora Colombia) de un instante. */
export interface CODateParts {
  year: number;
  month: number; // 0-11
  day: number;
  weekday: number; // 0 dom … 6 sáb
  minutes: number; // minutos desde medianoche CO
}

/** Convierte un instante a sus componentes de calendario en hora Colombia. */
export function toCOParts(date: Date): CODateParts {
  const shifted = new Date(date.getTime() + CO_OFFSET_MIN * 60000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

/** Construye el instante UTC para una hora de pared Colombia. */
export function fromCO(
  year: number,
  month: number,
  day: number,
  minutes: number,
): Date {
  return new Date(Date.UTC(year, month, day) + (minutes - CO_OFFSET_MIN) * 60000);
}

export function getWindow(modality: Modality, weekday: number): Window | null {
  return WINDOWS[modality][weekday] ?? null;
}

/** ¿El psicólogo atiende ese día con esa modalidad? */
export function isOpen(modality: Modality, date: Date): boolean {
  return getWindow(modality, toCOParts(date).weekday) !== null;
}

const WEEKDAYS_LONG = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];
const WEEKDAYS_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export function weekdayShortCO(date: Date): string {
  return WEEKDAYS_SHORT[toCOParts(date).weekday];
}

export function weekdayLongCO(date: Date): string {
  return WEEKDAYS_LONG[toCOParts(date).weekday];
}

export function formatLongDateCO(date: Date): string {
  const p = toCOParts(date);
  return `${WEEKDAYS_LONG[p.weekday]}, ${p.day} de ${MONTHS[p.month]} ${p.year}`;
}

export function formatShortDateCO(date: Date): string {
  const p = toCOParts(date);
  return `${p.day} ${MONTHS[p.month].slice(0, 3)}`;
}

/** Formatea minutos-desde-medianoche como "8:30 a.m." */
export function formatTimeLabel(minutes: number): string {
  const h24 = Math.floor(minutes / 60);
  const m = minutes % 60;
  const period = h24 >= 12 ? "p.m." : "a.m.";
  let h12 = h24 % 12;
  if (h12 === 0) h12 = 12;
  return `${h12}:${m.toString().padStart(2, "0")} ${period}`;
}

/** Formatea un instante como hora Colombia "8:30 a.m." */
export function formatInstantTimeCO(date: Date): string {
  return formatTimeLabel(toCOParts(date).minutes);
}

export interface Slot {
  /** minutos desde medianoche CO en que inicia */
  minutes: number;
  /** etiqueta legible, p.ej "8:30 a.m." */
  label: string;
  /** instante UTC de inicio */
  start: Date;
  /** instante UTC de fin real de la sesión (start + duración) */
  end: Date;
  /** instante UTC hasta el que queda bloqueado (start + duración + buffer) */
  blockingEnd: Date;
}

export interface BusyRange {
  start: Date;
  end: Date; // ya incluye buffer (ends_at almacenado)
}

/**
 * Genera las horas seleccionables para un día y modalidad, descartando las que
 * ya pasaron (si es hoy) y las que se solapan con citas existentes.
 */
export function generateSlots(
  modality: Modality,
  date: Date,
  busy: BusyRange[] = [],
  now: Date = new Date(),
): Slot[] {
  const parts = toCOParts(date);
  const window = getWindow(modality, parts.weekday);
  if (!window) return [];

  const slots: Slot[] = [];
  for (let m = window.start; m + SESSION_DURATION_MIN <= window.end; m += SLOT_STEP_MIN) {
    const start = fromCO(parts.year, parts.month, parts.day, m);
    const end = fromCO(parts.year, parts.month, parts.day, m + SESSION_DURATION_MIN);
    const blockingEnd = fromCO(
      parts.year,
      parts.month,
      parts.day,
      m + SESSION_DURATION_MIN + BUFFER_MIN,
    );

    // descartar horas pasadas
    if (start.getTime() <= now.getTime()) continue;

    // descartar solapamientos: [start, blockingEnd) vs cita [b.start, b.end)
    const overlaps = busy.some(
      (b) => start.getTime() < b.end.getTime() && blockingEnd.getTime() > b.start.getTime(),
    );
    if (overlaps) continue;

    slots.push({ minutes: m, label: formatTimeLabel(m), start, end, blockingEnd });
  }
  return slots;
}

/** Resumen legible de las ventanas de atención por modalidad (para UI). */
export function scheduleSummary(modality: Modality): { day: string; hours: string }[] {
  const order = [1, 2, 3, 4, 5, 6];
  return order
    .map((wd) => {
      const w = WINDOWS[modality][wd];
      if (!w) return null;
      return {
        day: WEEKDAYS_LONG[wd],
        hours: `${formatTimeLabel(w.start)} – ${formatTimeLabel(w.end)}`,
      };
    })
    .filter((x): x is { day: string; hours: string } => x !== null);
}

export function addDaysCO(date: Date, days: number): Date {
  const p = toCOParts(date);
  return fromCO(p.year, p.month, p.day + days, 0);
}

/** Medianoche Colombia de hoy, como instante. */
export function startOfTodayCO(now: Date = new Date()): Date {
  const p = toCOParts(now);
  return fromCO(p.year, p.month, p.day, 0);
}

export function isSameCODay(a: Date, b: Date): boolean {
  const pa = toCOParts(a);
  const pb = toCOParts(b);
  return pa.year === pb.year && pa.month === pb.month && pa.day === pb.day;
}

/* ============================================================
 * Helpers de calendario mensual (hora Colombia)
 * ========================================================== */

/** Clave de día estable "año-mes-día" en hora Colombia. */
export function coDayKey(date: Date): string {
  const p = toCOParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Medianoche Colombia del día 1 del mes que contiene `date`. */
export function firstOfMonthCO(date: Date): Date {
  const p = toCOParts(date);
  return fromCO(p.year, p.month, 1, 0);
}

/** Suma `months` meses (positivo o negativo) y devuelve el día 1. */
export function addMonthsCO(date: Date, months: number): Date {
  const p = toCOParts(date);
  return fromCO(p.year, p.month + months, 1, 0);
}

/** Número de días del mes que contiene `date`. */
export function daysInMonthCO(date: Date): number {
  const p = toCOParts(date);
  return new Date(Date.UTC(p.year, p.month + 1, 0)).getUTCDate();
}

/** "Septiembre 2026" para el encabezado del calendario. */
export function monthLabelCO(date: Date): string {
  const p = toCOParts(date);
  return `${MONTHS[p.month]} ${p.year}`;
}

/** Instante de medianoche CO para un día concreto del mes mostrado. */
export function dayInstantCO(monthRef: Date, day: number): Date {
  const p = toCOParts(monthRef);
  return fromCO(p.year, p.month, day, 0);
}