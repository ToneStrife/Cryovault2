-- 1. Create the trigger function
CREATE OR REPLACE FUNCTION public.handle_audit_log()
RETURNS TRIGGER
LANGUAGE PLPGSQL
SECURITY DEFINER
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    INSERT INTO public.audit_logs (user_id, entity_type, entity_id, action, new_values)
    VALUES (auth.uid(), TG_TABLE_NAME, NEW.id, 'create', to_jsonb(NEW));
    RETURN NEW;
  ELSIF (TG_OP = 'UPDATE') THEN
    INSERT INTO public.audit_logs (user_id, entity_type, entity_id, action, old_values, new_values)
    VALUES (auth.uid(), TG_TABLE_NAME, NEW.id, 'update', to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  ELSIF (TG_OP = 'DELETE') THEN
    INSERT INTO public.audit_logs (user_id, entity_type, entity_id, action, old_values)
    VALUES (auth.uid(), TG_TABLE_NAME, OLD.id, 'delete', to_jsonb(OLD));
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- 2. Apply triggers to critical tables
CREATE TRIGGER audit_trigger_samples AFTER INSERT OR UPDATE OR DELETE ON public.samples FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();
CREATE TRIGGER audit_trigger_boxes AFTER INSERT OR UPDATE OR DELETE ON public.boxes FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();
CREATE TRIGGER audit_trigger_freezers AFTER INSERT OR UPDATE OR DELETE ON public.freezers FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();
CREATE TRIGGER audit_trigger_racks AFTER INSERT OR UPDATE OR DELETE ON public.racks FOR EACH ROW EXECUTE FUNCTION public.handle_audit_log();