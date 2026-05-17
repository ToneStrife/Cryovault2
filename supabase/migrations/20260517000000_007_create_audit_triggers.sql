-- Función genérica de auditoría
CREATE OR REPLACE FUNCTION public.handle_audit_log()
RETURNS TRIGGER
LANGUAGE PLPGSQL
SECURITY DEFINER
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    INSERT INTO public.audit_logs (user_id, entity_type, entity_id, action, new_values)
    VALUES (auth.uid(), TG_TABLE_NAME::text, NEW.id, 'create', to_jsonb(NEW));
    RETURN NEW;
  ELSIF (TG_OP = 'UPDATE') THEN
    INSERT INTO public.audit_logs (user_id, entity_type, entity_id, action, old_values, new_values)
    VALUES (auth.uid(), TG_TABLE_NAME::text, NEW.id, 'update', to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  ELSIF (TG_OP = 'DELETE') THEN
    INSERT INTO public.audit_logs (user_id, entity_type, entity_id, action, old_values)
    VALUES (auth.uid(), TG_TABLE_NAME::text, OLD.id, 'delete', to_jsonb(OLD));
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- Aplicar triggers a las tablas críticas
DROP TRIGGER IF EXISTS audit_samples ON public.samples;
CREATE TRIGGER audit_samples AFTER INSERT OR UPDATE OR DELETE ON public.samples FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();

DROP TRIGGER IF EXISTS audit_boxes ON public.boxes;
CREATE TRIGGER audit_boxes AFTER INSERT OR UPDATE OR DELETE ON public.boxes FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();

DROP TRIGGER IF EXISTS audit_freezers ON public.freezers;
CREATE TRIGGER audit_freezers AFTER INSERT OR UPDATE OR DELETE ON public.freezers FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();

DROP TRIGGER IF EXISTS audit_racks ON public.racks;
CREATE TRIGGER audit_racks AFTER INSERT OR UPDATE OR DELETE ON public.racks FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();