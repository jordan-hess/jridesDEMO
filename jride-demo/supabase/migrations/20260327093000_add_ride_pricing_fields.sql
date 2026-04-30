ALTER TABLE public.rides
ADD COLUMN IF NOT EXISTS base_fare numeric,
ADD COLUMN IF NOT EXISTS booking_fee numeric,
ADD COLUMN IF NOT EXISTS distance_cost numeric,
ADD COLUMN IF NOT EXISTS dropoff_lat double precision,
ADD COLUMN IF NOT EXISTS dropoff_lng double precision,
ADD COLUMN IF NOT EXISTS pickup_lat double precision,
ADD COLUMN IF NOT EXISTS pickup_lng double precision,
ADD COLUMN IF NOT EXISTS surge_multiplier numeric,
ADD COLUMN IF NOT EXISTS time_cost numeric,
ADD COLUMN IF NOT EXISTS vehicle_type text;
