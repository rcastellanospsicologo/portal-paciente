import { createFileRoute } from "@tanstack/react-router";
import { PatientHome } from "@/components/patient/PatientHome";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { useRole } from "@/lib/role";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Inicio · Rúben Castellanos" },
      {
        name: "description",
        content:
          "Agenda tu sesión con el psicólogo Rúben Castellanos y consulta tu próxima cita.",
      },
    ],
  }),
  component: IndexPage,
});

function IndexPage() {
  const { role } = useRole();
  return role === "ruben" ? <AdminDashboard /> : <PatientHome />;
}
