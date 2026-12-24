-- Barber Club — Esquema completo e idempotente para Supabase (PostgreSQL)
-- Seguro para ejecutar múltiples veces en Supabase SQL Editor o vía `npm run db:seed`.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.barbers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  specialty text NOT NULL DEFAULT 'Corte y Barba',
  phone text,
  commission_pct integer NOT NULL DEFAULT 50
    CONSTRAINT barbers_commission_pct_check CHECK (commission_pct >= 0 AND commission_pct <= 100),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  price_ars numeric(12, 2) NOT NULL
    CONSTRAINT services_price_ars_check CHECK (price_ars >= 0),
  duration_minutes integer NOT NULL DEFAULT 30
    CONSTRAINT services_duration_minutes_check CHECK (duration_minutes >= 5),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  price_ars numeric(12, 2) NOT NULL
    CONSTRAINT products_price_ars_check CHECK (price_ars >= 0),
  stock integer NOT NULL DEFAULT 0
    CONSTRAINT products_stock_check CHECK (stock >= 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_settings (
  id text PRIMARY KEY DEFAULT 'default',
  shop_name text NOT NULL DEFAULT 'Barber Club',
  shop_phone text NOT NULL DEFAULT '',
  shop_address text NOT NULL DEFAULT '',
  slot_interval_minutes integer NOT NULL DEFAULT 30
    CONSTRAINT shop_settings_slot_interval_check CHECK (slot_interval_minutes IN (15, 20, 30, 45, 60)),
  min_lead_minutes_today integer NOT NULL DEFAULT 15,
  max_advance_days integer NOT NULL DEFAULT 30,
  cancellation_hours_before integer NOT NULL DEFAULT 2,
  deposit_enabled boolean NOT NULL DEFAULT false,
  deposit_type text NOT NULL DEFAULT 'percentage'
    CONSTRAINT shop_settings_deposit_type_check CHECK (deposit_type IN ('percentage', 'fixed')),
  deposit_value numeric(12, 2) NOT NULL DEFAULT 30
    CONSTRAINT shop_settings_deposit_value_check CHECK (deposit_value >= 0),
  weekly_schedule jsonb NOT NULL DEFAULT '[
    {"day":0,"open":false,"blocks":[]},
    {"day":1,"open":true,"blocks":[{"start":"09:00","end":"20:00"}]},
    {"day":2,"open":true,"blocks":[{"start":"09:00","end":"20:00"}]},
    {"day":3,"open":true,"blocks":[{"start":"09:00","end":"20:00"}]},
    {"day":4,"open":true,"blocks":[{"start":"09:00","end":"20:00"}]},
    {"day":5,"open":true,"blocks":[{"start":"09:00","end":"20:00"}]},
    {"day":6,"open":true,"blocks":[{"start":"09:00","end":"20:00"}]}
  ]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.barber_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id uuid REFERENCES public.barbers(id) ON DELETE CASCADE,
  block_date text NOT NULL,
  start_time text,
  end_time text,
  reason text NOT NULL DEFAULT 'Bloqueado',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.staff_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL,
  password_hash text NOT NULL,
  email text,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'barber'
    CONSTRAINT staff_profiles_role_check CHECK (role IN ('admin', 'barber')),
  barber_id uuid REFERENCES public.barbers(id) ON DELETE SET NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Migraciones idempotentes sobre staff_profiles existente
ALTER TABLE public.staff_profiles ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.staff_profiles ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public.staff_profiles ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE public.staff_profiles ADD COLUMN IF NOT EXISTS password_hash text;

UPDATE public.staff_profiles
SET username = lower(split_part(email, '@', 1))
WHERE username IS NULL AND email IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  barber_id uuid REFERENCES public.barbers(id) ON DELETE SET NULL,
  service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  appointment_date text NOT NULL,
  start_time text NOT NULL,
  status text NOT NULL DEFAULT 'pendiente'
    CONSTRAINT appointments_status_check CHECK (status IN ('pendiente', 'confirmado', 'completado', 'cancelado')),
  price_ars numeric(12, 2) NOT NULL
    CONSTRAINT appointments_price_ars_check CHECK (price_ars >= 0),
  payment_method text NOT NULL DEFAULT 'efectivo'
    CONSTRAINT appointments_payment_method_check CHECK (payment_method IN ('efectivo', 'transferencia', 'mercado_pago', 'tarjeta')),
  notes text,
  manage_token text,
  deposit_amount_ars numeric(12, 2) NOT NULL DEFAULT 0,
  deposit_status text NOT NULL DEFAULT 'no_requerido'
    CONSTRAINT appointments_deposit_status_check CHECK (deposit_status IN ('no_requerido', 'pendiente', 'pagado', 'reembolsado')),
  mp_preference_id text,
  mp_payment_id text,
  extras_ars numeric(12, 2) NOT NULL DEFAULT 0,
  extras_summary text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Migraciones idempotentes sobre appointments existente
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS manage_token text;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS deposit_amount_ars numeric(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS deposit_status text NOT NULL DEFAULT 'no_requerido';
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS mp_preference_id text;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS mp_payment_id text;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS extras_ars numeric(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS extras_summary text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'appointments_deposit_status_check'
      AND conrelid = 'public.appointments'::regclass
  ) THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_deposit_status_check
      CHECK (deposit_status IN ('no_requerido', 'pendiente', 'pagado', 'reembolsado'));
  END IF;
END $$;

UPDATE public.appointments
SET manage_token = encode(gen_random_bytes(16), 'hex')
WHERE manage_token IS NULL;

CREATE TABLE IF NOT EXISTS public.cash_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL
    CONSTRAINT cash_movements_type_check CHECK (type IN ('ingreso', 'egreso')),
  category text NOT NULL DEFAULT 'general'
    CONSTRAINT cash_movements_category_check CHECK (category IN ('turno', 'sena', 'producto', 'comision', 'general')),
  amount_ars numeric(12, 2) NOT NULL
    CONSTRAINT cash_movements_amount_ars_check CHECK (amount_ars > 0),
  payment_method text NOT NULL DEFAULT 'efectivo'
    CONSTRAINT cash_movements_payment_method_check CHECK (payment_method IN ('efectivo', 'transferencia', 'mercado_pago', 'tarjeta')),
  description text NOT NULL,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  barber_id uuid REFERENCES public.barbers(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Migraciones idempotentes sobre cash_movements existente
ALTER TABLE public.cash_movements ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general';
ALTER TABLE public.cash_movements ADD COLUMN IF NOT EXISTS barber_id uuid REFERENCES public.barbers(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'cash_movements_category_check'
      AND conrelid = 'public.cash_movements'::regclass
  ) THEN
    ALTER TABLE public.cash_movements
      ADD CONSTRAINT cash_movements_category_check
      CHECK (category IN ('turno', 'sena', 'producto', 'comision', 'general'));
  END IF;
END $$;

-- Índices en claves foráneas y consultas frecuentes
CREATE INDEX IF NOT EXISTS appointments_client_id_idx ON public.appointments (client_id);
CREATE INDEX IF NOT EXISTS appointments_barber_id_idx ON public.appointments (barber_id);
CREATE INDEX IF NOT EXISTS appointments_service_id_idx ON public.appointments (service_id);
CREATE INDEX IF NOT EXISTS appointments_date_time_idx ON public.appointments (appointment_date, start_time);
CREATE UNIQUE INDEX IF NOT EXISTS appointments_barber_date_time_active_uidx
  ON public.appointments (barber_id, appointment_date, start_time)
  WHERE status <> 'cancelado';
CREATE UNIQUE INDEX IF NOT EXISTS appointments_manage_token_uidx
  ON public.appointments (manage_token)
  WHERE manage_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS cash_movements_appointment_id_idx ON public.cash_movements (appointment_id);
CREATE INDEX IF NOT EXISTS cash_movements_barber_id_idx ON public.cash_movements (barber_id);
CREATE INDEX IF NOT EXISTS cash_movements_created_at_idx ON public.cash_movements (created_at);
CREATE INDEX IF NOT EXISTS barber_blocks_date_idx ON public.barber_blocks (block_date);
CREATE INDEX IF NOT EXISTS barber_blocks_barber_date_idx ON public.barber_blocks (barber_id, block_date);
CREATE UNIQUE INDEX IF NOT EXISTS staff_profiles_username_uidx
  ON public.staff_profiles (username)
  WHERE username IS NOT NULL;
CREATE INDEX IF NOT EXISTS staff_profiles_barber_id_idx ON public.staff_profiles (barber_id);

-- Seguridad Supabase: RLS habilitado y permisos públicos revocados en todas las tablas
ALTER TABLE public.barbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.barber_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.barbers FROM anon, authenticated;
REVOKE ALL ON TABLE public.services FROM anon, authenticated;
REVOKE ALL ON TABLE public.clients FROM anon, authenticated;
REVOKE ALL ON TABLE public.products FROM anon, authenticated;
REVOKE ALL ON TABLE public.shop_settings FROM anon, authenticated;
REVOKE ALL ON TABLE public.barber_blocks FROM anon, authenticated;
REVOKE ALL ON TABLE public.staff_profiles FROM anon, authenticated;
REVOKE ALL ON TABLE public.appointments FROM anon, authenticated;
REVOKE ALL ON TABLE public.cash_movements FROM anon, authenticated;

-- Configuración por defecto de la barbería (singleton)
INSERT INTO public.shop_settings (id, shop_name)
VALUES ('default', 'Barber Club')
ON CONFLICT (id) DO NOTHING;

-- Datos iniciales de ejemplo (solo si las tablas están vacías)
DO $$
DECLARE
  b1_id uuid;
  b2_id uuid;
  s1_id uuid;
  s2_id uuid;
  c1_id uuid;
  c2_id uuid;
  today_str text := to_char(now() AT TIME ZONE 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD');
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.barbers LIMIT 1) THEN
    INSERT INTO public.barbers (name, specialty, phone, commission_pct, active)
    VALUES ('Lucas Gómez', 'Fade & Diseños', '5493794000001', 50, true)
    RETURNING id INTO b1_id;

    INSERT INTO public.barbers (name, specialty, phone, commission_pct, active)
    VALUES ('Matías Ruiz', 'Corte Clásico & Navaja', '5493794000002', 50, true)
    RETURNING id INTO b2_id;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.services LIMIT 1) THEN
    INSERT INTO public.services (name, price_ars, duration_minutes, active)
    VALUES ('Corte Clásico / Fade', 10000, 30, true)
    RETURNING id INTO s1_id;

    INSERT INTO public.services (name, price_ars, duration_minutes, active)
    VALUES ('Corte + Barba Completo', 14000, 45, true)
    RETURNING id INTO s2_id;

    INSERT INTO public.services (name, price_ars, duration_minutes, active)
    VALUES ('Perfilado de Barba', 6000, 20, true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.products LIMIT 1) THEN
    INSERT INTO public.products (name, price_ars, stock, active)
    VALUES
      ('Pomada Mate 100g', 8500, 12, true),
      ('Aceite para Barba 30ml', 9500, 8, true),
      ('Cera Modeladora Brillo', 7500, 10, true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.clients LIMIT 1) THEN
    INSERT INTO public.clients (full_name, phone, notes)
    VALUES ('Juan Pérez', '5493794111222', 'Fade medio en 0, tijera arriba')
    RETURNING id INTO c1_id;

    INSERT INTO public.clients (full_name, phone, notes)
    VALUES ('Carlos Ramírez', '5493794333444', 'Barba con toalla caliente')
    RETURNING id INTO c2_id;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.appointments LIMIT 1)
     AND b1_id IS NOT NULL AND b2_id IS NOT NULL
     AND s1_id IS NOT NULL AND s2_id IS NOT NULL
     AND c1_id IS NOT NULL AND c2_id IS NOT NULL THEN
    INSERT INTO public.appointments
      (client_id, barber_id, service_id, appointment_date, start_time, status, price_ars, payment_method, notes, manage_token)
    VALUES
      (c1_id, b1_id, s2_id, today_str, '10:00', 'confirmado', 14000, 'efectivo', NULL, encode(gen_random_bytes(16), 'hex')),
      (c2_id, b2_id, s1_id, today_str, '11:30', 'pendiente', 10000, 'mercado_pago', NULL, encode(gen_random_bytes(16), 'hex'));
  END IF;
END $$;
