import { createFileRoute } from "@tanstack/react-router";
import {
  renderAppointmentEmail,
  type EmailModality,
} from "@/lib/email/appointment-emails";

/**
 * Envía recordatorios de las citas que empiezan dentro de las próximas 24 horas
 * y que aún no han recibido recordatorio. Pensado para invocarse por pg_cron.
 * La ruta /api/public/* omite la autenticación en producción; el trabajo solo
 * lee/actualiza datos internos con la clave de servicio.
 */
export const Route = createFileRoute("/api/public/hooks/send-reminders")({
  server: {
    handlers: {
      POST: async () => {
        const { supabaseAdmin } = await import(
          "@/integrations/supabase/client.server"
        );
        const { sendResendEmail } = await import("@/lib/email/resend.server");

        const now = new Date();
        const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

        const { data: appts, error } = await supabaseAdmin
          .from("appointments")
          .select("id, patient_id, modality, session_type, starts_at")
          .eq("status", "scheduled")
          .is("reminder_sent_at", null)
          .gt("starts_at", now.toISOString())
          .lte("starts_at", in24h.toISOString());

        if (error) {
          console.error("[reminders] query failed", error);
          return Response.json({ ok: false, error: error.message }, { status: 500 });
        }

        let sent = 0;
        for (const appt of appts ?? []) {
          try {
            const { data: userRes } = await supabaseAdmin.auth.admin.getUserById(
              appt.patient_id,
            );
            const email = userRes?.user?.email;
            if (!email) continue;

            const { data: profile } = await supabaseAdmin
              .from("profiles")
              .select("full_name")
              .eq("id", appt.patient_id)
              .maybeSingle();

            const rendered = renderAppointmentEmail("reminder", {
              patientName: profile?.full_name || "Paciente",
              sessionType: appt.session_type,
              modality: appt.modality as EmailModality,
              startsAt: appt.starts_at,
            });

            await sendResendEmail({
              to: email,
              subject: rendered.subject,
              html: rendered.html,
            });

            await supabaseAdmin
              .from("appointments")
              .update({ reminder_sent_at: new Date().toISOString() })
              .eq("id", appt.id);

            sent += 1;
          } catch (e) {
            console.error("[reminders] failed for appointment", appt.id, e);
          }
        }

        return Response.json({ ok: true, processed: appts?.length ?? 0, sent });
      },
    },
  },
});