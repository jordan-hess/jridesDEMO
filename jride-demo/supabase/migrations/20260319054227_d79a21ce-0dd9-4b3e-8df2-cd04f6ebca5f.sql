
CREATE TABLE public.rides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id uuid NOT NULL,
  driver_id uuid,
  pickup_address text NOT NULL,
  dropoff_address text NOT NULL,
  fare numeric(10,2),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','accepted','in_progress','completed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  duration_minutes int,
  distance_km numeric(6,1),
  rating smallint
);

ALTER TABLE public.rides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Riders can view their own rides"
  ON public.rides FOR SELECT TO authenticated
  USING (auth.uid() = rider_id);

CREATE POLICY "Drivers can view their assigned rides"
  ON public.rides FOR SELECT TO authenticated
  USING (auth.uid() = driver_id);

CREATE POLICY "Riders can insert rides"
  ON public.rides FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = rider_id);

CREATE POLICY "Drivers can update their assigned rides"
  ON public.rides FOR UPDATE TO authenticated
  USING (auth.uid() = driver_id);