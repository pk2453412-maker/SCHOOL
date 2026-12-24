-- Allow the Sales Partner quick-entry workflow to start from school name, phone and city.
ALTER TABLE sales_leads
  ALTER COLUMN contact_name DROP NOT NULL,
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN contact_role DROP NOT NULL,
  ALTER COLUMN state_province DROP NOT NULL;
