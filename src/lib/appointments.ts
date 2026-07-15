/** Tipos y utilidades compartidas para citas. */
import { supabase } from "@/integrations/supabase/client";
import { consultorio } from "@/lib/clinic";
import { SESSION_DURATION_MIN } from "@/lib/schedule";

export type ApptModality = "virtual" | "presencial";
export type PaymentStatus = "pendiente" | "confirmado";

export interface ApptRow {
  id: string;
  patient_id: string;
  modality: ApptModality;
  session_type: string;
  starts_at: string;
  ends_at: string;
  status: string;
  payment_status: PaymentStatus;
  notes: string | null;
}

/** Columnas a seleccionar de la tabla appointments. */
export const APPT_SELECT =
  "id, patient_id, modality, session_type, starts_at, ends_at, status, payment_status, notes";

export interface ApptWithPatient extends ApptRow {
  patient_name: string | null;
}

/** Carga citas (admin ve todas vía RLS) y adjunta el nombre del paciente. */
export async function loadAdminAppointments(
  fromISO?: string,
): Promise<ApptWithPatient[]> {
  let query = supabase.from("appointments").select(APPT_SELECT).order("starts_at");
  if (fromISO) query = query.gte("starts_at", fromISO);
  const { data: appts } = await query;
  const rows = (appts ?? []) as ApptRow[];
  const ids = [...new Set(rows.map((a) => a.patient_id))];
  const { data: profs } = ids.length
    ? await supabase.from("profiles").select("id, full_name").in("id", ids)
    : { data: [] as { id: string; full_name: string | null }[] };
  const nameById = new Map(
    (profs ?? []).map((p) => [p.id, p.full_name] as const),
  );
  return rows.map((a) => ({
    ...a,
    patient_name: nameById.get(a.patient_id) ?? null,
  }));
}

/** Formatea un instante como AAAAMMDDTHHMMSSZ (UTC) para enlaces de calendario. */
function toCalDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

/** Enlace "Agregar a Google Calendar" para una cita del paciente. */
export function googleCalendarUrl(appt: {
  session_type: string;
  modality: ApptModality;
  starts_at: string;
}): string {
  const start = new Date(appt.starts_at);
  const end = new Date(start.getTime() + SESSION_DURATION_MIN * 60000);
  const isVirtual = appt.modality === "virtual";
  const location = isVirtual ? consultorio.meetUrl : consultorio.address;
  const details = isVirtual
    ? `Sesión virtual con Rúben Castellanos.\nEnlace: ${consultorio.meetUrl}`
    : `Sesión presencial con Rúben Castellanos.\nDirección: ${consultorio.address}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${appt.session_type} · Rúben Castellanos`,
    dates: `${toCalDate(start)}/${toCalDate(end)}`,
    details,
    location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Cancela una cita del paciente (RLS + trigger permiten status → cancelled). */
export async function cancelAppointment(id: string): Promise<boolean> {
  const { error } = await supabase
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("id", id);
  return !error;
}