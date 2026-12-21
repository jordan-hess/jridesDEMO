import { createContext, createElement, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { CreditCard, Landmark, Smartphone, Wallet } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { DEMO_CARDS } from "@/data";

export type DemoCardId = "demo-visa" | "demo-mastercard-declined";
export type PaymentMethodId = DemoCardId | "apple_pay" | "google_pay" | "capitec" | "cash";

export interface PaymentMethodOption {
  id: PaymentMethodId;
  icon: typeof CreditCard;
  label: string;
  subtitle: string;
}

export interface RiderNotification {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  type: "promotion" | "reward" | "support";
}

export interface SupportMessage {
  id: string;
  message: string;
  createdAt: string;
  status: "sent";
}

interface RiderAccountState {
  preferredPaymentMethod: PaymentMethodId;
  points: number;
  freeRideCredits: number;
  creditedAmountTotal: number;
  completedRideIds: string[];
  notifications: RiderNotification[];
  supportMessages: SupportMessage[];
}

interface RiderAccountContextValue {
  state: RiderAccountState;
  pointsPerRide: number;
  pointsPerFreeRide: number;
  paymentMethodOptions: PaymentMethodOption[];
  paymentSummary: string;
  savePreferredPaymentMethod: (preferredPaymentMethod: PaymentMethodId) => void;
  registerCompletedRide: (rideId: string, dropoff: string) => void;
  consumeFreeRideCredit: (fareAmount: number, destination: string) => boolean;
  restoreFreeRideCredit: (reason: string) => void;
  submitSupportMessage: (message: string) => boolean;
}

const POINTS_PER_RIDE = 5;
const POINTS_PER_FREE_RIDE = 100;

const ACCOUNT_STORAGE_PREFIX = "jrides.riderAccount.";
const DEFAULT_PAYMENT_METHOD: PaymentMethodId = "demo-visa";

export const isDemoCard = (method: PaymentMethodId): method is DemoCardId =>
  DEMO_CARDS.some((card) => card.id === method);

export const paymentMethodOptions: PaymentMethodOption[] = [
  ...DEMO_CARDS.map((card) => ({
    id: card.id as DemoCardId,
    icon: CreditCard,
    label: card.label,
    subtitle:
      card.outcome === "approved"
        ? `Sample card ending ${card.last4}. Payments go through.`
        : `Sample card ending ${card.last4}. Shows a declined payment.`,
  })),
  {
    id: "apple_pay",
    icon: Smartphone,
    label: "Apple Pay",
    subtitle: "Pay with your Apple Wallet",
  },
  {
    id: "google_pay",
    icon: Smartphone,
    label: "Google Pay",
    subtitle: "Use your Google Pay wallet",
  },
  {
    id: "capitec",
    icon: Landmark,
    label: "Capitec Pay",
    subtitle: "Pay directly from Capitec",
  },
  {
    id: "cash",
    icon: Wallet,
    label: "Cash",
    subtitle: "Pay the driver in cash",
  },
];

const RiderAccountContext = createContext<RiderAccountContextValue | undefined>(undefined);

const baseNotifications = (): RiderNotification[] => [
  {
    id: "promo-welcome",
    title: "Welcome to JRides Rewards",
    body: "Complete rides to earn 5 points each. Every 100 points unlocks one free ride.",
    createdAt: "2026-04-07T08:00:00.000Z",
    type: "reward",
  },
  {
    id: "promo-morning",
    title: "Morning commute promo",
    body: "Ride before 9 AM this week and keep stacking points toward your next free ride.",
    createdAt: "2026-04-07T08:05:00.000Z",
    type: "promotion",
  },
  {
    id: "promo-safe",
    title: "Safety reminder",
    body: "Share your trip with a friend and make the most of JRides support whenever you need us.",
    createdAt: "2026-04-07T08:10:00.000Z",
    type: "promotion",
  },
];

const getStorageKey = (userId: string | null | undefined) =>
  `${ACCOUNT_STORAGE_PREFIX}${userId ?? "guest"}`;

const getDefaultState = (): RiderAccountState => ({
  preferredPaymentMethod: DEFAULT_PAYMENT_METHOD,
  points: 0,
  freeRideCredits: 0,
  creditedAmountTotal: 0,
  completedRideIds: [],
  notifications: baseNotifications(),
  supportMessages: [],
});

const sortNotifications = (notifications: RiderNotification[]) =>
  [...notifications].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

const canUseStorage = (storage: Storage | undefined) =>
  Boolean(storage?.getItem) && Boolean(storage?.setItem);

const isPaymentMethodId = (value: unknown): value is PaymentMethodId =>
  paymentMethodOptions.some((option) => option.id === value);

/**
 * v1 saved the card number, expiry and CVV a rider typed in. Remove them from
 * every saved rider account, and move anyone who used that card to the demo Visa.
 */
export const clearStoredCardDetails = (storage: Storage) => {
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(
    (key): key is string => Boolean(key?.startsWith(ACCOUNT_STORAGE_PREFIX))
  );

  for (const key of keys) {
    try {
      const saved = JSON.parse(storage.getItem(key) ?? "null") as Record<string, unknown> | null;
      if (!saved || typeof saved !== "object") continue;
      if (!("storedCard" in saved) && isPaymentMethodId(saved.preferredPaymentMethod)) continue;

      const { storedCard: _removed, ...rest } = saved;
      storage.setItem(
        key,
        JSON.stringify({
          ...rest,
          preferredPaymentMethod: isPaymentMethodId(rest.preferredPaymentMethod)
            ? rest.preferredPaymentMethod
            : DEFAULT_PAYMENT_METHOD,
        })
      );
    } catch {
      storage.removeItem(key);
    }
  }
};

export const formatPaymentSummary = (method: PaymentMethodId) => {
  const card = DEMO_CARDS.find((c) => c.id === method);
  if (card) return `${card.brand} •••• ${card.last4}`;
  return (paymentMethodOptions.find((option) => option.id === method) ?? paymentMethodOptions[0]).label;
};

export const RiderAccountProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const storageKey = useMemo(() => getStorageKey(user?.id), [user?.id]);
  const [state, setState] = useState<RiderAccountState>(() => getDefaultState());

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!canUseStorage(window.localStorage)) {
      setState(getDefaultState());
      return;
    }

    try {
      clearStoredCardDetails(window.localStorage);
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) {
        setState(getDefaultState());
        return;
      }

      const parsed = JSON.parse(raw) as Partial<RiderAccountState>;
      const base = baseNotifications();
      setState({
        ...getDefaultState(),
        ...parsed,
        notifications: sortNotifications([
          ...base,
          ...(parsed.notifications ?? []).filter(
            (notification) => !base.some((baseNotification) => baseNotification.id === notification.id)
          ),
        ]),
      });
    } catch {
      setState(getDefaultState());
    }
  }, [storageKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!canUseStorage(window.localStorage)) return;
    window.localStorage.setItem(storageKey, JSON.stringify(state));
  }, [state, storageKey]);

  const savePreferredPaymentMethod = (preferredPaymentMethod: PaymentMethodId) => {
    setState((current) => ({ ...current, preferredPaymentMethod }));
  };

  const registerCompletedRide = (rideId: string, dropoff: string) => {
    setState((current) => {
      if (current.completedRideIds.includes(rideId)) {
        return current;
      }

      const nextPoints = current.points + POINTS_PER_RIDE;
      const earnedFreeRides = Math.floor(nextPoints / POINTS_PER_FREE_RIDE);
      const remainingPoints = nextPoints % POINTS_PER_FREE_RIDE;
      const notifications = [...current.notifications];

      notifications.unshift({
        id: `ride-${rideId}`,
        title: "5 points added",
        body: `You earned 5 JRides points for completing your trip to ${dropoff}.`,
        createdAt: new Date().toISOString(),
        type: "reward",
      });

      if (earnedFreeRides > 0) {
        notifications.unshift({
          id: `free-ride-${rideId}`,
          title: "Free ride unlocked",
          body: "You reached 100 points. Your next ride can be covered for free by JRides rewards.",
          createdAt: new Date().toISOString(),
          type: "reward",
        });
      }

      return {
        ...current,
        points: remainingPoints,
        freeRideCredits: current.freeRideCredits + earnedFreeRides,
        completedRideIds: [...current.completedRideIds, rideId],
        notifications: sortNotifications(notifications),
      };
    });
  };

  const consumeFreeRideCredit = (fareAmount: number, destination: string) => {
    let applied = false;

    setState((current) => {
      if (current.freeRideCredits <= 0) {
        return current;
      }

      applied = true;
      return {
        ...current,
        freeRideCredits: current.freeRideCredits - 1,
        creditedAmountTotal: current.creditedAmountTotal + fareAmount,
        notifications: sortNotifications([
          {
            id: `credit-${Date.now()}`,
            title: "Free ride applied",
            body: `JRides covered ${fareAmount.toFixed(2)} on your trip to ${destination}.`,
            createdAt: new Date().toISOString(),
            type: "reward",
          },
          ...current.notifications,
        ]),
      };
    });

    return applied;
  };

  const restoreFreeRideCredit = (reason: string) => {
    setState((current) => ({
      ...current,
      freeRideCredits: current.freeRideCredits + 1,
      notifications: sortNotifications([
        {
          id: `refund-${Date.now()}`,
          title: "Free ride restored",
          body: `Your free ride credit was returned because ${reason}.`,
          createdAt: new Date().toISOString(),
          type: "reward",
        },
        ...current.notifications,
      ]),
    }));
  };

  const submitSupportMessage = (message: string) => {
    const trimmed = message.trim();
    if (!trimmed) return false;

    const createdAt = new Date().toISOString();
    setState((current) => ({
      ...current,
      supportMessages: [
        {
          id: `support-${Date.now()}`,
          message: trimmed,
          createdAt,
          status: "sent",
        },
        ...current.supportMessages,
      ],
      notifications: sortNotifications([
        {
          id: `support-note-${Date.now()}`,
          title: "Support request sent",
          body: "Your message has been sent to JayRides support. We will follow up soon.",
          createdAt,
          type: "support",
        },
        ...current.notifications,
      ]),
    }));

    return true;
  };

  const value: RiderAccountContextValue = {
    state,
    pointsPerRide: POINTS_PER_RIDE,
    pointsPerFreeRide: POINTS_PER_FREE_RIDE,
    paymentMethodOptions,
    paymentSummary: formatPaymentSummary(state.preferredPaymentMethod),
    savePreferredPaymentMethod,
    registerCompletedRide,
    consumeFreeRideCredit,
    restoreFreeRideCredit,
    submitSupportMessage,
  };

  return createElement(RiderAccountContext.Provider, { value }, children);
};

export const useRiderAccount = () => {
  const ctx = useContext(RiderAccountContext);
  if (!ctx) throw new Error("useRiderAccount must be used within RiderAccountProvider");
  return ctx;
};
