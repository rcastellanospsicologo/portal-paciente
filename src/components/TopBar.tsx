import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, UserRound } from "lucide-react";
import logo from "@/assets/logo.png";
import { useAuth } from "@/lib/auth";

export function TopBar() {
  const { role, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate({ to: "/auth" });
  }

  return (
    <header className="mb-6 flex items-center justify-between gap-3">
      <img
        src={logo}
        alt="Rúben Dario Castellanos · Psicólogo y terapeuta de pareja"
        width={1179}
        height={399}
        className="h-9 w-auto"
      />
      <div className="flex items-center gap-2">
        {role === "admin" && (
          <span className="rounded-full bg-primary/10 px-3 py-1 text-[0.68rem] font-semibold text-primary">
            Modo terapeuta
          </span>
        )}
        <Link
          to="/perfil"
          aria-label="Mi perfil"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-soft transition active:scale-95 data-[status=active]:bg-primary data-[status=active]:text-primary-foreground"
        >
          <UserRound className="h-4 w-4" />
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          aria-label="Cerrar sesión"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-soft transition active:scale-95"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}