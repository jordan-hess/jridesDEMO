import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Account from "./Account";
import DriverAccount from "./DriverAccount";

const navigate = vi.fn();
const signOut = vi.fn();
const useAuthMock = vi.fn();

vi.mock("react-router-dom", () => ({
  useNavigate: () => navigate,
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => useAuthMock(),
}));

describe("account mode switching", () => {
  beforeEach(() => {
    navigate.mockReset();
    signOut.mockReset();
    useAuthMock.mockReset();
  });

  it("shows the driver switch only for registered drivers", () => {
    useAuthMock.mockReturnValue({
      profile: { display_name: "Jordan", avatar_url: null, phone: null },
      hasDriverAccess: true,
      signOut,
    });

    const { rerender } = render(<Account />);

    expect(screen.getByRole("button", { name: /switch to driver mode/i })).toBeInTheDocument();

    useAuthMock.mockReturnValue({
      profile: { display_name: "Jordan", avatar_url: null, phone: null },
      hasDriverAccess: false,
      signOut,
    });

    rerender(<Account />);

    expect(screen.queryByRole("button", { name: /switch to driver mode/i })).not.toBeInTheDocument();
  });

  it("sends registered drivers to the driver account screen", () => {
    useAuthMock.mockReturnValue({
      profile: { display_name: "Jordan", avatar_url: null, phone: null },
      hasDriverAccess: true,
      signOut,
    });

    render(<Account />);

    fireEvent.click(screen.getByRole("button", { name: /switch to driver mode/i }));

    expect(navigate).toHaveBeenCalledWith("/driver/account");
  });

  it("returns drivers to the rider account screen", () => {
    useAuthMock.mockReturnValue({
      profile: { display_name: "Jordan", avatar_url: null, phone: null },
      signOut,
    });

    render(<DriverAccount />);

    fireEvent.click(screen.getByRole("button", { name: /switch to rider mode/i }));

    expect(navigate).toHaveBeenCalledWith("/account");
  });
});
