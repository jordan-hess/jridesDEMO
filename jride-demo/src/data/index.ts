import { createDemoService } from "@/data/service";
import { createDemoStore } from "@/data/store";

export * from "@/data/types";
export { DemoServiceError, DEMO_CARDS } from "@/data/service";
export type { DemoService, DemoCard, DriverDetails, Match, PaymentResult, RideRequest, Stop } from "@/data/service";
export { DEMO_DRIVER_ID, DEMO_RIDER_ID, PLACES } from "@/data/seed";
export { nearestPlace, searchPlaces } from "@/data/places";

/** The one data service the app talks to. It runs in the browser and saves to localStorage. */
export const demoService = createDemoService({ store: createDemoStore() });
