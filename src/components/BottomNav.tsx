import { Link } from "@tanstack/react-router";
import {
  Home,
  CalendarDays,
  CalendarPlus,
  LayoutGrid,
  Sparkles,
  Users,
  ClipboardList,
} from "lucide-react";
import { useRole } from "@/lib/role";

const patientTabs = [
  { to: "/", label: "Inicio", icon: Home },
  { to: "/citas", label: "Mis citas", icon: CalendarDays },
  { to: "/proceso", label: "Mi proceso", icon: ClipboardList },
  { to: "/bienestar", label: "Bienestar", icon: Sparkles },
  { to: "/agendar", label: "Agendar", icon: CalendarPlus },
] as const;

const rubenTabs = [
  { to: "/", label: "Panel", icon: LayoutGrid },
  { to: "/agenda", label: "Agenda", icon: CalendarDays },
  { to: "/pacientes", label: "Pacientes", icon: Users },
  { to: "/contenido", label: "Bienestar", icon: Sparkles },
] as const;

export function BottomNav() {
  const { role } = useRole();
  const tabs = role === "ruben" ? rubenTabs : patientTabs;
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto mx-4 flex w-full max-w-md items-center justify-around rounded-[2rem] border border-border/60 bg-card/85 px-3 py-2 shadow-float backdrop-blur-xl">
        {tabs.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            className="group flex flex-1 flex-col items-center gap-1 rounded-3xl px-2 py-2 text-muted-foreground transition-colors data-[status=active]:text-foreground"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl transition-colors group-data-[status=active]:bg-primary group-data-[status=active]:text-primary-foreground">
              <Icon className="h-5 w-5" strokeWidth={2} />
            </span>
            <span className="text-[0.68rem] font-medium tracking-wide">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}