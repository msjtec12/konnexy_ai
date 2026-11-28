-- Konnexy Audit AI — Neon PostgreSQL Migration 0002
-- Competitors, AI Diagnostics (evidence-bound) and Editable Package Catalog support.

CREATE TABLE IF NOT EXISTS public.competitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) > 0),
  place_id text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  rating numeric CHECK (rating IS NULL OR (rating BETWEEN 0 AND 5)),
  review_count integer CHECK (review_count IS NULL OR review_count >= 0),
  performance_score integer CHECK (performance_score IS NULL OR (performance_score BETWEEN 0 AND 100)),
  seo_score integer CHECK (seo_score IS NULL OR (seo_score BETWEEN 0 AND 100)),
  has_https boolean,
  has_whatsapp boolean,
  has_schema boolean,
  notes text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'manual',
  collected_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS competitors_org_company_idx
  ON public.competitors (organization_id, company_id);

CREATE TABLE IF NOT EXISTS public.ai_diagnostics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  audit_id uuid NOT NULL REFERENCES public.audits(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('openai', 'gemini')),
  model text NOT NULL,
  payload jsonb NOT NULL,
  prompt_tokens integer NOT NULL DEFAULT 0,
  completion_tokens integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_diagnostics_org_audit_idx
  ON public.ai_diagnostics (organization_id, audit_id);

ALTER TABLE public.proposals
  ADD COLUMN IF NOT EXISTS payment_terms text NOT NULL DEFAULT '';

ALTER TABLE public.service_packages
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
