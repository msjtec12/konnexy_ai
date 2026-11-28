-- Konnexy Audit AI — Neon PostgreSQL Migration 0001
-- Deterministic Digital Score, Commercial Proposal & Cross-Organization Referential Integrity Triggers.

CREATE OR REPLACE FUNCTION public.validate_audit_score()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  category_ids text[] := ARRAY[
    'gbp-info','gbp-category',
    'website-https','website-meta',
    'local-nap','local-content',
    'reputation-reviews','reputation-replies',
    'conversion-contact','conversion-ready',
    'geo-faq','geo-schema'
  ];
  weights numeric[] := ARRAY[12.5,12.5,10,10,10,10,7.5,7.5,5,5,5,5];
  item jsonb;
  idx integer;
  evaluated numeric := 0;
  points numeric := 0;
  distinct_count integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.companies c
    WHERE c.id = NEW.company_id AND c.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'A empresa informada não pertence à organização da auditoria.';
  END IF;

  IF jsonb_typeof(NEW.checks) <> 'array' OR jsonb_array_length(NEW.checks) <> 12 THEN
    RAISE EXCEPTION 'A auditoria deve conter os 12 critérios.';
  END IF;

  SELECT count(DISTINCT value->>'id') INTO distinct_count
  FROM jsonb_array_elements(NEW.checks);

  IF distinct_count <> 12 THEN
    RAISE EXCEPTION 'Critérios duplicados.';
  END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(NEW.checks) LOOP
    idx := array_position(category_ids, item->>'id');
    IF idx IS NULL OR item->>'status' IS NULL OR item->>'status' NOT IN ('pass','partial','fail','unavailable') THEN
      RAISE EXCEPTION 'Critério inválido.';
    END IF;
    IF item->>'status' <> 'unavailable' THEN
      IF length(trim(COALESCE(item->>'evidence', ''))) = 0 THEN
        RAISE EXCEPTION 'Evidência obrigatória.';
      END IF;
      evaluated := evaluated + weights[idx];
      points := points + weights[idx] * CASE item->>'status'
        WHEN 'pass' THEN 100
        WHEN 'partial' THEN 50
        ELSE 0
      END;
    END IF;
  END LOOP;

  IF NEW.status = 'completed' AND evaluated = 0 THEN
    RAISE EXCEPTION 'Avalie pelo menos um critério.';
  END IF;

  NEW.score := CASE WHEN evaluated = 0 THEN NULL ELSE round(points / evaluated) END;
  NEW.coverage := round(evaluated);
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS enforce_audit_score ON public.audits;
CREATE TRIGGER enforce_audit_score
  BEFORE INSERT OR UPDATE ON public.audits
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_audit_score();

CREATE OR REPLACE FUNCTION public.validate_task_organization()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.audits a
    WHERE a.id = NEW.audit_id AND a.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'A tarefa deve referenciar uma auditoria da mesma organização.';
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS enforce_task_organization ON public.tasks;
CREATE TRIGGER enforce_task_organization
  BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_task_organization();

CREATE OR REPLACE FUNCTION public.validate_proposal_evidence()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  checks jsonb;
  uses_ads boolean;
BEGIN
  SELECT a.checks INTO checks
  FROM public.audits a
  WHERE a.id = NEW.audit_id AND a.organization_id = NEW.organization_id;

  IF checks IS NULL THEN
    RAISE EXCEPTION 'Auditoria inválida.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(checks) c
    WHERE c->>'status' IN ('partial', 'fail')
  ) THEN
    RAISE EXCEPTION 'A proposta exige deficiências documentadas.';
  END IF;

  SELECT ads INTO uses_ads
  FROM public.service_packages
  WHERE id = NEW.package_id;

  IF uses_ads AND (
    SELECT count(*) FROM jsonb_array_elements(checks) c
    WHERE c->>'id' IN ('conversion-contact', 'conversion-ready') AND c->>'status' = 'pass'
  ) <> 2 THEN
    RAISE EXCEPTION 'Atendimento e conversão devem estar preparados para tráfego pago.';
  END IF;

  IF length(trim(NEW.justification)) < 10 THEN
    RAISE EXCEPTION 'Justificativa obrigatória.';
  END IF;

  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS enforce_proposal_evidence ON public.proposals;
CREATE TRIGGER enforce_proposal_evidence
  BEFORE INSERT OR UPDATE ON public.proposals
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_proposal_evidence();
