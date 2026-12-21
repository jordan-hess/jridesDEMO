import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { AuthProvider, PERSONA_STORAGE_KEY, useAuth } from "@/hooks/useAuth";
import { DEMO_DRIVER_ID, DEMO_RIDER_ID } from "@/data";

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

describe("useAuth", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("starts signed out when no demo was picked", () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toBeNull();
    expect(result.current.persona).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it("signs in as the demo rider and loads their seeded profile", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => result.current.signInAs("rider"));

    expect(result.current.user?.id).toBe(DEMO_RIDER_ID);
    expect(result.current.persona).toBe("rider");
    expect(result.current.roles).toEqual(["rider"]);
    expect(result.current.hasDriverAccess).toBe(false);
    await waitFor(() => expect(result.current.profile?.display_name).toBe("Demo Rider"), { timeout: 2000 });
  });

  it("signs in as the demo driver with driver access and still allows riding", () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => result.current.signInAs("driver"));

    expect(result.current.user?.id).toBe(DEMO_DRIVER_ID);
    expect(result.current.roles).toEqual(["rider", "driver"]);
    expect(result.current.hasDriverAccess).toBe(true);
  });

  it("marks the user as a demo account, which v1's demo ride path checks", () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => result.current.signInAs("rider"));
    expect(result.current.user?.app_metadata.provider).toBe("demo");
    expect(result.current.user?.user_metadata.is_demo_account).toBe(true);
  });

  it("remembers the picked demo across a reload", () => {
    const first = renderHook(() => useAuth(), { wrapper });
    act(() => first.result.current.signInAs("driver"));
    first.unmount();

    const second = renderHook(() => useAuth(), { wrapper });
    expect(second.result.current.persona).toBe("driver");
    expect(second.result.current.user?.id).toBe(DEMO_DRIVER_ID);
  });

  it("ignores an unknown saved value", () => {
    window.localStorage.setItem(PERSONA_STORAGE_KEY, "admin");
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toBeNull();
  });

  it("signs out and forgets the picked demo", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => result.current.signInAs("rider"));

    await act(() => result.current.signOut());

    expect(result.current.user).toBeNull();
    expect(result.current.profile).toBeNull();
    expect(window.localStorage.getItem(PERSONA_STORAGE_KEY)).toBeNull();
  });
});
