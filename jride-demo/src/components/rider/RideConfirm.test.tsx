import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RideConfirm from "./RideConfirm";
import type { FareEstimate } from "@/lib/fare";
import { RiderAccountProvider } from "@/hooks/useRiderAccount";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "test-user" },
  }),
}));

const fareEstimate: FareEstimate = {
  breakdown: {
    baseFare: 12,
    bookingFee: 3,
    distanceCost: 20,
    surgeMultiplier: 1,
    timeCost: 5,
    total: 40,
  },
  distanceKm: 8.4,
  durationMinutes: 19,
  vehicleType: "economy",
};

describe("RideConfirm payment methods", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  const renderRideConfirm = (onRequest = vi.fn()) =>
    render(
      <RiderAccountProvider>
        <RideConfirm
          tier="economy"
          dropoff="Cape Town Station"
          fareEstimate={fareEstimate}
          onRequest={onRequest}
        />
      </RiderAccountProvider>
    );

  it("switches to Apple Pay, Google Pay, Capitec Pay, and Cash", () => {
    renderRideConfirm();

    fireEvent.click(screen.getByRole("button", { name: /change/i }));
    fireEvent.click(screen.getByRole("button", { name: /apple pay/i }));
    expect(screen.getByRole("button", { name: /apple pay/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /change/i }));
    fireEvent.click(screen.getByRole("button", { name: /google pay/i }));
    expect(screen.getByRole("button", { name: /google pay/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /change/i }));
    fireEvent.click(screen.getByRole("button", { name: /capitec pay/i }));
    expect(screen.getByRole("button", { name: /capitec pay/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /change/i }));
    fireEvent.click(screen.getByRole("button", { name: /cash pay the driver in cash/i }));
    expect(screen.getByRole("button", { name: /cash change/i })).toBeInTheDocument();
  });

  it("requires enough Mastercard details before applying", () => {
    renderRideConfirm();

    fireEvent.click(screen.getByRole("button", { name: /change/i }));
    const applyButton = screen.getByRole("button", { name: /apply mastercard/i });
    expect(applyButton).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText(/cardholder name/i), {
      target: { value: "Jordan Hess" },
    });
    fireEvent.change(screen.getByPlaceholderText(/card number/i), {
      target: { value: "5555555555554444" },
    });
    fireEvent.change(screen.getByPlaceholderText(/mm\/yy/i), {
      target: { value: "12/28" },
    });
    fireEvent.change(screen.getByPlaceholderText(/cvv/i), {
      target: { value: "123" },
    });

    expect(screen.getByRole("button", { name: /apply mastercard/i })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: /apply mastercard/i }));

    expect(screen.getByRole("button", { name: /•••• 4444/i })).toBeInTheDocument();
  });

  it("still allows requesting the trip after choosing a payment method", () => {
    const onRequest = vi.fn();
    renderRideConfirm(onRequest);

    fireEvent.click(screen.getByRole("button", { name: /change/i }));
    fireEvent.click(screen.getByRole("button", { name: /google pay/i }));
    fireEvent.click(screen.getByRole("button", { name: /request jride/i }));

    expect(onRequest).toHaveBeenCalledTimes(1);
  });
});
