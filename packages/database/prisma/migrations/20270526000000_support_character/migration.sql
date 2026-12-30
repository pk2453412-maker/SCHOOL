BEGIN;
-- Anonymous requests can read only the current mascot appearance, never the
-- actor, change reasons, version history or other platform settings.
CREATE POLICY assistant_character_lookup ON public.platform_system_settings
 FOR SELECT TO arclivo_migrator USING (key = 'support.assistant.character');
CREATE FUNCTION public.assistant_character() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
 SELECT value FROM public.platform_system_settings WHERE key = 'support.assistant.character'
$$;
ALTER FUNCTION public.assistant_character() OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.assistant_character() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assistant_character() TO arclivo_app;
COMMIT;
