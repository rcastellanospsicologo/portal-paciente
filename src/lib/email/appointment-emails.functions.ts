import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  renderAppointmentEmail,
  type AppointmentEmailType,
  type EmailModality,
} from "./appointment-emails";

const inputSchema = z.object({
  appointmentId: z.string().uuid(),
  type: z.enum(["confirmation", "cancellation", "reschedule"]),
  previousStartsAt: z.string().optional(),
});

/**
 * Envía un correo de cita (confirmación, cancelación o cambio de horario) al
 * paciente autenticado. La cita se lee con RLS, así que solo puede notificarse
 * sobre citas propias. Nunca lanza para no romper el flujo de la app.
 */
export const sendAppointmentEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, claims } = context;

    const email = (claims as { email?: string }).email;
    if (!email) return { sent: false as const, reason: "no-email" };

    const { data: appt, error } = await supabase
      .from("appointments")
      .select("id, patient_id, modality, session_type, starts_at")
      .eq("id", data.appointmentId)
      .maybeSingle();

    if (error || !appt) return { sent: false as const, reason: "not-found" };

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", appt.patient_id)
      .maybeSingle();

    const rendered = renderAppointmentEmail(data.type as AppointmentEmailType, {
      patientName: profile?.full_name || "Paciente",
      sessionType: appt.session_type,
      modality: appt.modality as EmailModality,
      startsAt: appt.starts_at,
      previousStartsAt: data.previousStartsAt,
    });

    try {
      const { sendResendEmail } = await import("./resend.server");
      await sendResendEmail({
        to: email,
        subject: rendered.subject,
        html: rendered.html,
      });
      return { sent: true as const };
    } catch (e) {
      console.error("[email] appointment email failed", e);
      return { sent: false as const, reason: "send-failed" };
    }
  });