
-- Create driver_locations table for real-time tracking
CREATE TABLE public.driver_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL UNIQUE,
  lat numeric NOT NULL,
  lng numeric NOT NULL,
  heading numeric DEFAULT 0,
  ride_id uuid REFERENCES public.rides(id) ON DELETE SET NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.driver_locations ENABLE ROW LEVEL SECURITY;

-- Drivers can upsert their own location
CREATE POLICY "Drivers can upsert their own location"
ON public.driver_locations
FOR ALL
TO authenticated
USING (auth.uid() = driver_id)
WITH CHECK (auth.uid() = driver_id);

-- Riders can read driver locations for their active rides
CREATE POLICY "Riders can view driver location for their ride"
ON public.driver_locations
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.rides
    WHERE rides.id = driver_locations.ride_id
    AND rides.rider_id = auth.uid()
    AND rides.status IN ('accepted', 'in_progress', 'arriving')
  )
);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.driver_locations;