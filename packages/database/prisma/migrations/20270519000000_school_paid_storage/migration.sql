ALTER TABLE billing_add_on_catalog ADD COLUMN storage_gib integer
  CHECK (storage_gib BETWEEN 1 AND 1000000);

-- Expose published packs and the current school's invoice terms only. Do not
-- grant school sessions direct access to company configuration or the catalog.
GRANT SELECT ON billing_add_on_catalog, company_admin_profile, company_school_invoice_tax TO arclivo_migrator;
CREATE POLICY storage_catalog_read ON billing_add_on_catalog FOR SELECT TO arclivo_migrator
  USING (active AND storage_gib IS NOT NULL);
CREATE POLICY storage_company_read ON company_admin_profile FOR SELECT TO arclivo_migrator
  USING (id = 'company');
CREATE POLICY storage_school_tax_read ON company_school_invoice_tax FOR SELECT TO arclivo_migrator
  USING (school_id = nullif(current_setting('app.current_school_id', true), '')::uuid);
CREATE POLICY storage_school_demo_read ON company_school_management FOR SELECT TO arclivo_migrator
  USING (school_id = nullif(current_setting('app.current_school_id', true), '')::uuid);

CREATE FUNCTION public.school_storage_offers()
RETURNS TABLE(code text, name text, currency text, cycle text, price text, gib integer, tax jsonb, company jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT c.code::text, c.name::text, c.currency::text, c.billing_cycle::text, c.price_minor::text,
    c.storage_gib, t.settings, jsonb_build_object(
      'name', p.profile->>'companyName', 'brand', p.profile->>'brandName',
      'header', p.profile->>'invoiceHeader', 'tax', p.profile->>'taxRegistration',
      'address', p.profile->>'address')
  FROM public.billing_add_on_catalog c
  CROSS JOIN (SELECT nullif(current_setting('app.current_school_id', true), '')::uuid AS id) school
  LEFT JOIN public.company_school_management m ON m.school_id = school.id
  LEFT JOIN public.company_school_invoice_tax t ON t.school_id = school.id
  LEFT JOIN public.company_admin_profile p ON p.id = 'company'
  WHERE school.id IS NOT NULL AND nullif(current_setting('app.current_actor_membership_id', true), '') IS NOT NULL
    AND m.demo_expires_at IS NULL AND c.active AND c.storage_gib IS NOT NULL
$$;
ALTER FUNCTION public.school_storage_offers() OWNER TO arclivo_migrator;
REVOKE ALL ON FUNCTION public.school_storage_offers() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.school_storage_offers() TO arclivo_app;

CREATE INDEX billing_paid_storage_lookup ON billing_invoices (school_id, subscription_id, period_end)
  WHERE status = 'PAID' AND snapshot ? 'addOns';
