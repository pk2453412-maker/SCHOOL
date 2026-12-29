-- Synthetic fixtures only for a disposable schema-only database. Run as its administrator.
BEGIN;
DO $$ BEGIN
 IF current_database() <> 'visitor_support_phase3_qa' THEN RAISE EXCEPTION 'Wrong database'; END IF;
END $$;
INSERT INTO users (id,display_name,status,updated_at) VALUES ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','QA Support','ACTIVE',now());
INSERT INTO platform_memberships(id,user_id,status,type,updated_at) VALUES ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','ACTIVE','SUPER_ADMIN',now());
INSERT INTO two_factor_methods(id,user_id,is_enabled,encrypted_secret,updated_at)
VALUES(gen_random_uuid(),'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',true,'synthetic-fixture',now());
INSERT INTO authorization_versions (id,scope_key,context,updated_at) VALUES (gen_random_uuid(),'PLATFORM','PLATFORM',now());
INSERT INTO roles(id,key,context,display_name,description,is_system,is_active,requires_two_factor,updated_at)
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','SUPER_ADMIN','PLATFORM','Test admin','QA only',true,true,true,now());
INSERT INTO platform_role_assignments(id,membership_id,role_id,assigned_by_membership_id,reason,updated_at)
VALUES (gen_random_uuid(),'dddddddd-dddd-4ddd-8ddd-dddddddddddd','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','dddddddd-dddd-4ddd-8ddd-dddddddddddd','QA role assignment',now());
INSERT INTO permissions(id,key,module,action,display_name,description,allowed_scopes,contexts,status,updated_at)
SELECT gen_random_uuid(),k,'support','qa',k,'QA only','{PLATFORM}','{PLATFORM}','IMPLEMENTED',now()
FROM unnest(ARRAY['platform.support.view','platform.support.reply','platform.support.assign','platform.support.resolve','platform.sales.leads.manage','platform.sales.leads.assign']) AS keys(k);
INSERT INTO role_permissions(id,role_id,permission_id,allowed_scopes)
SELECT gen_random_uuid(),'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',id,'{PLATFORM}' FROM permissions WHERE description='QA only';
COMMIT;
