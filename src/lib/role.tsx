import { useAuth } from "@/lib/auth";

/** Vista de la app derivada del rol real de autenticación. */
export type Role = "paciente" | "ruben";

/**
 * Compatibilidad: mapea el rol real (`admin`/`patient`) a la vista de la app.
 * El rol ya no se alterna manualmente; lo determina el inicio de sesión.
 */
export function useRole(): { role: Role } {
  const { role } = useAuth();
  return { role: role === "admin" ? "ruben" : "paciente" };
}