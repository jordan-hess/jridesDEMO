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
    subtotal: 37,
    total: 40,
  },
  distanceKm: 8.4,
  durationMinutes: 19,
  nearbyDrivers: 5,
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

  it("defaults to the demo Visa and switches to the declined card or another method", () => {
    renderRideConfirm();
    expect(screen.getByRole("button", { name: /visa •••• 4242/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /change/i }));
    fireEvent.click(screen.getByRole("button", { name: /always declined/i }));
    expect(screen.getByRole("button", { name: /mastercard •••• 0002/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /change/i }));
    fireEvent.click(screen.getByRole("button", { name: /cash pay the driver in cash/i }));
    expect(screen.getByRole("button", { name: /cash change/i })).toBeInTheDocument();
  });

  it("never asks for a card number, expiry date or CVV", () => {
    renderRideConfirm();
    fireEvent.click(screen.getByRole("button", { name: /change/i }));

    expect(screen.queryByPlaceholderText(/card number/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/mm\/yy/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/cvv/i)).not.toBeInTheDocument();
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
