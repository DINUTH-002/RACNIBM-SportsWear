-- Rotaract NIBM Official Jersey Orders (Supabase PostgreSQL Schema)
-- Run this in your Supabase SQL Editor when connecting a live Supabase project.

CREATE TABLE IF NOT EXISTS public.jersey_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT UNIQUE NOT NULL,
  jersey_number INTEGER UNIQUE NOT NULL CHECK (jersey_number >= 1 AND jersey_number <= 100),
  full_name TEXT NOT NULL,
  jersey_name TEXT NOT NULL,
  size TEXT NOT NULL CHECK (size IN ('XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL')),
  finish TEXT NOT NULL CHECK (finish IN ('gold', 'matte')) DEFAULT 'gold',
  chest_in NUMERIC(5, 2) NOT NULL,
  length_in NUMERIC(5, 2) NOT NULL,
  shoulder_in NUMERIC(5, 2) NOT NULL,
  sleeve_in NUMERIC(5, 2) NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  pickup_method TEXT NOT NULL CHECK (pickup_method IN ('Club Pickup', 'Courier Delivery')) DEFAULT 'Club Pickup',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('Confirmed', 'In Production', 'Ready for Pickup', 'Delivered')) DEFAULT 'Confirmed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jersey_orders_number ON public.jersey_orders (jersey_number);
CREATE INDEX IF NOT EXISTS idx_jersey_orders_created_at ON public.jersey_orders (created_at DESC);

ALTER TABLE public.jersey_orders ENABLE ROW LEVEL SECURITY;

-- Public reads should go through the Express API (/api/slots) so customer emails/phones stay private.
-- Server routes use SUPABASE_SERVICE_ROLE_KEY exclusively.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.jersey_orders TO service_role;
