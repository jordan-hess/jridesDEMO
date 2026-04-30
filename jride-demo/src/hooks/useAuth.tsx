import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

interface Profile {
  display_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  home_address: string | null;
  home_lat: number | null;
  home_lng: number | null;
  work_address: string | null;
  work_lat: number | null;
  work_lng: number | null;
}

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  role: AppRole | null;
  roles: AppRole[];
  hasDriverAccess: boolean;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signUp: (email: string, password: string, displayName: string, role: AppRole) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const DEFAULT_ROLE: AppRole = "rider";
const DEMO_AUTH_STORAGE_KEY = "jrides.demoAuth";

type DemoAuthRecord = {
  email: string;
  role: AppRole;
  displayName: string;
  userId: string;
};

const DEMO_ACCOUNTS = (() => {
  const sharedPassword = import.meta.env.VITE_DEMO_ACCOUNT_PASSWORD?.trim() || "password123";
  const riderEmail = import.meta.env.VITE_DEMO_RIDER_EMAIL?.trim() || "riderEmail@gmail.com";
  const driverEmail = import.meta.env.VITE_DEMO_DRIVER_EMAIL?.trim() || "driverEmail@gmail.com";

  return [
    riderEmail
      ? {
          email: riderEmail.toLowerCase(),
          password: import.meta.env.VITE_DEMO_RIDER_PASSWORD?.trim() || sharedPassword,
          role: DEFAULT_ROLE,
          displayName: "Demo Rider",
          userId: import.meta.env.VITE_DEMO_RIDER_USER_ID?.trim() || "00000000-0000-4000-8000-000000000001",
        }
      : null,
    driverEmail
      ? {
          email: driverEmail.toLowerCase(),
          password: import.meta.env.VITE_DEMO_DRIVER_PASSWORD?.trim() || sharedPassword,
          role: "driver" as AppRole,
          displayName: "Demo Driver",
          userId: import.meta.env.VITE_DEMO_DRIVER_USER_ID?.trim() || "00000000-0000-4000-8000-000000000002",
        }
      : null,
  ].filter(
    (
      account
    ): account is {
      email: string;
      password: string;
      role: AppRole;
      displayName: string;
      userId: string;
    } => Boolean(account)
  );
})();

const getDemoAccount = (email: string, password: string) =>
  DEMO_ACCOUNTS.find(
    (account) =>
      account.email === email.trim().toLowerCase() &&
      account.password === password
  );

const getStoredDemoAuth = (): DemoAuthRecord | null => {
  try {
    const rawValue = localStorage.getItem(DEMO_AUTH_STORAGE_KEY);
    if (!rawValue) return null;
    const parsed = JSON.parse(rawValue) as Partial<DemoAuthRecord>;

    if (
      !parsed.email ||
      !parsed.role ||
      !parsed.displayName ||
      !parsed.userId
    ) {
      return null;
    }

    return {
      email: parsed.email,
      role: parsed.role,
      displayName: parsed.displayName,
      userId: parsed.userId,
    };
  } catch {
    return null;
  }
};

const persistDemoAuth = (record: DemoAuthRecord) => {
  localStorage.setItem(DEMO_AUTH_STORAGE_KEY, JSON.stringify(record));
};

const clearDemoAuth = () => {
  localStorage.removeItem(DEMO_AUTH_STORAGE_KEY);
};

const createDemoUser = (record: DemoAuthRecord): User =>
  ({
    id: record.userId,
    aud: "authenticated",
    role: "authenticated",
    email: record.email,
    email_confirmed_at: new Date(0).toISOString(),
    phone: "",
    confirmed_at: new Date(0).toISOString(),
    last_sign_in_at: new Date().toISOString(),
    app_metadata: {
      provider: "demo",
      providers: ["demo"],
      role: record.role,
    },
    user_metadata: {
      display_name: record.displayName,
      role: record.role,
      is_demo_account: true,
    },
    identities: [],
    created_at: new Date(0).toISOString(),
    updated_at: new Date().toISOString(),
    is_anonymous: false,
  } as User);

