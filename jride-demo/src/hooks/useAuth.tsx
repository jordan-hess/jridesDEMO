import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEMO_DRIVER_ID, DEMO_RIDER_ID, demoService, type AppRole, type Profile as DemoProfile } from "@/data";

/**
 * Demo sign-in. A visitor picks "Try as rider" or "Try as driver" and becomes
 * that seeded persona; there are no accounts or passwords. The pick is saved
 * so it survives a refresh.
 */

export const PERSONA_STORAGE_KEY = "jrides.persona";
/** v1 kept its demo login here; cleared so it can't linger. */
const V1_DEMO_AUTH_KEY = "jrides.demoAuth";

export interface AuthUser {
  id: string;
  email: string | null;
  // Kept in v1's shape: the ride and driver hooks check these to take the local demo path.
  app_metadata: { provider: "demo"; role: AppRole };
  user_metadata: { display_name: string; role: AppRole; is_demo_account: true };
}

export type Profile = Pick<
  DemoProfile,
  "display_name" | "avatar_url" | "phone" | "home_address" | "home_lat" | "home_lng" | "work_address" | "work_lat" | "work_lng"
>;

interface AuthContextType {
  user: AuthUser | null;
  /** Which demo the visitor picked. */
  persona: AppRole | null;
  profile: Profile | null;
  role: AppRole | null;
  roles: AppRole[];
  hasDriverAccess: boolean;
  loading: boolean;
  signInAs: (persona: AppRole) => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PERSONAS: Record<AppRole, { userId: string; email: string; displayName: string }> = {
  rider: { userId: DEMO_RIDER_ID, email: "rider@jrides.demo", displayName: "Demo Rider" },
  driver: { userId: DEMO_DRIVER_ID, email: "driver@jrides.demo", displayName: "Demo Driver" },
};

const isPersona = (value: unknown): value is AppRole => value === "rider" || value === "driver";

const readStoredPersona = (): AppRole | null => {
  try {
    window.localStorage.removeItem(V1_DEMO_AUTH_KEY);
    const stored = window.localStorage.getItem(PERSONA_STORAGE_KEY);
    return isPersona(stored) ? stored : null;
  } catch {
    return null;
  }
};

const storePersona = (persona: AppRole | null) => {
  try {
    if (persona) window.localStorage.setItem(PERSONA_STORAGE_KEY, persona);
    else window.localStorage.removeItem(PERSONA_STORAGE_KEY);
  } catch {
    // Storage can be blocked (private mode); the pick then lasts until the tab closes.
  }
};

const toUser = (persona: AppRole): AuthUser => {
  const { userId, email, displayName } = PERSONAS[persona];
  return {
    id: userId,
    email,
    app_metadata: { provider: "demo", role: persona },
    user_metadata: { display_name: displayName, role: persona, is_demo_account: true },
  };
};

const toProfile = (profile: DemoProfile): Profile => ({
  display_name: profile.display_name,
  avatar_url: profile.avatar_url,
  phone: profile.phone,
  home_address: profile.home_address,
  home_lat: profile.home_lat,
  home_lng: profile.home_lng,
  work_address: profile.work_address,
  work_lat: profile.work_lat,
  work_lng: profile.work_lng,
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [persona, setPersona] = useState<AppRole | null>(readStoredPersona);
  const [profile, setProfile] = useState<Profile | null>(null);

  const user = useMemo(() => (persona ? toUser(persona) : null), [persona]);
  // Drivers can also book rides, as in v1.
  const roles = useMemo<AppRole[]>(
    () => (persona === "driver" ? ["rider", "driver"] : persona === "rider" ? ["rider"] : []),
    [persona]
  );

  const loadProfile = useCallback(async (userId: string) => {
    try {
      const stored = await demoService.profiles.get(userId);
      setProfile(stored ? toProfile(stored) : null);
    } catch {
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    void loadProfile(user.id);
  }, [user, loadProfile]);

  const signInAs = useCallback((next: AppRole) => {
    storePersona(next);
    setPersona(next);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) await loadProfile(user.id);
  }, [user, loadProfile]);

  const signOut = useCallback(async () => {
    storePersona(null);
    setPersona(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        persona,
        profile,
        role: persona,
        roles,
        hasDriverAccess: roles.includes("driver"),
        loading: false,
        signInAs,
        refreshProfile,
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
