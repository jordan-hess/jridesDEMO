CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'account_status') THEN
    CREATE TYPE public.account_status AS ENUM ('pending', 'active', 'suspended', 'disabled');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'background_check_status') THEN
    CREATE TYPE public.background_check_status AS ENUM ('pending', 'approved', 'rejected', 'expired');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'vehicle_inspection_status') THEN
    CREATE TYPE public.vehicle_inspection_status AS ENUM ('pending', 'approved', 'rejected', 'expired');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'wallet_owner_type') THEN
    CREATE TYPE public.wallet_owner_type AS ENUM ('user', 'driver');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'wallet_transaction_type') THEN
    CREATE TYPE public.wallet_transaction_type AS ENUM ('credit', 'debit');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'wallet_transaction_status') THEN
    CREATE TYPE public.wallet_transaction_status AS ENUM ('pending', 'completed', 'failed', 'reversed');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'earning_status') THEN
    CREATE TYPE public.earning_status AS ENUM ('pending', 'available', 'paid', 'reversed');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'payment_method_provider') THEN
    CREATE TYPE public.payment_method_provider AS ENUM ('stripe', 'paystack', 'flutterwave', 'manual', 'other');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'payment_status') THEN
    CREATE TYPE public.payment_status AS ENUM ('pending', 'authorized', 'paid', 'failed', 'refunded', 'cancelled');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'payout_status') THEN
    CREATE TYPE public.payout_status AS ENUM ('pending', 'processed', 'failed', 'cancelled');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'discount_type') THEN
    CREATE TYPE public.discount_type AS ENUM ('percentage', 'fixed');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'reward_transaction_type') THEN
    CREATE TYPE public.reward_transaction_type AS ENUM ('earn', 'redeem', 'adjust');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'driver_document_type') THEN
    CREATE TYPE public.driver_document_type AS ENUM ('license', 'national_id', 'insurance', 'inspection', 'profile_photo', 'other');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'document_review_status') THEN
    CREATE TYPE public.document_review_status AS ENUM ('pending', 'approved', 'rejected', 'expired');
  END IF;
END
$$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS profile_photo_url text,
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS account_status public.account_status NOT NULL DEFAULT 'active';

UPDATE public.profiles
SET
  full_name = COALESCE(full_name, display_name),
  profile_photo_url = COALESCE(profile_photo_url, avatar_url),
  email = COALESCE(email, auth_users.email)
FROM auth.users AS auth_users
WHERE auth_users.id = profiles.user_id
  AND (
    profiles.full_name IS NULL
    OR profiles.profile_photo_url IS NULL
    OR profiles.email IS NULL
  );