const createDemoSession = (record: DemoAuthRecord): Session => {
  const nowSeconds = Math.floor(Date.now() / 1000);

  return {
    access_token: `demo-access-token-${record.role}`,
    refresh_token: `demo-refresh-token-${record.role}`,
    expires_in: 60 * 60 * 24 * 365,
    expires_at: nowSeconds + 60 * 60 * 24 * 365,
    token_type: "bearer",
    user: createDemoUser(record),
  } as Session;
};

const createDemoProfile = (record: DemoAuthRecord): Profile => ({
  display_name: record.displayName,
  avatar_url: null,
  phone: null,
  home_address: null,
  home_lat: null,
  home_lng: null,
  work_address: null,
  work_lat: null,
  work_lng: null,
});

const isRecoverableAuthError = (error: Error | null) => {
  if (!error) return false;
  const normalizedMessage = error.message.toLowerCase();

  return (
    normalizedMessage.includes("failed to fetch") ||
    normalizedMessage.includes("fetch") ||
    normalizedMessage.includes("network") ||
    normalizedMessage.includes("invalid api") ||
    normalizedMessage.includes("invalid_api_key")
  );
};

const getRolesFromMetadata = (currentUser: User | null): AppRole[] => {
  if (!currentUser) return [DEFAULT_ROLE];

  const metadataRoleCandidates = [
    currentUser.user_metadata?.role,
    currentUser.app_metadata?.role,
  ];

  const includesDriver = metadataRoleCandidates.includes("driver");

  return includesDriver ? [DEFAULT_ROLE, "driver"] : [DEFAULT_ROLE];
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  const applyDemoAuth = (record: DemoAuthRecord) => {
    const demoSession = createDemoSession(record);
    const demoUser = demoSession.user;
    const resolvedRoles =
      record.role === "driver" ? [DEFAULT_ROLE, "driver"] : [DEFAULT_ROLE];

    persistDemoAuth(record);
    setSession(demoSession);
    setUser(demoUser);
    setProfile(createDemoProfile(record));
    setRoles(resolvedRoles);
    setRole(DEFAULT_ROLE);
    setLoading(false);
  };

  const ensureUserRoles = async (
    userId: string,
    fallbackRole: AppRole = DEFAULT_ROLE,
    fallbackRoles: AppRole[] = [DEFAULT_ROLE]
  ) => {
    const existingRoles = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    if (existingRoles.error) {
      return fallbackRoles;
    }

    const resolvedRoles = new Set<AppRole>(
      (existingRoles.data ?? []).map(({ role }) => role)
    );

    // Everyone should always be able to use the rider experience.
    resolvedRoles.add(DEFAULT_ROLE);

    if (fallbackRole === "driver") {
      resolvedRoles.add("driver");
    }

    const missingRoles = [...resolvedRoles].filter(
      (candidateRole) => !(existingRoles.data ?? []).some(({ role }) => role === candidateRole)
    );

    if (missingRoles.length > 0) {
      const { error } = await supabase.from("user_roles").insert(
        missingRoles.map((candidateRole) => ({
          user_id: userId,
          role: candidateRole,
        }))
      );

      if (error) {
        return [...new Set<AppRole>((existingRoles.data ?? []).map(({ role }) => role))];
      }
    }

    return [...resolvedRoles];
  };

  const fetchUserData = async (currentUser: User) => {
    const metadataRoles = getRolesFromMetadata(currentUser);
    const fallbackRole =
      metadataRoles.includes("driver")
        ? "driver"
        : DEFAULT_ROLE;

    const profilePromise = (async () => {
      const extendedProfileRes = await supabase
        .from("profiles")
        .select("display_name, avatar_url, phone, home_address, home_lat, home_lng, work_address, work_lat, work_lng")
        .eq("user_id", currentUser.id)
        .single();

      if (!extendedProfileRes.error) {
        return extendedProfileRes;
      }

      // Fall back to the core profile columns when the live DB has not yet received
      // newer saved-place fields. This keeps account/profile saves working.
      return supabase
        .from("profiles")
        .select("display_name, avatar_url, phone")
        .eq("user_id", currentUser.id)
        .single();
    })();

    const [profileRes, resolvedRoles] = await Promise.all([
      profilePromise,
      ensureUserRoles(currentUser.id, fallbackRole, metadataRoles),
    ]);

    if (profileRes.data) {
      setProfile({
        display_name: profileRes.data.display_name ?? null,
        avatar_url: profileRes.data.avatar_url ?? null,
        phone: profileRes.data.phone ?? null,
        home_address: "home_address" in profileRes.data ? profileRes.data.home_address ?? null : null,
        home_lat: "home_lat" in profileRes.data ? profileRes.data.home_lat ?? null : null,
        home_lng: "home_lng" in profileRes.data ? profileRes.data.home_lng ?? null : null,
        work_address: "work_address" in profileRes.data ? profileRes.data.work_address ?? null : null,
        work_lat: "work_lat" in profileRes.data ? profileRes.data.work_lat ?? null : null,
        work_lng: "work_lng" in profileRes.data ? profileRes.data.work_lng ?? null : null,
      });
    }
    setRoles(resolvedRoles);
    setRole(DEFAULT_ROLE);
  };

  const refreshProfile = async () => {
    if (!user) return;

    const storedDemoAuth = getStoredDemoAuth();
    if (storedDemoAuth && user.app_metadata?.provider === "demo") {
      setProfile(createDemoProfile(storedDemoAuth));
      return;
    }

    await fetchUserData(user);
  };

  useEffect(() => {
    const storedDemoAuth = getStoredDemoAuth();

    if (storedDemoAuth) {
      applyDemoAuth(storedDemoAuth);
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        const persistedDemoAuth = getStoredDemoAuth();

        if (!session && persistedDemoAuth) {
          applyDemoAuth(persistedDemoAuth);
          return;
        }

        clearDemoAuth();
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          // Defer data fetch to avoid Supabase client deadlock
          setTimeout(() => fetchUserData(session.user), 0);
        } else {
          setProfile(null);
          setRole(null);
          setRoles([]);
        }
        setLoading(false);
      }
    );

    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        if (!session && storedDemoAuth) {
          applyDemoAuth(storedDemoAuth);
          return;
        }

        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          fetchUserData(session.user);
        }
        setLoading(false);
      })
      .catch(() => {
        if (storedDemoAuth) {
          applyDemoAuth(storedDemoAuth);
          return;
        }

        setLoading(false);
      });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, displayName: string, selectedRole: AppRole) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { display_name: displayName, role: selectedRole },
      },
    });
    if (error) return { error };

    // If auth already established a session, make sure the role row exists immediately.
    if (data.user) {
      const metadataRoles = getRolesFromMetadata(data.user);
      const resolvedRoles = await ensureUserRoles(data.user.id, selectedRole, metadataRoles);
      setRoles(resolvedRoles);
      setRole(DEFAULT_ROLE);
    }
    return { error: null };
  };

  const signIn = async (email: string, password: string) => {
    const trimmedEmail = email.trim();
    const demoAccount = getDemoAccount(trimmedEmail, password);

    if (demoAccount) {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (!error) {
        return { error: null };
      }

      if (isRecoverableAuthError(error)) {
        applyDemoAuth({
          email: demoAccount.email,
          role: demoAccount.role,
          displayName: demoAccount.displayName,
          userId: demoAccount.userId,
        });
        return { error: null };
      }

      return { error };
    }

    const { error } = await supabase.auth.signInWithPassword({ email: trimmedEmail, password });
    return { error };
  };

  const signOut = async () => {
    clearDemoAuth();
    setSession(null);
    setUser(null);
    try {
      await supabase.auth.signOut();
    } catch {
      // Demo sessions can be local-only when hosted auth is unavailable.
    }
    setProfile(null);
    setRole(null);
    setRoles([]);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        role,
        roles,
        hasDriverAccess: roles.includes("driver") || getRolesFromMetadata(user).includes("driver"),
        loading,
        refreshProfile,
        signUp,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
