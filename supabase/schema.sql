-- Barber Club — Esquema inicial para Supabase (PostgreSQL)
-- Idempotente: seguro para ejecutar en Supabase SQL Editor o vía CLI.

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
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.cash_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL
    CONSTRAINT cash_movements_type_check CHECK (type IN ('ingreso', 'egreso')),
  amount_ars numeric(12, 2) NOT NULL
    CONSTRAINT cash_movements_amount_ars_check CHECK (amount_ars > 0),
  payment_method text NOT NULL DEFAULT 'efectivo'
    CONSTRAINT cash_movements_payment_method_check CHECK (payment_method IN ('efectivo', 'transferencia', 'mercado_pago', 'tarjeta')),
  description text NOT NULL,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Índices en claves foráneas y consultas frecuentes
CREATE INDEX IF NOT EXISTS appointments_client_id_idx ON public.appointments (client_id);
CREATE INDEX IF NOT EXISTS appointments_barber_id_idx ON public.appointments (barber_id);
CREATE INDEX IF NOT EXISTS appointments_service_id_idx ON public.appointments (service_id);
CREATE INDEX IF NOT EXISTS appointments_date_time_idx ON public.appointments (appointment_date, start_time);
CREATE INDEX IF NOT EXISTS cash_movements_appointment_id_idx ON public.cash_movements (appointment_id);
CREATE INDEX IF NOT EXISTS cash_movements_created_at_idx ON public.cash_movements (created_at);

-- Seguridad Supabase: RLS habilitado en todas las tablas del esquema public
-- El backend Next.js + Drizzle accede vía conexión PostgreSQL (rol postgres),
-- manteniendo la Data API pública (anon/authenticated) cerrada por defecto.
ALTER TABLE public.barbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.barbers FROM anon, authenticated;
REVOKE ALL ON TABLE public.services FROM anon, authenticated;
REVOKE ALL ON TABLE public.clients FROM anon, authenticated;
REVOKE ALL ON TABLE public.appointments FROM anon, authenticated;
REVOKE ALL ON TABLE public.cash_movements FROM anon, authenticated;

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
      (client_id, barber_id, service_id, appointment_date, start_time, status, price_ars, payment_method, notes)
    VALUES
      (c1_id, b1_id, s2_id, today_str, '10:00', 'confirmado', 14000, 'efectivo', NULL),
      (c2_id, b2_id, s1_id, today_str, '11:30', 'pendiente', 10000, 'mercado_pago', NULL);
  END IF;
END $$;
