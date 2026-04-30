ALTER TABLE public.rides
ADD COLUMN IF NOT EXISTS failure_reason text;

ALTER TABLE public.rides
DROP CONSTRAINT IF EXISTS rides_status_check;

ALTER TABLE public.rides
ADD CONSTRAINT rides_status_check
CHECK (status IN ('requested', 'accepted', 'in_progress', 'completed', 'cancelled', 'declined'));

DROP POLICY IF EXISTS "Riders can update their own rides" ON public.rides;

CREATE POLICY "Riders can update their own rides"
ON public.rides
FOR UPDATE
TO authenticated
USING (auth.uid() = rider_id)
WITH CHECK (auth.uid() = rider_id);
