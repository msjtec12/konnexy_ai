-- Konnexy Audit AI — Neon PostgreSQL Migration 0000
-- Pure PostgreSQL (no Supabase auth.users, auth.uid() or PostgREST roles).
-- Run only after explicit approval against the target Neon database.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =============================================================================
-- Better Auth Core Tables
-- =============================================================================

CREATE TABLE IF NOT EXISTS public."user" (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  email_verified boolean NOT NULL DEFAULT false,
  image text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.session (
  id text PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  ip_address text,
  user_agent text,
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS session_user_id_idx ON public.session (user_id);

CREATE TABLE IF NOT EXISTS public.account (
  id text PRIMARY KEY,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  password text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS account_user_id_idx ON public.account (user_id);

CREATE TABLE IF NOT EXISTS public.verification (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS verification_identifier_idx ON public.verification (identifier);

-- =============================================================================
-- Konnexy Domain Tables
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id text PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin', 'analyst', 'viewer')),
  UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS members_user_idx ON public.organization_members (user_id);
CREATE INDEX IF NOT EXISTS memberships_org_idx ON public.organization_members (organization_id);

CREATE TABLE IF NOT EXISTS public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) > 0),
  segment text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS companies_org_idx ON public.companies (organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS company_unique
  ON public.companies (organization_id, lower(trim(name)), lower(trim(city)))
  WHERE NOT archived;

CREATE TABLE IF NOT EXISTS public.audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('draft', 'completed')),
  methodology_version text NOT NULL DEFAULT '1.0',
  checks jsonb NOT NULL DEFAULT '[]'::jsonb,
  score numeric CHECK (score IS NULL OR (score BETWEEN 0 AND 100)),
  coverage numeric NOT NULL DEFAULT 0 CHECK (coverage BETWEEN 0 AND 100),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audits_org_created_idx ON public.audits (organization_id, created_at);
CREATE INDEX IF NOT EXISTS audits_company_idx ON public.audits (company_id);

CREATE TABLE IF NOT EXISTS public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  audit_id uuid NOT NULL REFERENCES public.audits(id) ON DELETE CASCADE,
  title text NOT NULL,
  evidence text NOT NULL,
  priority text NOT NULL DEFAULT 'high',
  horizon integer NOT NULL DEFAULT 30 CHECK (horizon IN (7, 30, 60, 90)),
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tasks_org_audit_idx ON public.tasks (organization_id, audit_id);

CREATE TABLE IF NOT EXISTS public.service_packages (
  id text PRIMARY KEY,
  name text NOT NULL,
  setup numeric NOT NULL CHECK (setup >= 0),
  monthly numeric NOT NULL DEFAULT 0 CHECK (monthly >= 0),
  services jsonb NOT NULL,
  ads boolean NOT NULL DEFAULT false
);

INSERT INTO public.service_packages (id, name, setup, monthly, services, ads)
VALUES
  ('visibility', 'Kit Visibilidade', 250, 0, '["Otimização do Google Business Profile","Uma placa NFC inteligente"]'::jsonb, false),
  ('presence', 'Presença Completa', 697, 0, '["Website profissional","Otimização do Google Business Profile","Uma placa NFC inteligente"]'::jsonb, false),
  ('engine', 'Motor de Clientes', 197, 350, '["Otimização do Google Business Profile","Uma placa NFC inteligente","Gestão mensal de tráfego pago"]'::jsonb, true),
  ('full', 'Pacote Full', 597, 350, '["Website profissional","Otimização do Google Business Profile","Uma placa NFC inteligente","Gestão mensal de tráfego pago"]'::jsonb, true)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  audit_id uuid NOT NULL REFERENCES public.audits(id) ON DELETE CASCADE,
  package_id text NOT NULL REFERENCES public.service_packages(id),
  setup numeric NOT NULL CHECK (setup >= 0),
  monthly numeric NOT NULL DEFAULT 0 CHECK (monthly >= 0),
  ads_budget numeric NOT NULL DEFAULT 0 CHECK (ads_budget >= 0),
  justification text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS proposals_org_audit_idx ON public.proposals (organization_id, audit_id);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id text REFERENCES public."user"(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_org_created_idx ON public.audit_logs (organization_id, created_at);
