import { beforeEach, describe, expect, it } from "vitest";
import { clearStoredCardDetails, formatPaymentSummary } from "@/hooks/useRiderAccount";

describe("clearStoredCardDetails", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("removes v1 card details from every saved rider account and keeps the rest", () => {
    window.localStorage.setItem(
      "jrides.riderAccount.someone",
      JSON.stringify({
        preferredPaymentMethod: "mastercard",
        storedCard: { cardholderName: "A", cardNumber: "5555555555554444", expiryDate: "12/28", cvv: "123" },
        points: 40,
      })
    );
    window.localStorage.setItem(
      "jrides.riderAccount.other",
      JSON.stringify({ preferredPaymentMethod: "cash", storedCard: null, points: 5 })
    );
    window.localStorage.setItem("unrelated", JSON.stringify({ storedCard: "leave me" }));

    clearStoredCardDetails(window.localStorage);

    const first = JSON.parse(window.localStorage.getItem("jrides.riderAccount.someone")!);
    expect(first).toEqual({ preferredPaymentMethod: "demo-visa", points: 40 });
    expect(JSON.stringify(first)).not.toContain("5555");

    const second = JSON.parse(window.localStorage.getItem("jrides.riderAccount.other")!);
    expect(second).toEqual({ preferredPaymentMethod: "cash", points: 5 });

    expect(window.localStorage.getItem("unrelated")).toContain("leave me");
  });

  it("drops a saved account it cannot read", () => {
    window.localStorage.setItem("jrides.riderAccount.broken", "{not json");
    clearStoredCardDetails(window.localStorage);
    expect(window.localStorage.getItem("jrides.riderAccount.broken")).toBeNull();
  });
});

describe("formatPaymentSummary", () => {
  it("shows the demo card brand and last four digits", () => {
    expect(formatPaymentSummary("demo-visa")).toBe("Visa •••• 4242");
    expect(formatPaymentSummary("cash")).toBe("Cash");
  });
});
