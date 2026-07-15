import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "admin" | "patient";

export interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  birth_date: string | null;
  emergency_contact_name: string | null;
  emergency_contact_relation: string | null;
  emergency_contact_phone: string | null;
  avatar_url: string | null;
  notify_whatsapp: boolean;
  notify_email: boolean;
  notify_push: boolean;
  onboarding_complete: boolean;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  role: null,
  profile: null,
  loading: true,
  refresh: async () => {},
  signOut: async () => {},
});

async function loadRoleAndProfile(
  userId: string,
): Promise<{ role: AppRole | null; profile: Profile | null }> {
  const [{ data: roles }, { data: profile }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", userId),
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
  ]);
  const role: AppRole | null = roles?.some((r) => r.role === "admin")
    ? "admin"
    : roles && roles.length > 0
      ? "patient"
      : null;
  return { role, profile: (profile as Profile) ?? null };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  async function hydrate(nextSession: Session | null) {
    setSession(nextSession);
    setUser(nextSession?.user ?? null);
    if (nextSession?.user) {
      const { role: r, profile: p } = await loadRoleAndProfile(nextSession.user.id);
      setRole(r);
      setProfile(p);
    } else {
      setRole(null);
      setProfile(null);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) void hydrate(data.session);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      // Defer Supabase calls out of the callback to avoid deadlocks.
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        setTimeout(() => {
          void loadRoleAndProfile(nextSession.user.id).then(({ role: r, profile: p }) => {
            setRole(r);
            setProfile(p);
            setLoading(false);
          });
        }, 0);
      } else {
        setRole(null);
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const refresh = async () => {
    if (user) {
      const { role: r, profile: p } = await loadRoleAndProfile(user.id);
      setRole(r);
      setProfile(p);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setRole(null);
    setProfile(null);
  };

  const value = useMemo<AuthContextValue>(
    () => ({ user, session, role, profile, loading, refresh, signOut }),
    [user, session, role, profile, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}