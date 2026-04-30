CREATE POLICY "Riders can update their own rides"
ON public.rides
FOR UPDATE
TO authenticated
USING (auth.uid() = rider_id)
WITH CHECK (auth.uid() = rider_id);