CREATE UNIQUE INDEX IF NOT EXISTS profiles_user_id_idx ON public.profiles (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS profiles_email_unique_idx ON public.profiles (lower(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_phone_unique_idx ON public.profiles (phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS profiles_account_status_idx ON public.profiles (account_status);
CREATE INDEX IF NOT EXISTS profiles_created_at_idx ON public.profiles (created_at DESC);

CREATE OR REPLACE FUNCTION public.sync_profile_compatibility_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.full_name := COALESCE(NEW.full_name, NEW.display_name);
  NEW.display_name := COALESCE(NEW.display_name, NEW.full_name);
  NEW.profile_photo_url := COALESCE(NEW.profile_photo_url, NEW.avatar_url);
  NEW.avatar_url := COALESCE(NEW.avatar_url, NEW.profile_photo_url);

  IF NEW.email IS NULL THEN
    SELECT email
    INTO NEW.email
    FROM auth.users
    WHERE id = NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_profiles_compatibility_columns ON public.profiles;
CREATE TRIGGER sync_profiles_compatibility_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_profile_compatibility_columns();

CREATE TABLE IF NOT EXISTS public.driver_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  email text,
  phone text,
  profile_photo_url text,
  date_of_birth date,
  national_id text,
  license_number text,
  license_expiry date,
  background_check_status public.background_check_status NOT NULL DEFAULT 'pending',
  account_status public.account_status NOT NULL DEFAULT 'pending',
  is_online boolean NOT NULL DEFAULT false,
  current_lat double precision,
  current_lng double precision,
  last_seen timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.driver_profiles ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS driver_profiles_email_unique_idx ON public.driver_profiles (lower(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS driver_profiles_phone_unique_idx ON public.driver_profiles (phone) WHERE phone IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS driver_profiles_national_id_unique_idx ON public.driver_profiles (national_id) WHERE national_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS driver_profiles_license_number_unique_idx ON public.driver_profiles (license_number) WHERE license_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS driver_profiles_account_status_idx ON public.driver_profiles (account_status);
CREATE INDEX IF NOT EXISTS driver_profiles_online_last_seen_idx ON public.driver_profiles (is_online, last_seen DESC);
CREATE INDEX IF NOT EXISTS driver_profiles_created_at_idx ON public.driver_profiles (created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'driver_profiles' AND policyname = 'Drivers can view their own profile') THEN
    CREATE POLICY "Drivers can view their own profile"
      ON public.driver_profiles
      FOR SELECT
      TO authenticated
      USING (auth.uid() = id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'driver_profiles' AND policyname = 'Drivers can insert their own profile') THEN
    CREATE POLICY "Drivers can insert their own profile"
      ON public.driver_profiles
      FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'driver_profiles' AND policyname = 'Drivers can update their own profile') THEN
    CREATE POLICY "Drivers can update their own profile"
      ON public.driver_profiles
      FOR UPDATE
      TO authenticated
      USING (auth.uid() = id)
      WITH CHECK (auth.uid() = id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_driver_profiles_updated_at ON public.driver_profiles;
    CREATE TRIGGER update_driver_profiles_updated_at
      BEFORE UPDATE ON public.driver_profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  make text NOT NULL,
  model text NOT NULL,
  year integer,
  color text,
  license_plate text NOT NULL,
  inspection_status public.vehicle_inspection_status NOT NULL DEFAULT 'pending',
  inspection_expiry date,
  insurance_provider text,
  insurance_policy_number text,
  insurance_expiry date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS vehicles_license_plate_unique_idx ON public.vehicles (upper(license_plate));
CREATE INDEX IF NOT EXISTS vehicles_driver_id_idx ON public.vehicles (driver_id);
CREATE INDEX IF NOT EXISTS vehicles_active_idx ON public.vehicles (driver_id, is_active);
CREATE INDEX IF NOT EXISTS vehicles_created_at_idx ON public.vehicles (created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'vehicles' AND policyname = 'Drivers can manage their vehicles') THEN
    CREATE POLICY "Drivers can manage their vehicles"
      ON public.vehicles
      FOR ALL
      TO authenticated
      USING (auth.uid() = driver_id)
      WITH CHECK (auth.uid() = driver_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_vehicles_updated_at ON public.vehicles;
    CREATE TRIGGER update_vehicles_updated_at
      BEFORE UPDATE ON public.vehicles
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

ALTER TABLE public.driver_locations
  ADD COLUMN IF NOT EXISTS speed numeric(8,2),
  ADD COLUMN IF NOT EXISTS recorded_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'driver_locations_driver_id_fkey'
      AND conrelid = 'public.driver_locations'::regclass
  ) THEN
    ALTER TABLE public.driver_locations
      ADD CONSTRAINT driver_locations_driver_id_fkey
      FOREIGN KEY (driver_id)
      REFERENCES public.driver_profiles(id)
      ON DELETE CASCADE;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS driver_locations_ride_id_idx ON public.driver_locations (ride_id);
CREATE INDEX IF NOT EXISTS driver_locations_updated_at_idx ON public.driver_locations (updated_at DESC);
CREATE INDEX IF NOT EXISTS driver_locations_recorded_at_idx ON public.driver_locations (recorded_at DESC);
CREATE INDEX IF NOT EXISTS driver_locations_lat_lng_idx ON public.driver_locations (lat, lng);
CREATE INDEX IF NOT EXISTS driver_locations_driver_updated_idx ON public.driver_locations (driver_id, updated_at DESC);

CREATE OR REPLACE FUNCTION public.sync_driver_profile_location()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.driver_profiles
  SET
    current_lat = NEW.lat::double precision,
    current_lng = NEW.lng::double precision,
    last_seen = COALESCE(NEW.updated_at, NEW.recorded_at, now()),
    updated_at = now()
  WHERE id = NEW.driver_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_driver_profile_location_trigger ON public.driver_locations;
CREATE TRIGGER sync_driver_profile_location_trigger
  AFTER INSERT OR UPDATE ON public.driver_locations
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_driver_profile_location();

CREATE TABLE IF NOT EXISTS public.user_saved_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL,
  address text NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_saved_locations_label_check CHECK (char_length(trim(label)) > 0)
);

ALTER TABLE public.user_saved_locations ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS user_saved_locations_user_label_unique_idx
  ON public.user_saved_locations (user_id, lower(label));
CREATE INDEX IF NOT EXISTS user_saved_locations_user_created_idx ON public.user_saved_locations (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS user_saved_locations_lat_lng_idx ON public.user_saved_locations (lat, lng);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_saved_locations' AND policyname = 'Users can manage their saved locations') THEN
    CREATE POLICY "Users can manage their saved locations"
      ON public.user_saved_locations
      FOR ALL
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_user_saved_locations_updated_at ON public.user_saved_locations;
    CREATE TRIGGER update_user_saved_locations_updated_at
      BEFORE UPDATE ON public.user_saved_locations
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.user_locations (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_locations ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS user_locations_updated_at_idx ON public.user_locations (updated_at DESC);
CREATE INDEX IF NOT EXISTS user_locations_lat_lng_idx ON public.user_locations (lat, lng);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_locations' AND policyname = 'Users can manage their live location') THEN
    CREATE POLICY "Users can manage their live location"
      ON public.user_locations
      FOR ALL
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END
$$;

ALTER TABLE public.rides
  ADD COLUMN IF NOT EXISTS requested_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_by_role public.app_role,
  ADD COLUMN IF NOT EXISTS vehicle_id uuid,
  ADD COLUMN IF NOT EXISTS promotion_id uuid,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

UPDATE public.rides
SET requested_at = COALESCE(requested_at, created_at, now())
WHERE requested_at IS DISTINCT FROM COALESCE(created_at, requested_at, now());

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'rides_rider_id_fkey'
      AND conrelid = 'public.rides'::regclass
  ) THEN
    ALTER TABLE public.rides
      ADD CONSTRAINT rides_rider_id_fkey
      FOREIGN KEY (rider_id)
      REFERENCES auth.users(id)
      ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'rides_driver_id_fkey'
      AND conrelid = 'public.rides'::regclass
  ) THEN
    ALTER TABLE public.rides
      ADD CONSTRAINT rides_driver_id_fkey
      FOREIGN KEY (driver_id)
      REFERENCES public.driver_profiles(id)
      ON DELETE SET NULL;
  END IF;
END
$$;

ALTER TABLE public.rides
  DROP CONSTRAINT IF EXISTS rides_status_check;

ALTER TABLE public.rides
  ADD CONSTRAINT rides_status_check
  CHECK (status IN ('requested', 'accepted', 'started', 'in_progress', 'completed', 'cancelled', 'declined'));

CREATE INDEX IF NOT EXISTS rides_rider_id_idx ON public.rides (rider_id);
CREATE INDEX IF NOT EXISTS rides_driver_id_idx ON public.rides (driver_id);
CREATE INDEX IF NOT EXISTS rides_status_idx ON public.rides (status);
CREATE INDEX IF NOT EXISTS rides_created_at_idx ON public.rides (created_at DESC);
CREATE INDEX IF NOT EXISTS rides_requested_at_idx ON public.rides (requested_at DESC);
CREATE INDEX IF NOT EXISTS rides_status_created_at_idx ON public.rides (status, created_at DESC);
CREATE INDEX IF NOT EXISTS rides_pickup_lat_lng_idx ON public.rides (pickup_lat, pickup_lng);
CREATE INDEX IF NOT EXISTS rides_dropoff_lat_lng_idx ON public.rides (dropoff_lat, dropoff_lng);

CREATE OR REPLACE FUNCTION public.sync_ride_status_timestamps()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.requested_at := COALESCE(NEW.requested_at, NEW.created_at, now());

  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'accepted' AND NEW.accepted_at IS NULL THEN
      NEW.accepted_at := now();
    ELSIF NEW.status IN ('started', 'in_progress') AND NEW.started_at IS NULL THEN
      NEW.started_at := now();
    ELSIF NEW.status = 'completed' AND NEW.completed_at IS NULL THEN
      NEW.completed_at := now();
    ELSIF NEW.status IN ('cancelled', 'declined') AND NEW.cancelled_at IS NULL THEN
      NEW.cancelled_at := now();
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'accepted' AND NEW.accepted_at IS NULL THEN
      NEW.accepted_at := now();
    ELSIF NEW.status IN ('started', 'in_progress') AND NEW.started_at IS NULL THEN
      NEW.started_at := now();
    ELSIF NEW.status = 'completed' AND NEW.completed_at IS NULL THEN
      NEW.completed_at := now();
    ELSIF NEW.status IN ('cancelled', 'declined') AND NEW.cancelled_at IS NULL THEN
      NEW.cancelled_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_ride_status_timestamps_trigger ON public.rides;
CREATE TRIGGER sync_ride_status_timestamps_trigger
  BEFORE INSERT OR UPDATE ON public.rides
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_ride_status_timestamps();

CREATE TABLE IF NOT EXISTS public.wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_type public.wallet_owner_type NOT NULL,
  balance numeric(12,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'ZAR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT wallets_owner_unique UNIQUE (owner_id, owner_type)
);

ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS wallets_owner_lookup_idx ON public.wallets (owner_id, owner_type);
CREATE INDEX IF NOT EXISTS wallets_created_at_idx ON public.wallets (created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'wallets' AND policyname = 'Owners can view their wallets') THEN
    CREATE POLICY "Owners can view their wallets"
      ON public.wallets
      FOR SELECT
      TO authenticated
      USING (auth.uid() = owner_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_wallets_updated_at ON public.wallets;
    CREATE TRIGGER update_wallets_updated_at
      BEFORE UPDATE ON public.wallets
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_type public.wallet_owner_type NOT NULL,
  trip_id uuid REFERENCES public.rides(id) ON DELETE SET NULL,
  transaction_type public.wallet_transaction_type NOT NULL,
  status public.wallet_transaction_status NOT NULL DEFAULT 'completed',
  amount numeric(12,2) NOT NULL,
  reference text NOT NULL,
  description text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS wallet_transactions_reference_unique_idx ON public.wallet_transactions (reference);
CREATE INDEX IF NOT EXISTS wallet_transactions_wallet_id_idx ON public.wallet_transactions (wallet_id);
CREATE INDEX IF NOT EXISTS wallet_transactions_owner_lookup_idx ON public.wallet_transactions (owner_id, owner_type, created_at DESC);
CREATE INDEX IF NOT EXISTS wallet_transactions_trip_id_idx ON public.wallet_transactions (trip_id);
CREATE INDEX IF NOT EXISTS wallet_transactions_created_at_idx ON public.wallet_transactions (created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'wallet_transactions' AND policyname = 'Owners can view their wallet transactions') THEN
    CREATE POLICY "Owners can view their wallet transactions"
      ON public.wallet_transactions
      FOR SELECT
      TO authenticated
      USING (auth.uid() = owner_id);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider public.payment_method_provider NOT NULL,
  provider_customer_id text,
  provider_token text NOT NULL,
  card_last4 text,
  card_brand text,
  expiry_month integer,
  expiry_year integer,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payment_methods_expiry_month_check CHECK (expiry_month IS NULL OR expiry_month BETWEEN 1 AND 12)
);

COMMENT ON COLUMN public.payment_methods.provider_token IS 'Store provider token or payment method reference only. Never store raw PAN/CVV.';

ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS payment_methods_user_id_idx ON public.payment_methods (user_id);
CREATE INDEX IF NOT EXISTS payment_methods_default_idx ON public.payment_methods (user_id, is_default);
CREATE INDEX IF NOT EXISTS payment_methods_created_at_idx ON public.payment_methods (created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'payment_methods' AND policyname = 'Users can manage their payment methods') THEN
    CREATE POLICY "Users can manage their payment methods"
      ON public.payment_methods
      FOR ALL
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_payment_methods_updated_at ON public.payment_methods;
    CREATE TRIGGER update_payment_methods_updated_at
      BEFORE UPDATE ON public.payment_methods
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.trip_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL UNIQUE REFERENCES public.rides(id) ON DELETE CASCADE,
  rider_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  payment_method_id uuid REFERENCES public.payment_methods(id) ON DELETE SET NULL,
  wallet_transaction_id uuid REFERENCES public.wallet_transactions(id) ON DELETE SET NULL,
  provider public.payment_method_provider,
  provider_reference text,
  amount numeric(12,2) NOT NULL,
  currency text NOT NULL DEFAULT 'ZAR',
  status public.payment_status NOT NULL DEFAULT 'pending',
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_payments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS trip_payments_rider_id_idx ON public.trip_payments (rider_id);
CREATE INDEX IF NOT EXISTS trip_payments_status_idx ON public.trip_payments (status);
CREATE INDEX IF NOT EXISTS trip_payments_created_at_idx ON public.trip_payments (created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'trip_payments' AND policyname = 'Riders can view their trip payments') THEN
    CREATE POLICY "Riders can view their trip payments"
      ON public.trip_payments
      FOR SELECT
      TO authenticated
      USING (auth.uid() = rider_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_trip_payments_updated_at ON public.trip_payments;
    CREATE TRIGGER update_trip_payments_updated_at
      BEFORE UPDATE ON public.trip_payments
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.driver_trip_earnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL UNIQUE REFERENCES public.rides(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  gross_fare numeric(12,2) NOT NULL,
  commission_amount numeric(12,2) NOT NULL DEFAULT 0,
  net_earnings numeric(12,2) NOT NULL,
  status public.earning_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.driver_trip_earnings ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS driver_trip_earnings_driver_id_idx ON public.driver_trip_earnings (driver_id);
CREATE INDEX IF NOT EXISTS driver_trip_earnings_status_idx ON public.driver_trip_earnings (status);
CREATE INDEX IF NOT EXISTS driver_trip_earnings_created_at_idx ON public.driver_trip_earnings (created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'driver_trip_earnings' AND policyname = 'Drivers can view their earnings') THEN
    CREATE POLICY "Drivers can view their earnings"
      ON public.driver_trip_earnings
      FOR SELECT
      TO authenticated
      USING (auth.uid() = driver_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_driver_trip_earnings_updated_at ON public.driver_trip_earnings;
    CREATE TRIGGER update_driver_trip_earnings_updated_at
      BEFORE UPDATE ON public.driver_trip_earnings
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.driver_bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  bank_name text NOT NULL,
  account_holder_name text NOT NULL,
  account_number_encrypted bytea NOT NULL,
  branch_code text,
  encryption_key_reference text,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.driver_bank_accounts IS 'Account numbers must be encrypted before insert using pgcrypto (pgp_sym_encrypt) or an application/KMS layer.';
COMMENT ON COLUMN public.driver_bank_accounts.account_number_encrypted IS 'Encrypted bank account number. Never store raw account numbers.';

ALTER TABLE public.driver_bank_accounts ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS driver_bank_accounts_driver_id_idx ON public.driver_bank_accounts (driver_id);
CREATE INDEX IF NOT EXISTS driver_bank_accounts_default_idx ON public.driver_bank_accounts (driver_id, is_default);
CREATE INDEX IF NOT EXISTS driver_bank_accounts_created_at_idx ON public.driver_bank_accounts (created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'driver_bank_accounts' AND policyname = 'Drivers can manage their bank accounts') THEN
    CREATE POLICY "Drivers can manage their bank accounts"
      ON public.driver_bank_accounts
      FOR ALL
      TO authenticated
      USING (auth.uid() = driver_id)
      WITH CHECK (auth.uid() = driver_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_driver_bank_accounts_updated_at ON public.driver_bank_accounts;
    CREATE TRIGGER update_driver_bank_accounts_updated_at
      BEFORE UPDATE ON public.driver_bank_accounts
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.payout_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE RESTRICT,
  bank_account_id uuid REFERENCES public.driver_bank_accounts(id) ON DELETE SET NULL,
  amount numeric(12,2) NOT NULL,
  status public.payout_status NOT NULL DEFAULT 'pending',
  failure_reason text,
  requested_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payout_requests ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS payout_requests_driver_id_idx ON public.payout_requests (driver_id);
CREATE INDEX IF NOT EXISTS payout_requests_wallet_id_idx ON public.payout_requests (wallet_id);
CREATE INDEX IF NOT EXISTS payout_requests_status_idx ON public.payout_requests (status);
CREATE INDEX IF NOT EXISTS payout_requests_created_at_idx ON public.payout_requests (created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'payout_requests' AND policyname = 'Drivers can view their payout requests') THEN
    CREATE POLICY "Drivers can view their payout requests"
      ON public.payout_requests
      FOR SELECT
      TO authenticated
      USING (auth.uid() = driver_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'payout_requests' AND policyname = 'Drivers can create their payout requests') THEN
    CREATE POLICY "Drivers can create their payout requests"
      ON public.payout_requests
      FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = driver_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_payout_requests_updated_at ON public.payout_requests;
    CREATE TRIGGER update_payout_requests_updated_at
      BEFORE UPDATE ON public.payout_requests
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  description text,
  discount_type public.discount_type NOT NULL,
  discount_value numeric(12,2) NOT NULL,
  expiry_date timestamptz,
  usage_limit integer,
  usage_count integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS promotions_code_unique_idx ON public.promotions (lower(code));
CREATE INDEX IF NOT EXISTS promotions_active_expiry_idx ON public.promotions (is_active, expiry_date);
CREATE INDEX IF NOT EXISTS promotions_created_at_idx ON public.promotions (created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'promotions' AND policyname = 'Authenticated users can view active promotions') THEN
    CREATE POLICY "Authenticated users can view active promotions"
      ON public.promotions
      FOR SELECT
      TO authenticated
      USING (is_active = true);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_promotions_updated_at ON public.promotions;
    CREATE TRIGGER update_promotions_updated_at
      BEFORE UPDATE ON public.promotions
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.user_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  promotion_id uuid NOT NULL REFERENCES public.promotions(id) ON DELETE CASCADE,
  used boolean NOT NULL DEFAULT false,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_promotions_unique UNIQUE (user_id, promotion_id)
);

ALTER TABLE public.user_promotions ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS user_promotions_user_id_idx ON public.user_promotions (user_id);
CREATE INDEX IF NOT EXISTS user_promotions_used_idx ON public.user_promotions (used, created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_promotions' AND policyname = 'Users can view their promotions') THEN
    CREATE POLICY "Users can view their promotions"
      ON public.user_promotions
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_user_promotions_updated_at ON public.user_promotions;
    CREATE TRIGGER update_user_promotions_updated_at
      BEFORE UPDATE ON public.user_promotions
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.user_reward_balances (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  points_balance integer NOT NULL DEFAULT 0,
  lifetime_points integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_reward_balances ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_reward_balances' AND policyname = 'Users can view their reward balance') THEN
    CREATE POLICY "Users can view their reward balance"
      ON public.user_reward_balances
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_user_reward_balances_updated_at ON public.user_reward_balances;
    CREATE TRIGGER update_user_reward_balances_updated_at
      BEFORE UPDATE ON public.user_reward_balances
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.reward_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  trip_id uuid REFERENCES public.rides(id) ON DELETE SET NULL,
  transaction_type public.reward_transaction_type NOT NULL,
  points integer NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.reward_transactions ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS reward_transactions_user_id_idx ON public.reward_transactions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reward_transactions_trip_id_idx ON public.reward_transactions (trip_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'reward_transactions' AND policyname = 'Users can view their reward transactions') THEN
    CREATE POLICY "Users can view their reward transactions"
      ON public.reward_transactions
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.trip_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL UNIQUE REFERENCES public.rides(id) ON DELETE CASCADE,
  rider_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  feedback text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_feedback ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS trip_feedback_rider_id_idx ON public.trip_feedback (rider_id);
CREATE INDEX IF NOT EXISTS trip_feedback_driver_id_idx ON public.trip_feedback (driver_id);
CREATE INDEX IF NOT EXISTS trip_feedback_created_at_idx ON public.trip_feedback (created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'trip_feedback' AND policyname = 'Riders can manage their trip feedback') THEN
    CREATE POLICY "Riders can manage their trip feedback"
      ON public.trip_feedback
      FOR ALL
      TO authenticated
      USING (auth.uid() = rider_id)
      WITH CHECK (auth.uid() = rider_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'trip_feedback' AND policyname = 'Drivers can view their feedback') THEN
    CREATE POLICY "Drivers can view their feedback"
      ON public.trip_feedback
      FOR SELECT
      TO authenticated
      USING (auth.uid() = driver_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_trip_feedback_updated_at ON public.trip_feedback;
    CREATE TRIGGER update_trip_feedback_updated_at
      BEFORE UPDATE ON public.trip_feedback
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  driver_id uuid REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  trip_id uuid REFERENCES public.rides(id) ON DELETE SET NULL,
  title text NOT NULL,
  message text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notifications_recipient_check CHECK (
    (user_id IS NOT NULL AND driver_id IS NULL)
    OR (user_id IS NULL AND driver_id IS NOT NULL)
  )
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS notifications_user_id_idx ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_driver_id_idx ON public.notifications (driver_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_is_read_idx ON public.notifications (is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_trip_id_idx ON public.notifications (trip_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'Users can view their notifications') THEN
    CREATE POLICY "Users can view their notifications"
      ON public.notifications
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id OR auth.uid() = driver_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'Users can mark their notifications as read') THEN
    CREATE POLICY "Users can mark their notifications as read"
      ON public.notifications
      FOR UPDATE
      TO authenticated
      USING (auth.uid() = user_id OR auth.uid() = driver_id)
      WITH CHECK (auth.uid() = user_id OR auth.uid() = driver_id);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.driver_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  document_type public.driver_document_type NOT NULL,
  storage_path text NOT NULL,
  review_status public.document_review_status NOT NULL DEFAULT 'pending',
  expires_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.driver_documents ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS driver_documents_driver_id_idx ON public.driver_documents (driver_id, created_at DESC);
CREATE INDEX IF NOT EXISTS driver_documents_review_status_idx ON public.driver_documents (review_status);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'driver_documents' AND policyname = 'Drivers can manage their document metadata') THEN
    CREATE POLICY "Drivers can manage their document metadata"
      ON public.driver_documents
      FOR ALL
      TO authenticated
      USING (auth.uid() = driver_id)
      WITH CHECK (auth.uid() = driver_id);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column' AND pronamespace = 'public'::regnamespace) THEN
    DROP TRIGGER IF EXISTS update_driver_documents_updated_at ON public.driver_documents;
    CREATE TRIGGER update_driver_documents_updated_at
      BEFORE UPDATE ON public.driver_documents
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (
    user_id,
    display_name,
    full_name,
    email
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    NEW.email
  )
  ON CONFLICT (user_id) DO UPDATE
    SET
      display_name = COALESCE(public.profiles.display_name, EXCLUDED.display_name),
      full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name),
      email = COALESCE(public.profiles.email, EXCLUDED.email);

  INSERT INTO public.wallets (owner_id, owner_type)
  VALUES (NEW.id, 'user')
  ON CONFLICT (owner_id, owner_type) DO NOTHING;

  INSERT INTO public.user_reward_balances (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_driver_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.wallets (owner_id, owner_type)
  VALUES (NEW.id, 'driver')
  ON CONFLICT (owner_id, owner_type) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_driver_profile_created ON public.driver_profiles;
CREATE TRIGGER on_driver_profile_created
  AFTER INSERT ON public.driver_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_driver_profile();

INSERT INTO storage.buckets (id, name, public)
VALUES ('driver-documents', 'driver-documents', false)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Drivers can upload their own documents'
  ) THEN
    CREATE POLICY "Drivers can upload their own documents"
      ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'driver-documents'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Drivers can update their own documents'
  ) THEN
    CREATE POLICY "Drivers can update their own documents"
      ON storage.objects
      FOR UPDATE
      TO authenticated
      USING (
        bucket_id = 'driver-documents'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Drivers can delete their own documents'
  ) THEN
    CREATE POLICY "Drivers can delete their own documents"
      ON storage.objects
      FOR DELETE
      TO authenticated
      USING (
        bucket_id = 'driver-documents'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Drivers can read their own documents'
  ) THEN
    CREATE POLICY "Drivers can read their own documents"
      ON storage.objects
      FOR SELECT
      TO authenticated
      USING (
        bucket_id = 'driver-documents'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'driver_locations'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.driver_locations';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'rides'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.rides';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications';
  END IF;
END
$$;
