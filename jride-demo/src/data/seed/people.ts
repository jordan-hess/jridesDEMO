import type { VehicleType } from "@/lib/fare";
import type { AppRole } from "@/data/types";

/** The ids v1's hard-coded demo accounts already use, so saved demo sessions keep working. */
export const DEMO_RIDER_ID = "00000000-0000-4000-8000-000000000001";
export const DEMO_DRIVER_ID = "00000000-0000-4000-8000-000000000002";

export interface SeedPerson {
  userId: string;
  role: AppRole;
  displayName: string;
  fullName: string;
  email: string;
  phone: string;
}

export interface SeedDriver extends SeedPerson {
  role: "driver";
  rating: number;
  totalTrips: number;
  vehicle: { make: string; model: string; color: string; plate: string; type: VehicleType };
  position: { lat: number; lng: number; heading: number };
}

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** All names, emails and plates are made up for the demo. */
export const DEMO_RIDER: SeedPerson = {
  userId: DEMO_RIDER_ID,
  role: "rider",
  displayName: "Demo Rider",
  fullName: "Lerato Mokoena",
  email: "rider@jrides.demo",
  phone: "+27 82 000 0001",
};

export const OTHER_RIDERS: SeedPerson[] = [
  { userId: id(101), role: "rider", displayName: "Pieter", fullName: "Pieter van Wyk", email: "pieter@jrides.demo", phone: "+27 82 000 0101" },
  { userId: id(102), role: "rider", displayName: "Aisha", fullName: "Aisha Davids", email: "aisha@jrides.demo", phone: "+27 82 000 0102" },
  { userId: id(103), role: "rider", displayName: "Sipho", fullName: "Sipho Ndlovu", email: "sipho@jrides.demo", phone: "+27 82 000 0103" },
  { userId: id(104), role: "rider", displayName: "Megan", fullName: "Megan Jacobs", email: "megan@jrides.demo", phone: "+27 82 000 0104" },
];

export const DRIVERS: SeedDriver[] = [
  {
    userId: DEMO_DRIVER_ID,
    role: "driver",
    displayName: "Demo Driver",
    fullName: "Thabo Khumalo",
    email: "driver@jrides.demo",
    phone: "+27 82 000 0002",
    rating: 4.9,
    totalTrips: 1284,
    vehicle: { make: "Toyota", model: "Corolla Quest", color: "Silver", plate: "CA 482-913", type: "economy" },
    position: { lat: -33.9249, lng: 18.4241, heading: 0 },
  },
  {
    userId: id(201), role: "driver", displayName: "Johan", fullName: "Johan Botha", email: "johan@jrides.demo", phone: "+27 82 000 0201",
    rating: 4.8, totalTrips: 932,
    vehicle: { make: "Volkswagen", model: "Polo Vivo", color: "White", plate: "CA 210-554", type: "economy" },
    position: { lat: -33.9105, lng: 18.4195, heading: 45 },
  },
  {
    userId: id(202), role: "driver", displayName: "Naledi", fullName: "Naledi Dlamini", email: "naledi@jrides.demo", phone: "+27 82 000 0202",
    rating: 4.95, totalTrips: 2140,
    vehicle: { make: "Suzuki", model: "Swift", color: "Red", plate: "CA 771-302", type: "economy" },
    position: { lat: -33.9395, lng: 18.4612, heading: 120 },
  },
  {
    userId: id(203), role: "driver", displayName: "Yusuf", fullName: "Yusuf Isaacs", email: "yusuf@jrides.demo", phone: "+27 82 000 0203",
    rating: 4.7, totalTrips: 610,
    vehicle: { make: "Toyota", model: "Etios", color: "Grey", plate: "CA 305-118", type: "economy" },
    position: { lat: -33.9601, lng: 18.5523, heading: 270 },
  },
  {
    userId: id(204), role: "driver", displayName: "Chantal", fullName: "Chantal Petersen", email: "chantal@jrides.demo", phone: "+27 82 000 0204",
    rating: 4.85, totalTrips: 1477,
    vehicle: { make: "Hyundai", model: "i20", color: "Blue", plate: "CA 640-227", type: "economy" },
    position: { lat: -33.8952, lng: 18.5104, heading: 180 },
  },
  {
    userId: id(205), role: "driver", displayName: "Bongani", fullName: "Bongani Zulu", email: "bongani@jrides.demo", phone: "+27 82 000 0205",
    rating: 4.75, totalTrips: 388,
    vehicle: { make: "Kia", model: "Rio", color: "Black", plate: "CA 912-046", type: "economy" },
    position: { lat: -34.0201, lng: 18.4502, heading: 90 },
  },
  {
    userId: id(206), role: "driver", displayName: "Ruan", fullName: "Ruan Steyn", email: "ruan@jrides.demo", phone: "+27 82 000 0206",
    rating: 4.9, totalTrips: 1033,
    vehicle: { make: "Toyota", model: "Corolla Cross", color: "White", plate: "CA 118-765", type: "comfort" },
    position: { lat: -33.9182, lng: 18.3901, heading: 300 },
  },
  {
    userId: id(207), role: "driver", displayName: "Fatima", fullName: "Fatima Adams", email: "fatima@jrides.demo", phone: "+27 82 000 0207",
    rating: 4.92, totalTrips: 1765,
    vehicle: { make: "Honda", model: "Civic", color: "Grey", plate: "CA 533-890", type: "comfort" },
    position: { lat: -33.9784, lng: 18.4655, heading: 15 },
  },
  {
    userId: id(208), role: "driver", displayName: "Kagiso", fullName: "Kagiso Molefe", email: "kagiso@jrides.demo", phone: "+27 82 000 0208",
    rating: 4.97, totalTrips: 846,
    vehicle: { make: "Mercedes-Benz", model: "C-Class", color: "Black", plate: "CA 007-412", type: "premium" },
    position: { lat: -33.9061, lng: 18.4183, heading: 210 },
  },
  {
    userId: id(209), role: "driver", displayName: "Elsa", fullName: "Elsa Fourie", email: "elsa@jrides.demo", phone: "+27 82 000 0209",
    rating: 4.88, totalTrips: 529,
    vehicle: { make: "BMW", model: "3 Series", color: "Blue", plate: "CA 404-301", type: "premium" },
    position: { lat: -33.9672, lng: 18.5901, heading: 330 },
  },
];
