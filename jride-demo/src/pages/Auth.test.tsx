import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Auth from "./Auth";

const navigate = vi.fn();
const signInAs = vi.fn();
const useAuthMock = vi.fn();

vi.mock("react-router-dom", () => ({
  useNavigate: () => navigate,
  Navigate: ({ to }: { to: string }) => <p>redirect to {to}</p>,
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => useAuthMock(),
}));

describe("demo picker", () => {
  beforeEach(() => {
    navigate.mockReset();
    signInAs.mockReset();
    useAuthMock.mockReset();
    useAuthMock.mockReturnValue({ user: null, persona: null, loading: false, signInAs });
  });

  it("offers a rider and a driver demo, with no email or password fields", () => {
    render(<Auth />);
    expect(screen.getByRole("button", { name: /try as rider/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try as driver/i })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/email/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/password/i)).not.toBeInTheDocument();
  });

  it("says it is a demo with no real rides or payments", () => {
    render(<Auth />);
    expect(screen.getByText(/no real rides or payments/i)).toBeInTheDocument();
  });

  it("starts the rider demo on the booking screen", () => {
    render(<Auth />);
    fireEvent.click(screen.getByRole("button", { name: /try as rider/i }));
    expect(signInAs).toHaveBeenCalledWith("rider");
    expect(navigate).toHaveBeenCalledWith("/", { replace: true });
  });

  it("starts the driver demo on the driver screen", () => {
    render(<Auth />);
    fireEvent.click(screen.getByRole("button", { name: /try as driver/i }));
    expect(signInAs).toHaveBeenCalledWith("driver");
    expect(navigate).toHaveBeenCalledWith("/driver", { replace: true });
  });

  it("sends someone who already picked a demo to that demo's home", () => {
    useAuthMock.mockReturnValue({ user: { id: "x" }, persona: "driver", loading: false, signInAs });
    render(<Auth />);
    expect(screen.getByText("redirect to /driver")).toBeInTheDocument();
  });
});
