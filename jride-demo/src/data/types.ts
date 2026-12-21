import type { VehicleType } from "@/lib/fare";

/**
 * Types for the in-browser demo database.
 *
 * Table rows keep v1's Supabase column names (snake_case), so each screen can
 * switch from a Supabase query to a DemoService call without reshaping data.
 * Only the tables the app actually reads are modelled.
 */

export type AppRole = "rider" | "driver";
export type AccountStatus = "pending" | "active" | "suspended" | "disabled";
export type RideStatus = "requested" | "accepted" | "in_progress" | "completed" | "cancelled" | "declined";

export interface Profile {
  id: string;
  user_id: string;
  account_status: AccountStatus;
  display_name: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  profile_photo_url: string | null;
  date_of_birth: string | null;
  home_address: string | null;
  home_lat: number | null;
  home_lng: number | null;
  work_address: string | null;
  work_lat: number | null;
  work_lng: number | null;
  created_at: string;
  updated_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
}

export interface Vehicle {
  id: string;
  driver_id: string;
  make: string;
  model: string;
  color: string;
  plate: string;
  vehicle_type: VehicleType;
}

/** Driver details that v1 kept outside the profiles table. */
export interface Driver {
  user_id: string;
  vehicle_id: string;
  rating: number;
  total_trips: number;
}

export interface DriverLocation {
  id: string;
  driver_id: string;
  lat: number;
  lng: number;
  heading: number | null;
  speed: number | null;
  ride_id: string | null;
  recorded_at: string;
  updated_at: string;
}

export interface Ride {
  id: string;
  rider_id: string;
  driver_id: string | null;
  vehicle_id: string | null;
  vehicle_type: VehicleType | null;
  status: RideStatus;
  pickup_address: string;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_address: string;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  distance_km: number | null;
  duration_minutes: number | null;
  base_fare: number | null;
  distance_cost: number | null;
  time_cost: number | null;
  booking_fee: number | null;
  surge_multiplier: number | null;
  fare: number | null;
  rating: number | null;
  failure_reason: string | null;
  promotion_id: string | null;
  cancelled_by_role: AppRole | null;
  requested_at: string;
  accepted_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Place {
  id: string;
  name: string;
  /** Shown in search results and stored on rides as the pickup or drop-off address. */
  address: string;
  lat: number;
  lng: number;
}

export interface DemoDatabase {
  version: number;
  profiles: Profile[];
  userRoles: UserRole[];
  drivers: Driver[];
  vehicles: Vehicle[];
  driverLocations: DriverLocation[];
  rides: Ride[];
}
