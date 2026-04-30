
-- Allow drivers to view unassigned requested rides (for matching)
CREATE POLICY "Drivers can view requested rides"
ON public.rides
FOR SELECT
TO authenticated
USING (
  status = 'requested'
  AND driver_id IS NULL
  AND public.has_role(auth.uid(), 'driver')
);

-- Allow drivers to update requested rides to accept them
CREATE POLICY "Drivers can accept requested rides"
ON public.rides
FOR UPDATE
TO authenticated
USING (
  status = 'requested'
  AND driver_id IS NULL
  AND public.has_role(auth.uid(), 'driver')
)
WITH CHECK (
  driver_id = auth.uid()
);
